import { useState } from 'react';
import { AlertTriangle, ArrowLeft, Eye, EyeOff, KeyRound } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api.js';
import Button from '../components/ui/Button.jsx';
import GovBanner from '../components/ui/GovBanner.jsx';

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
      navigate('/login', { replace: true, state: { notice: 'Password reset successfully. Please sign in.' } });
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'The reset link could not be verified. Request a new link.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#011a40] flex flex-col justify-between relative">
      <GovBanner />

      <div
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, #60a5fa 1px, transparent 0)',
          backgroundSize: '24px 24px',
        }}
      />

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4 py-8 my-auto">
        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <img
              src="/drip-logo-dark.png"
              alt="DRIP"
              className="h-28 sm:h-36 w-auto max-w-full object-contain drop-shadow"
            />
          </div>
          <p className="text-xs text-blue-200/80 font-medium tracking-wide">
            Every scheme. Every drop. On record.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" strokeWidth={1.75} />
            <span>{error}</span>
          </div>
        )}

        <div className="bg-white py-8 px-6 shadow-xl rounded-lg sm:px-8 border border-slate-200">
          <div className="mb-5 pb-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 font-mono tracking-tight">SET NEW PASSWORD</h2>
              <p className="text-xs text-slate-500 mt-0.5">At least 8 characters with letters &amp; numbers</p>
            </div>
            <div className="w-8 h-8 rounded bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600">
              <KeyRound className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>

          {!token ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                This reset link is invalid or expired. Please request a new password reset link.
              </div>
              <Link to="/forgot-password">
                <Button variant="primary" size="md" className="w-full">
                  Request New Link
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label htmlFor="new-password" className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-mono">
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                    value={password}
                    onChange={event => setPassword(event.target.value)}
                    placeholder="Enter new password"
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

              <div>
                <label htmlFor="confirm-password" className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider font-mono">
                  Confirm Password
                </label>
                <input
                  id="confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  value={confirmation}
                  onChange={event => setConfirmation(event.target.value)}
                  placeholder="Repeat new password"
                  className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
                />
              </div>

              <div className="pt-2 space-y-2">
                <Button
                  variant="primary"
                  type="submit"
                  size="md"
                  className="w-full"
                  loading={submitting}
                >
                  Save New Password
                </Button>

                <Link to="/login" className="block text-center">
                  <Button variant="ghost" size="sm" className="w-full text-slate-600" icon={ArrowLeft}>
                    Back to Sign In
                  </Button>
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>

      <div className="text-center py-4 text-[11px] text-blue-200/60 z-10">
        Republic of Zimbabwe • Ministry of Lands, Agriculture, Fisheries, Water and Rural Development
      </div>
    </div>
  );
}
