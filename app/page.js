'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/components/shared';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const { user } = await api('/api/auth/login', { method: 'POST', body: { username, password } });
      router.replace(user.role === 'manager' ? '/manager' : '/employee');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <main className="login-wrap">
      <form className="card login stack" onSubmit={submit}>
        <div className="brand" style={{ color: 'var(--brand)' }}><span className="brand-mark" style={{ background: 'var(--brand)', color: '#fff' }}>C</span> Crystal People <span className="muted" style={{ fontWeight: 400 }}>Lite</span></div>
        <div>
          <h1>Sign in</h1>
          <p className="muted small" style={{ margin: '4px 0 0' }}>Monthly performance check-ins for Crystal Group</p>
        </div>
        <div className="field">
          <label htmlFor="u">Username</label>
          <input id="u" className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
        </div>
        <div className="field">
          <label htmlFor="p">Password</label>
          <input id="p" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </div>
        {error && <div className="error">{error}</div>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <div className="demo">
          <strong>Demo accounts</strong> (password <code>crystal123</code>)<br />
          Manager: <code>manager</code> · Employees: <code>emp01</code> … <code>emp20</code>
          <div className="row" style={{ marginTop: 8, gap: 8 }}>
            <button type="button" className="btn" onClick={() => { setUsername('manager'); setPassword('crystal123'); }}>Fill manager</button>
            <button type="button" className="btn" onClick={() => { setUsername('emp01'); setPassword('crystal123'); }}>Fill employee</button>
          </div>
        </div>
      </form>
    </main>
  );
}
