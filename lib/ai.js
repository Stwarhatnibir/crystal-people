// AI layer. Two features, both grounded in the employee's real review data:
//   1. reviewAssist()  - manager-side "feedback coach": checks a draft review for
//      score/comment mismatches, unexplained low scores, vague or biased wording,
//      and missing next steps, then proposes a rewrite the manager can accept or edit.
//   2. growthSummary() - employee-side "growth plan": turns months of scores and
//      comments into a trend, strengths, focus areas and concrete actions.
//
// Design rule: numbers are computed in code (computeStats / ruleChecks), never by
// the model. The LLM only gets pre-computed facts plus the text, and is asked to
// reason about language. If the AI call fails or no key is set, deterministic
// fallbacks keep both features working (response carries source: "rules").

import { DIMENSIONS } from './users';

// Google Gemini API (free tier via Google AI Studio key).
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_MODEL = 'gemini-3.5-flash';
// Tried in order if the configured model is retired (404) or rate-limited (429).
const FALLBACK_MODELS = ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'];

// ---------------------------------------------------------------- helpers
const round1 = (n) => Math.round(n * 10) / 10;
const avg3 = (r) => (r.output_quality + r.attendance + r.teamwork) / 3;
const monthLabel = (d) =>
  new Date(`${String(d).slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

export function aiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

export function modelChain() {
  const primary = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  return [primary, ...FALLBACK_MODELS.filter((m) => m !== primary)];
}

// Strip ```json fences if a model adds them despite JSON mode.
function parseJson(text) {
  const cleaned = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  return JSON.parse(cleaned || '{}');
}

async function callGemini(model, system, user) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch(`${GEMINI_BASE}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'x-goog-api-key': process.env.GEMINI_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 4096, // headroom: newer Flash models may spend tokens on internal "thinking"
          responseMimeType: 'application/json',
        },
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      const err = new Error(`Gemini ${model} ${res.status}: ${body.slice(0, 200)}`);
      err.status = res.status;
      throw err;
    }
    const json = await res.json();
    const parts = json.candidates?.[0]?.content?.parts || [];
    // Skip "thought" parts; join the answer text.
    const text = parts.filter((p) => !p.thought && typeof p.text === 'string').map((p) => p.text).join('');
    if (!text) throw new Error(`Gemini ${model}: empty response (finishReason ${json.candidates?.[0]?.finishReason || 'unknown'})`);
    return parseJson(text);
  } finally {
    clearTimeout(timer);
  }
}

async function callLLM(system, user) {
  if (!aiConfigured()) throw new Error('GEMINI_API_KEY not set');
  let lastErr;
  for (const model of modelChain()) {
    try {
      return await callGemini(model, system, user);
    } catch (e) {
      lastErr = e;
      // Only move to the next model when this one is missing or rate-limited.
      if (![404, 429].includes(e.status)) throw e;
      console.warn(`[ai] ${e.message} - trying next model`);
    }
  }
  throw lastErr;
}

// ---------------------------------------------------------------- stats
export function computeStats(history) {
  const rows = [...history].sort((a, b) => String(a.review_month).localeCompare(String(b.review_month)));
  if (rows.length === 0) return { count: 0 };

  const dims = {};
  for (const { key, label } of DIMENSIONS) {
    const series = rows.map((r) => r[key]);
    const latest = series[series.length - 1];
    const first = series[0];
    const recent = series.slice(-3);
    dims[key] = {
      label,
      average: round1(series.reduce((s, v) => s + v, 0) / series.length),
      latest,
      change_since_first: latest - first,
      change_last_month: series.length > 1 ? latest - series[series.length - 2] : 0,
      recent_average: round1(recent.reduce((s, v) => s + v, 0) / recent.length),
    };
  }

  const overall = rows.map(avg3);
  const recentOverall = overall.slice(-3);
  const slope =
    recentOverall.length > 1 ? (recentOverall[recentOverall.length - 1] - recentOverall[0]) / (recentOverall.length - 1) : 0;
  const trend = slope > 0.15 ? 'improving' : slope < -0.15 ? 'declining' : 'steady';

  const byRecent = Object.entries(dims).sort((a, b) => b[1].recent_average - a[1].recent_average);

  return {
    count: rows.length,
    first_month: monthLabel(rows[0].review_month),
    latest_month: monthLabel(rows[rows.length - 1].review_month),
    overall_latest: round1(overall[overall.length - 1]),
    overall_average: round1(overall.reduce((s, v) => s + v, 0) / overall.length),
    trend,
    strongest_dimension: byRecent[0][1].label,
    weakest_dimension: byRecent[byRecent.length - 1][1].label,
    dimensions: dims,
  };
}

// ---------------------------------------------------------------- rule checks
const DIM_KEYWORDS = {
  output_quality: ['quality', 'output', 'work', 'accura', 'error', 'mistake', 'deliver', 'report', 'task', 'standard'],
  attendance: ['attend', 'punctual', 'late', 'leave', 'absent', 'present', 'time', 'shift', 'regular'],
  teamwork: ['team', 'collab', 'help', 'support', 'communicat', 'cooperat', 'colleague', 'peer'],
};
const POSITIVE = ['excellent', 'great', 'outstanding', 'strong', 'good', 'well done', 'impressive', 'reliable', 'consistent'];
const NEGATIVE = ['poor', 'weak', 'late', 'missed', 'careless', 'concern', 'below', 'unacceptable', 'issue', 'problem', 'struggl'];
const FORWARD = ['next', 'should', 'focus', 'improve', 'goal', 'try', 'will', 'aim', 'plan', 'target', 'continue', 'keep'];
const LOADED = ['lazy', 'attitude', 'emotional', 'aggressive', 'dramatic', 'useless', 'hopeless', 'stupid', 'moody', 'bossy'];

const has = (text, words) => words.some((w) => text.includes(w));

export function ruleChecks({ scores, comment, previous }) {
  const text = String(comment || '').toLowerCase();
  const issues = [];
  const avg = avg3(scores);

  if (text.trim().length < 40) {
    issues.push({ type: 'too_vague', severity: 'high', message: 'Comment is very short. Add specific examples of what went well or what needs work.' });
  }

  for (const { key, label } of DIMENSIONS) {
    if (scores[key] <= 2 && !has(text, DIM_KEYWORDS[key])) {
      issues.push({
        type: 'unexplained_low_score',
        severity: 'high',
        message: `${label} is scored ${scores[key]}/5 but the comment does not explain why.`,
      });
    }
    if (previous && Math.abs(scores[key] - previous[key]) >= 2 && !has(text, DIM_KEYWORDS[key])) {
      const dir = scores[key] > previous[key] ? 'jumped' : 'dropped';
      issues.push({
        type: 'unexplained_change',
        severity: 'medium',
        message: `${label} ${dir} from ${previous[key]} to ${scores[key]} since last month without a mention in the comment.`,
      });
    }
  }

  if (avg >= 4 && has(text, NEGATIVE) && !has(text, POSITIVE)) {
    issues.push({ type: 'tone_mismatch', severity: 'medium', message: 'Scores are high but the comment reads mostly negative.' });
  }
  if (avg <= 2.5 && has(text, POSITIVE) && !has(text, NEGATIVE)) {
    issues.push({ type: 'tone_mismatch', severity: 'medium', message: 'Scores are low but the comment reads only positive. The employee may not realise there is a problem.' });
  }
  if (text.length >= 40 && !has(text, FORWARD)) {
    issues.push({ type: 'no_next_step', severity: 'low', message: 'No next step or goal for next month.' });
  }
  const loaded = LOADED.filter((w) => text.includes(w));
  if (loaded.length) {
    issues.push({
      type: 'personal_language',
      severity: 'high',
      message: `Words like "${loaded.join('", "')}" describe the person, not the work. Describe observable behaviour instead.`,
    });
  }
  return issues;
}

function templateComment({ employee, scores }) {
  const parts = DIMENSIONS.map(({ key, label }) => ({ label, v: scores[key] }));
  const strong = parts.filter((p) => p.v >= 4).map((p) => p.label.toLowerCase());
  const weak = parts.filter((p) => p.v <= 2).map((p) => p.label.toLowerCase());
  const first = employee.name.split(' ')[0];
  let s = `${first}, `;
  s += strong.length ? `strong month on ${strong.join(' and ')} - [add one concrete example]. ` : 'a mixed month overall - [add one concrete example]. ';
  if (weak.length) {
    const w = weak.join(' and ');
    s += `${w[0].toUpperCase()}${w.slice(1)} needs attention: [describe what was observed]. `;
  }
  s += `For next month, focus on ${weak[0] || 'keeping this standard'} and [agree one measurable goal].`;
  return s;
}

// ---------------------------------------------------------------- feature 1
export async function reviewAssist({ employee, month, scores, comment, history }) {
  const prior = history.filter((r) => String(r.review_month).slice(0, 10) < month);
  const previous = prior[prior.length - 1] || null;
  const ruleIssues = ruleChecks({ scores, comment, previous });
  const stats = computeStats(prior);

  const fallback = {
    source: 'rules',
    verdict: ruleIssues.some((i) => i.severity === 'high') ? 'needs_work' : ruleIssues.length ? 'minor_fixes' : 'ready',
    summary: ruleIssues.length
      ? `Found ${ruleIssues.length} thing(s) to fix before submitting.`
      : 'Comment matches the scores and includes a next step.',
    issues: ruleIssues,
    suggested_comment: ruleIssues.length ? templateComment({ employee, scores }) : null,
  };

  if (!aiConfigured()) return fallback;

  const system = `You are a feedback coach for managers at a cold-chain logistics company.
You review a manager's DRAFT monthly performance comment before it is sent to the employee.
Good feedback: matches the scores, explains every low score (<=2) with observable behaviour,
mentions notable changes since last month, is specific not generic, avoids judging personality,
and ends with 1-2 concrete goals for next month. Write in plain, warm, professional English.
Never invent facts, incidents, numbers or names that are not in the draft or the data.
Where a concrete example is needed but missing, put a short [placeholder in brackets] for the manager to fill.
Return ONLY JSON: {"verdict":"ready"|"minor_fixes"|"needs_work","summary":string (1 sentence),
"issues":[{"type":string,"severity":"high"|"medium"|"low","message":string}],
"suggested_comment":string (60-110 words, addressed to the employee by first name)}`;

  const user = JSON.stringify({
    employee: { first_name: employee.name.split(' ')[0], role: employee.title },
    review_month: month,
    scores_this_month: scores,
    last_month_scores: previous
      ? { output_quality: previous.output_quality, attendance: previous.attendance, teamwork: previous.teamwork }
      : null,
    history_stats: stats,
    recent_past_comments: prior.slice(-2).map((r) => ({ month: monthLabel(r.review_month), comment: r.comment })),
    draft_comment: comment || '(empty)',
    issues_already_detected_by_rules: ruleIssues.map((i) => i.message),
  });

  try {
    const out = await callLLM(system, user);
    // Merge: deterministic issues always kept; add AI issues that are new.
    const aiIssues = Array.isArray(out.issues) ? out.issues : [];
    const seen = new Set(ruleIssues.map((i) => i.type));
    const merged = [...ruleIssues, ...aiIssues.filter((i) => i && i.message && !seen.has(i.type))].slice(0, 7);
    const verdict =
      merged.some((i) => i.severity === 'high') ? 'needs_work' : ['ready', 'minor_fixes', 'needs_work'].includes(out.verdict) ? out.verdict : fallback.verdict;
    return {
      source: 'ai',
      verdict,
      summary: out.summary || fallback.summary,
      issues: merged,
      suggested_comment: typeof out.suggested_comment === 'string' ? out.suggested_comment.trim() : fallback.suggested_comment,
    };
  } catch (e) {
    console.error('[reviewAssist] AI failed, using rules:', e.message);
    return { ...fallback, note: 'AI unavailable - showing rule-based checks.' };
  }
}

// ---------------------------------------------------------------- feature 2
export async function growthSummary({ employee, history }) {
  const stats = computeStats(history);
  if (stats.count === 0) {
    return { source: 'rules', empty: true, headline: 'No reviews yet. Your first summary appears after your first monthly review.' };
  }

  const d = stats.dimensions;
  const weakKey = Object.keys(d).find((k) => d[k].label === stats.weakest_dimension);
  const fallback = {
    source: 'rules',
    stats,
    trend: stats.trend,
    headline: `Over ${stats.count} month(s) your overall score is ${stats.overall_latest}/5 and ${stats.trend}.`,
    strengths: [`${stats.strongest_dimension} is your strongest area (recent average ${Object.values(d).find((x) => x.label === stats.strongest_dimension).recent_average}/5).`],
    focus_areas: [`${stats.weakest_dimension} has the most room to grow (recent average ${d[weakKey].recent_average}/5).`],
    actions: [
      `Ask your manager for one specific example related to ${stats.weakest_dimension.toLowerCase()} from last month.`,
      `Agree one measurable ${stats.weakest_dimension.toLowerCase()} goal for next month.`,
      'Re-read last month\'s feedback before your next check-in and note what changed.',
    ],
    feedback_themes: [],
  };

  if (!aiConfigured()) return fallback;

  const system = `You are a supportive career coach. An employee wants to understand their monthly performance reviews.
You get PRE-COMPUTED statistics (trust them, do not recalculate) and the manager's comments in date order.
Find recurring themes across comments, connect them to the score trends, and give practical, specific actions.
Speak directly to the employee ("you"). Be honest but encouraging. Never invent events that are not in the comments.
Return ONLY JSON: {"headline":string (1 sentence, <=25 words),
"strengths":[string] (1-3, each citing evidence from scores or comments),
"focus_areas":[string] (1-2, each citing evidence),
"actions":[string] (exactly 3 concrete things to do next month),
"feedback_themes":[string] (1-3 short recurring themes the manager keeps mentioning)}`;

  const user = JSON.stringify({
    employee: { first_name: employee.name.split(' ')[0], role: employee.title },
    stats,
    reviews: history.map((r) => ({
      month: monthLabel(r.review_month),
      scores: { output_quality: r.output_quality, attendance: r.attendance, teamwork: r.teamwork },
      comment: r.comment,
    })),
  });

  try {
    const out = await callLLM(system, user);
    const arr = (x, n) => (Array.isArray(x) ? x.filter((s) => typeof s === 'string').slice(0, n) : []);
    return {
      source: 'ai',
      stats,
      trend: stats.trend,
      headline: out.headline || fallback.headline,
      strengths: arr(out.strengths, 3).length ? arr(out.strengths, 3) : fallback.strengths,
      focus_areas: arr(out.focus_areas, 2).length ? arr(out.focus_areas, 2) : fallback.focus_areas,
      actions: arr(out.actions, 3).length ? arr(out.actions, 3) : fallback.actions,
      feedback_themes: arr(out.feedback_themes, 3),
    };
  } catch (e) {
    console.error('[growthSummary] AI failed, using rules:', e.message);
    return { ...fallback, note: 'AI unavailable - showing rule-based summary.' };
  }
}
