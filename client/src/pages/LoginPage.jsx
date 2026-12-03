import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  MapPin,
  ShieldCheck,
  Waves,
  Wrench,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';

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
      setError(requestError.response?.data?.error || 'Unable to sign in. Check your credentials and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-950 to-brand-950 pointer-events-none" />
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-brand-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-gradient-to-tr from-brand-600 to-brand-500 shadow-xl shadow-brand-500/20 mb-3">
            <Waves className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-3xl font-extrabold tracking-tight text-white">
            DRIP Operations Portal
          </h2>
          <p className="mt-1 text-xs text-slate-400 font-medium">
            Department Reporting &amp; Irrigation Performance
          </p>
        </div>

        {notice && (
          <div className="mb-4 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="mb-4 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="bg-white/95 backdrop-blur-md py-8 px-6 shadow-2xl rounded-2xl sm:px-10 border border-white/20">
          <form onSubmit={submit} className="space-y-4">
            {challengeToken ? (
              <div className="space-y-4">
                <div className="text-center">
                  <div className="w-12 h-12 bg-brand-50 rounded-full flex items-center justify-center mx-auto text-brand-600 mb-2">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">Two-Factor Authentication</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Enter the 6-digit verification code from your authenticator application.
                  </p>
                </div>

                <div>
                  <label htmlFor="two-factor-code" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Security Code
                  </label>
                  <input
                    id="two-factor-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    autoFocus
                    value={code}
                    onChange={event => setCode(event.target.value.replace(/\D/g, ''))}
                    className="w-full text-center tracking-[0.5em] text-xl font-bold py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                    placeholder="000000"
                  />
                </div>

                <Button
                  variant="primary"
                  type="submit"
                  size="md"
                  className="w-full"
                  loading={submitting}
                >
                  Verify &amp; Continue
                </Button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => { setChallengeToken(''); setCode(''); setError(''); }}
                    className="text-xs text-slate-500 hover:text-slate-800 font-semibold"
                  >
                    Return to credentials login
                  </button>
                </div>
              </div>
            ) : (
              <>
                <Input
                  id="identifier"
                  label="Username or Email"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  required
                  value={identifier}
                  onChange={event => setIdentifier(event.target.value)}
                  placeholder="e.g. officer@drip.gov"
                />

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="password" className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Password
                    </label>
                    <Link to="/forgot-password" className="text-xs font-semibold text-brand-600 hover:text-brand-700">
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      placeholder="Enter account password"
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 pr-10 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(s => !s)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="pt-2">
                  <Button
                    variant="primary"
                    type="submit"
                    size="md"
                    className="w-full"
                    loading={submitting}
                  >
                    Sign In to DRIP
                  </Button>
                </div>
              </>
            )}
          </form>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-slate-400 text-xs">
            <LockKeyhole className="w-3.5 h-3.5 text-slate-400" />
            <span>Authorized Personnel Only · 256-bit TLS Encrypted</span>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          &copy; 2026 Department Reporting &amp; Irrigation Performance. All rights reserved.
        </p>
      </div>
    </div>
  );
}
