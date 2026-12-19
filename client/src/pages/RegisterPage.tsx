import { useRef, useState } from 'react';
import { register } from '../services/auth.service';

interface Props { onRegisterSuccess: () => void; onLoginClick: () => void }

export default function RegisterPage({ onRegisterSuccess, onLoginClick }: Props) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitLock = useRef(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitLock.current) return;
    setError(null);
    if (password.length < 6) { setError('Password must be at least 6 characters long.'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match.'); return; }

    submitLock.current = true;
    setLoading(true);
    try {
      await register({ name: name.trim() || undefined, email: email.trim(), password });
      onRegisterSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      submitLock.current = false;
      setLoading(false);
    }
  }

  return <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6">
    <div className="w-full max-w-sm">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-amber-500">Forge</h1>
        <p className="mt-1 text-sm text-slate-400">Goal &amp; Milestone Tracking System</p>
      </div>
      <form onSubmit={handleSubmit} className="rounded-xl border border-slate-800 bg-slate-900 p-8 shadow-xl">
        <h2 className="mb-6 text-lg font-semibold text-slate-100">Create your account</h2>
        {error && <div role="alert" className="mb-4 rounded-lg border border-red-800 bg-red-950/50 px-4 py-3 text-sm text-red-400">{error}</div>}

        <div className="mb-4">
          <label htmlFor="register-name" className="mb-1.5 block text-xs font-medium text-slate-400">Name <span className="text-slate-500">(optional)</span></label>
          <input id="register-name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} disabled={loading} className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 disabled:opacity-50" placeholder="Your name" />
        </div>
        <div className="mb-4">
          <label htmlFor="register-email" className="mb-1.5 block text-xs font-medium text-slate-400">Email</label>
          <input id="register-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} disabled={loading} className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 disabled:opacity-50" placeholder="you@example.com" />
        </div>
        <div className="mb-4">
          <label htmlFor="register-password" className="mb-1.5 block text-xs font-medium text-slate-400">Password <span className="text-slate-500">(at least 6 characters)</span></label>
          <input id="register-password" type="password" autoComplete="new-password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} disabled={loading} className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 disabled:opacity-50" placeholder="Choose a password" />
        </div>
        <div className="mb-6">
          <label htmlFor="confirm-password" className="mb-1.5 block text-xs font-medium text-slate-400">Confirm password</label>
          <input id="confirm-password" type="password" autoComplete="new-password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} disabled={loading} className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 disabled:opacity-50" placeholder="Enter your password again" />
        </div>
        <button type="submit" disabled={loading} className="w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60">{loading ? 'Creating account…' : 'Register'}</button>
        <p className="mt-5 text-center text-sm text-slate-400">Already have an account?{' '}<button type="button" onClick={onLoginClick} disabled={loading} className="font-semibold text-amber-500 hover:text-amber-400 disabled:opacity-50">Sign in</button></p>
      </form>
    </div>
  </div>;
}
