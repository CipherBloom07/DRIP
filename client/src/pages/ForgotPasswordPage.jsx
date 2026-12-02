import { useState } from 'react';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../api.js';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const response = await api.post('/auth/forgot-password', { email });
      setMessage(response.data.message);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to process the request. Please try again later.');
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
            <div className="auth-icon"><MailCheck size={21} /></div>
            <div><h1>Reset your password</h1><p>We’ll send a secure, one-time reset link.</p></div>
          </div>
          {message ? (
            <div className="success-panel" role="status">
              <strong>Check your inbox</strong>
              <p>{message}</p>
              <p className="helper-text">If you are testing locally, reset links appear in the API terminal when local reset-link output is enabled.</p>
            </div>
          ) : (
            <form onSubmit={submit}>
              <label className="field-label" htmlFor="reset-email">Work email</label>
              <input
                id="reset-email"
                className="text-input"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={event => setEmail(event.target.value)}
                placeholder="name@department.gov"
              />
              {error && <div className="form-alert" role="alert">{error}</div>}
              <button className="primary-button sign-in-button" type="submit" disabled={submitting}>
                {submitting ? 'Sending request…' : 'Send reset link'}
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
