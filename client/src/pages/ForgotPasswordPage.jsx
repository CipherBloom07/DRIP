import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Mail, LockKeyhole, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../api.js';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';
import GovBanner from '../components/ui/GovBanner.jsx';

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
              <h2 className="text-base font-bold text-slate-900 font-mono tracking-tight">CREDENTIAL RECOVERY</h2>
              <p className="text-xs text-slate-500 mt-0.5">Automated secure password reset link</p>
            </div>
            <div className="w-8 h-8 rounded bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600">
              <Mail className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>

          {message ? (
            <div className="space-y-4">
              <div className="p-4 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                <div className="flex items-center gap-2 font-bold mb-1 text-[#02502a]">
                  <CheckCircle2 className="w-4 h-4 text-[#02502a]" strokeWidth={1.75} />
                  <span>Check official mailbox</span>
                </div>
                <p>{message}</p>
                <p className="mt-2 text-[11px] text-emerald-700/80 border-t border-emerald-200/60 pt-2 font-mono">
                  If testing locally, reset links also output to local API console.
                </p>
              </div>

              <div className="pt-2">
                <Link to="/login">
                  <Button variant="secondary" size="md" className="w-full" icon={ArrowLeft}>
                    Return to Portal Sign In
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <Input
                label="Registered Work Email Address"
                id="reset-email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={event => setEmail(event.target.value)}
                placeholder="name@department.gov"
              />

              <div className="pt-2 space-y-2">
                <Button
                  variant="primary"
                  type="submit"
                  size="md"
                  className="w-full"
                  loading={submitting}
                >
                  Send Verification Link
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
