'use client';
import { useEffect, useState } from 'react';
import { api, useSession, TopBar, Timeline, Sparkline, GrowthPanel, overall, scoreColor, monthLabel } from '@/components/shared';

export default function EmployeeDashboard() {
  const { loading, user, aiEnabled } = useSession('employee');
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState('');
  const [fetched, setFetched] = useState(false);

  useEffect(() => {
    if (!user) return;
    api('/api/reviews')
      .then((d) => setReviews(d.reviews))
      .catch((e) => setError(e.message))
      .finally(() => setFetched(true));
  }, [user]);

  if (loading) return null;
  const latest = reviews[0];
  const oldestFirst = [...reviews].reverse();
  const avgAll = reviews.length ? Math.round((reviews.reduce((s, r) => s + overall(r), 0) / reviews.length) * 10) / 10 : null;

  return (
    <>
      <TopBar user={user} />
      <main className="page">
        <div className="spread" style={{ marginBottom: 16 }}>
          <div>
            <h1 style={{ fontSize: 24 }}>Hi {user.name.split(' ')[0]} 👋</h1>
            <p className="muted" style={{ margin: '2px 0 0' }}>Your monthly check-ins and feedback</p>
          </div>
          <Sparkline reviews={oldestFirst} />
        </div>
        {error && <div className="banner" style={{ marginBottom: 16 }}>{error}</div>}

        <div className="stats">
          <div className="stat"><div className="label">Latest score</div><div className="value" style={{ color: latest ? scoreColor(overall(latest)) : undefined }}>{latest ? overall(latest).toFixed(1) : '—'}</div></div>
          <div className="stat"><div className="label">Latest month</div><div className="value" style={{ fontSize: 20 }}>{latest ? monthLabel(latest.review_month, false) : '—'}</div></div>
          <div className="stat"><div className="label">Average (all months)</div><div className="value">{avgAll ?? '—'}</div></div>
          <div className="stat"><div className="label">Reviews</div><div className="value">{reviews.length}</div></div>
        </div>

        <div className="stack" style={{ gap: 20 }}>
          {reviews.length > 0 && <GrowthPanel employeeId={user.id} aiEnabled={aiEnabled} />}
          <section>
            <h2 style={{ fontSize: 18, marginBottom: 12 }}>Timeline</h2>
            {fetched && <Timeline reviews={reviews} />}
          </section>
        </div>
      </main>
    </>
  );
}
