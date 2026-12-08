import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';
import GovBanner from '../components/ui/GovBanner.jsx';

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
    <div className="min-h-screen bg-[#011a40] flex flex-col justify-between relative">
      {/* Official State Banner */}
      <GovBanner />

      {/* Subtle institutional pattern */}
      <div
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, #60a5fa 1px, transparent 0)',
          backgroundSize: '24px 24px',
        }}
      />

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4 py-8 my-auto">
        {/* Authentic DRIP Department Brand Header */}
        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <img
              src="/drip-logo-dark.png"
              alt="DRIP — Department Reporting and Irrigation Performance"
              className="h-28 sm:h-36 w-auto max-w-full object-contain drop-shadow"
            />
          </div>
          <p className="text-xs text-blue-200/80 font-medium tracking-wide">
            Every scheme. Every drop. On record.
          </p>
        </div>

        {notice && (
          <div className="mb-4 p-3.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" strokeWidth={1.75} />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" strokeWidth={1.75} />
            <span>{error}</span>
          </div>
        )}

        <div className="bg-white py-8 px-6 shadow-xl rounded-lg sm:px-8 border border-slate-200">
          <div className="mb-5 pb-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 font-mono tracking-tight">GOVERNMENT SIGN IN</h2>
              <p className="text-xs text-slate-500 mt-0.5">Authorized Department Operations Portal</p>
            </div>
            <div className="w-8 h-8 rounded bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600">
              <LockKeyhole className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>

          <form onSubmit={submit} className="space-y-4">
            {challengeToken ? (
              <div className="space-y-4">
                <div className="text-center">
                  <div className="w-10 h-10 bg-blue-50 rounded border border-blue-200 flex items-center justify-center mx-auto text-[#01275f] mb-2">
                    <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">Two-Factor Authentication</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Enter the 6-digit security token from your authorized authenticator app.
                  </p>
                </div>

                <div>
                  <label htmlFor="two-factor-code" className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-mono">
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
                    value={code}
                    onChange={event => setCode(event.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded text-center tracking-[0.5em] font-mono text-base font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
                  />
                </div>

                <div className="pt-2 flex flex-col gap-2">
                  <Button
                    variant="primary"
                    type="submit"
                    size="md"
                    className="w-full"
                    loading={submitting}
                  >
                    Verify Security Token
                  </Button>
                  <button
                    type="button"
                    onClick={() => { setChallengeToken(''); setCode(''); setError(''); }}
                    className="text-xs text-slate-500 hover:text-slate-800 text-center py-1 cursor-pointer"
                  >
                    Back to credentials
                  </button>
                </div>
              </div>
            ) : (
              <>
                <Input
                  label="Official Username or Email"
                  id="identifier"
                  name="identifier"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  required
                  maxLength={254}
                  value={identifier}
                  onChange={event => setIdentifier(event.target.value)}
                  placeholder="e.g. officer@drip.gov"
                />

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="password" className="block text-xs font-semibold text-slate-700">
                      Password
                    </label>
                    <Link to="/forgot-password" className="text-xs font-semibold text-[#0d59a8] hover:text-[#01275f]">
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
                      placeholder="Enter your password"
                      className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded text-xs text-slate-900 pr-10 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(s => !s)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.75} /> : <Eye className="w-4 h-4" strokeWidth={1.75} />}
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
                    Authenticate &amp; Access Portal
                  </Button>
                </div>
              </>
            )}
          </form>

          {!challengeToken&&<p className="text-center text-xs text-slate-600 mt-4">New to DRIP? <Link to="/register" className="font-semibold text-[#01275f] underline">Create Account</Link></p>}
          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-slate-500 text-[11px]">
            <ShieldCheck className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.75} />
            <span>Authorized Personnel Only · 256-bit TLS Encrypted</span>
          </div>
        </div>
      </div>

      <div className="text-center py-4 text-[11px] text-blue-200/60 z-10">
        Republic of Zimbabwe • Ministry of Lands, Agriculture, Fisheries, Water and Rural Development
      </div>
    </div>
  );
}
