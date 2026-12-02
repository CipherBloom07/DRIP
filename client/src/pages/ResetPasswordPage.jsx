import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api.js';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (password !== confirmation) {
      setError('The passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword: password });
      navigate('/login', { replace: true, state: { notice: 'Password reset. Sign in with your new password.' } });
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'The reset link could not be used. Request a new link and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page auth-page-centered">
      <section className="auth-panel">
        <div className="auth-brand-block">
          <img className="login-logo" src="/drip-logo.png" alt="DRIP — Department Reporting and Irrigation Performance" />
          <p className="tagline">Every scheme. Every drop. On record.</p>
        </div>
        <div className="auth-card">
          <div className="auth-title">
            <div className="auth-icon"><KeyRound size={21} /></div>
            <div><h1>Choose a new password</h1><p>Use at least 8 characters, including letters and numbers.</p></div>
          </div>
          {!token ? (
            <div className="form-alert" role="alert">This reset link is incomplete. Request a new one to continue.</div>
          ) : (
            <form onSubmit={submit}>
              <label className="field-label" htmlFor="new-password">New password</label>
              <div className="password-input-wrap">
                <input
                  id="new-password"
                  className="text-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                />
                <button className="password-visibility" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(show => !show)}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <label className="field-label confirmation-label" htmlFor="confirm-password">Confirm new password</label>
              <input
                id="confirm-password"
                className="text-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={confirmation}
                onChange={event => setConfirmation(event.target.value)}
              />
              {error && <div className="form-alert" role="alert">{error}</div>}
              <button className="primary-button sign-in-button" type="submit" disabled={submitting}>
                {submitting ? 'Updating password…' : 'Update password'}
              </button>
            </form>
          )}
          <Link className="back-link" to="/login"><ArrowLeft size={16} /> Back to sign in</Link>
        </div>
        <footer className="auth-footer">Department Reporting and Irrigation Performance</footer>
      </section>
    </main>
  );
}
