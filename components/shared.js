'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DIMENSIONS } from '@/lib/users';

export async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export function useSession(requiredRole) {
  const router = useRouter();
  const [state, setState] = useState({ loading: true, user: null, aiEnabled: false });
  useEffect(() => {
    api('/api/auth/me')
      .then(({ user, aiEnabled }) => {
        if (!user) return router.replace('/');
        if (requiredRole && user.role !== requiredRole) return router.replace(user.role === 'manager' ? '/manager' : '/employee');
        setState({ loading: false, user, aiEnabled });
      })
      .catch(() => router.replace('/'));
  }, [router, requiredRole]);
  return state;
}

export function TopBar({ user }) {
  const router = useRouter();
  const logout = async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    router.replace('/');
  };
  return (
    <header className="topbar">
      <div className="brand"><span className="brand-mark">C</span> Crystal People <span style={{ opacity: .6, fontWeight: 400 }}>Lite</span></div>
      <div className="who">
        {user?.name} · {user?.role === 'manager' ? 'Manager' : user?.title}
        <button onClick={logout}>Sign out</button>
      </div>
    </header>
  );
}

export const overall = (r) => Math.round(((r.output_quality + r.attendance + r.teamwork) / 3) * 10) / 10;

export function scoreColor(v) {
  if (v >= 4) return 'var(--good)';
  if (v >= 3) return 'var(--brand-2)';
  if (v >= 2) return 'var(--warn)';
  return 'var(--bad)';
}

export function monthLabel(d, long = true) {
  return new Date(`${String(d).slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', {
    month: long ? 'long' : 'short', year: 'numeric', timeZone: 'UTC',
  });
}

export function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function ScoreBars({ review }) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      {DIMENSIONS.map(({ key, label }) => (
        <div className="bar-row" key={key}>
          <span className="muted">{label}</span>
          <div className="bar"><span style={{ width: `${(review[key] / 5) * 100}%`, background: scoreColor(review[key]) }} /></div>
          <strong>{review[key]}</strong>
        </div>
      ))}
    </div>
  );
}

export function Delta({ now, prev }) {
  if (prev == null) return null;
  const d = Math.round((now - prev) * 10) / 10;
  if (d === 0) return <span className="delta flat">● no change</span>;
  return <span className={`delta ${d > 0 ? 'up' : 'down'}`}>{d > 0 ? '▲' : '▼'} {Math.abs(d)}</span>;
}

export function Timeline({ reviews }) {
  // reviews sorted newest first
  if (!reviews.length) return <div className="empty">No reviews yet.</div>;
  return (
    <div className="timeline">
      {reviews.map((r, i) => {
        const prev = reviews[i + 1];
        const o = overall(r);
        return (
          <div className="tl-item" key={r.id}>
            <span className="tl-dot" style={{ borderColor: scoreColor(o) }} />
            <div className="tl-card">
              <div className="spread">
                <span className="tl-month">{monthLabel(r.review_month)}</span>
                <span>
                  <span className="score-badge" style={{ color: scoreColor(o) }}>{o.toFixed(1)}</span>
                  <span className="muted small"> / 5</span>
                  <Delta now={o} prev={prev ? overall(prev) : null} />
                </span>
              </div>
              <div style={{ marginTop: 12 }}><ScoreBars review={r} /></div>
              <blockquote className="quote">{r.comment}</blockquote>
              <div className="muted small" style={{ marginTop: 8 }}>
                Reviewed {new Date(r.updated_at || r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Sparkline({ reviews, width = 220, height = 48 }) {
  // reviews sorted oldest first
  if (reviews.length < 2) return null;
  const pts = reviews.map((r, i) => {
    const x = 6 + (i * (width - 12)) / (reviews.length - 1);
    const y = height - 6 - ((overall(r) - 1) / 4) * (height - 12);
    return [x, y];
  });
  return (
    <svg width={width} height={height} role="img" aria-label="Overall score trend">
      <polyline fill="none" stroke="var(--brand-2)" strokeWidth="2.5" points={pts.map((p) => p.join(',')).join(' ')} />
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" fill="#fff" stroke="var(--brand-2)" strokeWidth="2" />)}
    </svg>
  );
}

export function GrowthPanel({ employeeId, aiEnabled, title = 'AI growth summary', cta = 'Generate my growth summary' }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setData(null); setError(''); }, [employeeId]);

  const run = async () => {
    setLoading(true); setError('');
    try { setData(await api('/api/ai/growth-summary', { method: 'POST', body: { employeeId } })); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="ai-panel">
      <div className="spread">
        <div>
          <div className="ai-tag">✦ {aiEnabled ? 'AI' : 'Rule-based'} insight</div>
          <h3 style={{ fontSize: 17, marginTop: 2 }}>{title}</h3>
        </div>
        <button className="btn btn-ai" onClick={run} disabled={loading}>{loading ? 'Analysing…' : data ? 'Refresh' : cta}</button>
      </div>
      {!data && !loading && !error && (
        <p className="muted small" style={{ marginBottom: 0 }}>Reads every monthly score and comment, finds recurring themes and turns them into a short plan for next month.</p>
      )}
      {error && <p className="error">{error}</p>}
      {data && data.empty && <p className="muted">{data.headline}</p>}
      {data && !data.empty && (
        <div className="stack" style={{ marginTop: 12, gap: 12 }}>
          <p style={{ margin: 0, fontWeight: 600 }}>{data.headline}</p>
          {data.note && <div className="banner">{data.note}</div>}
          <div className="grid-2">
            <div><strong>Strengths</strong><ul className="list">{data.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
            <div><strong>Focus areas</strong><ul className="list">{data.focus_areas.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
          </div>
          <div><strong>Actions for next month</strong><ol className="list">{data.actions.map((s, i) => <li key={i}>{s}</li>)}</ol></div>
          {data.feedback_themes?.length > 0 && (
            <div className="row">{data.feedback_themes.map((t, i) => <span key={i} className="pill neutral">{t}</span>)}</div>
          )}
          <div className="muted small">Trend: <strong>{data.trend}</strong> · Source: {data.source === 'ai' ? 'AI (Gemini) on computed stats' : 'rule-based fallback'}</div>
        </div>
      )}
    </div>
  );
}
