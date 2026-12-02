import { useState } from 'react';
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

export default function LoginPage() {
  const { login, verify2fa } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [challengeToken, setChallengeToken] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const notice = location.state?.notice;

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (challengeToken) {
        await verify2fa(challengeToken, code);
      } else {
        const result = await login(identifier.trim(), password);
        if (result.requires2fa) {
          setChallengeToken(result.challengeToken);
          return;
        }
      }
      navigate(location.state?.from?.pathname || '/dashboard', { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to sign in. Check your details and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-panel">
        <div className="auth-brand-block">
          <img className="login-logo" src="/drip-logo.png" alt="DRIP — Department Reporting and Irrigation Performance" />
          <p className="tagline">Every scheme. Every drop. On record.</p>
        </div>
        {notice && <div className="success-banner auth-success" role="status">{notice}</div>}
        <div className="auth-card">
          <div className="auth-title">
            <div className="auth-icon"><LockKeyhole size={21} /></div>
            <div><h1>Welcome back</h1><p>Sign in to your department account</p></div>
          </div>
          <form onSubmit={submit}>
            {challengeToken ? (
              <>
                <p className="two-factor-intro">Enter the 6-digit code from your authenticator app.</p>
                <label className="field-label" htmlFor="two-factor-code">Verification code</label>
                <input
                  id="two-factor-code"
                  className="text-input code-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={event => setCode(event.target.value.replace(/\D/g, ''))}
                />
              </>
            ) : (
              <>
                <label className="field-label" htmlFor="identifier">Username or email</label>
                <input
                  id="identifier"
                  name="identifier"
                  className="text-input"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  required
                  maxLength={254}
                  value={identifier}
                  onChange={event => setIdentifier(event.target.value)}
                  placeholder="Enter your username or email"
                />
                <div className="field-label-row">
                  <label className="field-label" htmlFor="password">Password</label>
                  <Link className="text-link" to="/forgot-password">Forgot password?</Link>
                </div>
                <div className="password-input-wrap">
              <input
                id="password"
                name="password"
                className="text-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                maxLength={256}
                value={password}
                onChange={event => setPassword(event.target.value)}
                placeholder="Enter your password"
              />
                  <button
                type="button"
                className="password-visibility"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(show => !show)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </>
            )}
            {error && <div className="form-alert" role="alert">{error}</div>}
            <button className="primary-button sign-in-button" type="submit" disabled={submitting}>
              {submitting ? <><span className="spinner" /> {challengeToken ? 'Verifying…' : 'Signing in…'}</> : challengeToken ? 'Verify and continue' : 'Sign in securely'}
            </button>
            {challengeToken && <button className="back-link back-button" type="button" onClick={() => { setChallengeToken(''); setCode(''); setError(''); }}>Back to sign in</button>}
          </form>
          <div className="security-note"><ShieldCheck size={16} /><span>Your session is encrypted and protected.</span></div>
        </div>
        <footer className="auth-footer">Department Reporting and Irrigation Performance</footer>
      </section>
      <aside className="auth-aside" aria-label="DRIP service overview">
        <div className="aside-content">
          <div className="aside-mark"><span className="mark-line" /><span>DEPARTMENT OPERATIONS PLATFORM</span></div>
          <h2>Reliable water.<br /><em>Stronger communities.</em></h2>
          <p>One trusted workspace for irrigation performance, field reporting and accountable service delivery.</p>
          <div className="aside-points">
            <span><ShieldCheck size={17} /> Secure access for authorised staff</span>
            <span><LockKeyhole size={17} /> Records protected by role-based permissions</span>
          </div>
        </div>
        <div className="aside-bottom">GOVERNMENT SERVICE · IRRIGATION PERFORMANCE</div>
      </aside>
    </main>
  );
}
