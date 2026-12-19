'use client';
import { useEffect, useMemo, useState } from 'react';
import { EMPLOYEES, DIMENSIONS } from '@/lib/users';
import { api, useSession, TopBar, Timeline, GrowthPanel, overall, scoreColor, monthLabel, currentMonth } from '@/components/shared';

const HINTS = { 1: 'Well below expectations', 2: 'Below expectations', 3: 'Meets expectations', 4: 'Exceeds expectations', 5: 'Outstanding' };
const EMPTY = { output_quality: 0, attendance: 0, teamwork: 0 };

function Highlighted({ text }) {
  return text.split(/(\[[^\]]+\])/g).map((part, i) =>
    part.startsWith('[') ? <mark key={i} className="ph">{part}</mark> : <span key={i}>{part}</span>
  );
}

export default function ManagerDashboard() {
  const { loading, user, aiEnabled } = useSession('manager');
  const [reviews, setReviews] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [selectedId, setSelectedId] = useState(EMPLOYEES[0].id);
  const [month, setMonth] = useState(currentMonth());
  const [scores, setScores] = useState(EMPTY);
  const [comment, setComment] = useState('');
  const [aiAssisted, setAiAssisted] = useState(false);
  const [assist, setAssist] = useState(null);
  const [assistBusy, setAssistBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const [search, setSearch] = useState('');

  const load = () => api('/api/reviews').then((d) => setReviews(d.reviews)).catch((e) => setLoadError(e.message));
  useEffect(() => { if (user) load(); }, [user]);

  const monthKey = `${month}-01`;
  const employee = EMPLOYEES.find((e) => e.id === selectedId);
  const empReviews = useMemo(() => reviews.filter((r) => r.employee_id === selectedId), [reviews, selectedId]);
  const existing = empReviews.find((r) => String(r.review_month).slice(0, 10) === monthKey);
  const reviewedThisMonth = useMemo(
    () => new Set(reviews.filter((r) => String(r.review_month).slice(0, 10) === monthKey).map((r) => r.employee_id)),
    [reviews, monthKey]
  );
  const latestByEmp = useMemo(() => {
    const m = {};
    for (const r of reviews) if (!m[r.employee_id]) m[r.employee_id] = r; // reviews sorted newest first
    return m;
  }, [reviews]);

  // Load the form whenever employee or month changes.
  useEffect(() => {
    if (existing) {
      setScores({ output_quality: existing.output_quality, attendance: existing.attendance, teamwork: existing.teamwork });
      setComment(existing.comment);
      setAiAssisted(existing.ai_assisted);
    } else {
      setScores(EMPTY); setComment(''); setAiAssisted(false);
    }
    setAssist(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, monthKey, existing?.id]);
  useEffect(() => { setMsg(null); }, [selectedId, monthKey]);

  if (loading) return null;

  const allScored = Object.values(scores).every((v) => v >= 1);
  const thisMonthReviews = reviews.filter((r) => String(r.review_month).slice(0, 10) === monthKey);
  const teamAvg = thisMonthReviews.length
    ? (thisMonthReviews.reduce((s, r) => s + overall(r), 0) / thisMonthReviews.length).toFixed(1)
    : '—';
  const filtered = EMPLOYEES.filter((e) => `${e.name} ${e.title}`.toLowerCase().includes(search.toLowerCase()));

  const runAssist = async () => {
    setAssistBusy(true); setMsg(null);
    try {
      setAssist(await api('/api/ai/review-assist', { method: 'POST', body: { employeeId: selectedId, month, ...scores, comment } }));
    } catch (e) { setMsg({ type: 'error', text: e.message }); }
    finally { setAssistBusy(false); }
  };

  const submit = async () => {
    if (/\[[^\]]+\]/.test(comment)) {
      setMsg({ type: 'error', text: 'Replace the [bracketed] placeholders with real examples before submitting.' });
      return;
    }
    setSaving(true); setMsg(null);
    try {
      await api('/api/reviews', { method: 'POST', body: { employeeId: selectedId, month, ...scores, comment, ai_assisted: aiAssisted } });
      await load();
      setMsg({ type: 'ok', text: `Review for ${employee.name} (${monthLabel(monthKey)}) saved.` });
      setAssist(null);
    } catch (e) { setMsg({ type: 'error', text: e.message }); }
    finally { setSaving(false); }
  };

  return (
    <>
      <TopBar user={user} />
      <main className="page">
        <div className="spread" style={{ marginBottom: 16 }}>
          <div>
            <h1 style={{ fontSize: 24 }}>Team check-ins</h1>
            <p className="muted" style={{ margin: '2px 0 0' }}>Score each team member 1–5 on three dimensions and leave written feedback.</p>
          </div>
          <div className="field" style={{ minWidth: 180 }}>
            <label htmlFor="month">Review month</label>
            <input id="month" type="month" className="input" value={month} max={currentMonth()} onChange={(e) => e.target.value && setMonth(e.target.value)} />
          </div>
        </div>
        {loadError && <div className="banner" style={{ marginBottom: 16 }}>Could not load reviews: {loadError}. Check the Supabase settings in the README.</div>}

        <div className="stats">
          <div className="stat"><div className="label">Team size</div><div className="value">{EMPLOYEES.length}</div></div>
          <div className="stat"><div className="label">Reviewed · {monthLabel(monthKey, false)}</div><div className="value">{reviewedThisMonth.size}/{EMPLOYEES.length}</div></div>
          <div className="stat"><div className="label">Team average · month</div><div className="value">{teamAvg}</div></div>
          <div className="stat"><div className="label">AI-assisted reviews</div><div className="value">{reviews.filter((r) => r.ai_assisted).length}</div></div>
        </div>

        <div className="mgr">
          <aside className="card" style={{ padding: 12 }}>
            <input className="input" placeholder="Search team…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ marginBottom: 8 }} />
            <div className="emp-list">
              {filtered.map((e) => {
                const last = latestByEmp[e.id];
                const done = reviewedThisMonth.has(e.id);
                return (
                  <button key={e.id} className={`emp-item ${e.id === selectedId ? 'active' : ''}`} onClick={() => setSelectedId(e.id)}>
                    <span>
                      <div className="name">{e.name}</div>
                      <div className="title">{e.title}{last ? ` · last ${overall(last).toFixed(1)}` : ''}</div>
                    </span>
                    <span className={`pill ${done ? 'done' : 'todo'}`}>{done ? 'Done' : 'Due'}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="stack" style={{ gap: 20 }}>
            <div className="card stack">
              <div className="spread">
                <div>
                  <h2 style={{ fontSize: 20 }}>{employee.name}</h2>
                  <div className="muted small">{employee.title} · {monthLabel(monthKey)}</div>
                </div>
                {existing ? <span className="pill neutral">Editing saved review</span> : <span className="pill todo">New review</span>}
              </div>

              <div>
                {DIMENSIONS.map(({ key, label }) => (
                  <div className="dim-row" key={key}>
                    <strong>{label}</strong>
                    <div className="row" style={{ gap: 4 }}>
                      <div className="score-picker" role="radiogroup" aria-label={label}>
                        {[1, 2, 3, 4, 5].map((v) => (
                          <button key={v} type="button" role="radio" aria-checked={scores[key] === v}
                            className={scores[key] === v ? 'on' : ''}
                            style={scores[key] === v ? { background: scoreColor(v), borderColor: scoreColor(v) } : undefined}
                            onClick={() => setScores((s) => ({ ...s, [key]: v }))}>{v}</button>
                        ))}
                      </div>
                      <span className="score-hint">{scores[key] ? HINTS[scores[key]] : 'Not scored'}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="field">
                <label htmlFor="comment">Written feedback</label>
                <textarea id="comment" className="input" value={comment} maxLength={2000}
                  placeholder="What went well, what needs work (with examples), and one goal for next month."
                  onChange={(e) => setComment(e.target.value)} />
                <div className="muted small" style={{ textAlign: 'right' }}>{comment.length}/2000</div>
              </div>

              <div className="row">
                <button className="btn btn-ai" onClick={runAssist} disabled={!allScored || assistBusy}>
                  {assistBusy ? 'Checking…' : '✦ Check with AI feedback coach'}
                </button>
                <button className="btn btn-primary" onClick={submit} disabled={!allScored || comment.trim().length < 10 || saving}>
                  {saving ? 'Saving…' : existing ? 'Update review' : 'Submit review'}
                </button>
                {!allScored && <span className="muted small">Score all three dimensions first.</span>}
              </div>
              {msg && <div className={msg.type === 'error' ? 'error' : ''} style={msg.type === 'ok' ? { color: 'var(--good)', fontWeight: 600 } : undefined}>{msg.text}</div>}

              {assist && (
                <div className="ai-panel">
                  <div className="spread">
                    <span className="ai-tag">✦ Feedback coach · {assist.source === 'ai' ? 'AI + rule checks' : 'rule checks'}</span>
                    <span className={`verdict ${assist.verdict}`}>{{ ready: 'Ready to send', minor_fixes: 'Minor fixes', needs_work: 'Needs work' }[assist.verdict]}</span>
                  </div>
                  <p style={{ margin: '8px 0 0' }}>{assist.summary}</p>
                  {assist.note && <div className="banner" style={{ marginTop: 8 }}>{assist.note}</div>}
                  {assist.issues?.length > 0 && (
                    <ul className="issues">{assist.issues.map((i, k) => <li key={k} className={i.severity}>{i.message}</li>)}</ul>
                  )}
                  {assist.suggested_comment && (
                    <div style={{ marginTop: 12 }}>
                      <strong className="small">Suggested rewrite</strong>
                      <div className="suggestion" style={{ marginTop: 6 }}><Highlighted text={assist.suggested_comment} /></div>
                      <div className="row" style={{ marginTop: 8 }}>
                        <button className="btn" onClick={() => { setComment(assist.suggested_comment); setAiAssisted(true); setAssist(null); }}>Use this draft</button>
                        <span className="muted small">Fill in the <mark className="ph">[highlighted]</mark> parts before submitting.</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <GrowthPanel employeeId={selectedId} aiEnabled={aiEnabled} title={`Prep for 1:1 with ${employee.name.split(' ')[0]}`} cta="Summarise history" />

            <div>
              <h3 style={{ fontSize: 17, marginBottom: 12 }}>{employee.name.split(' ')[0]}&apos;s history</h3>
              <Timeline reviews={empReviews} />
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
