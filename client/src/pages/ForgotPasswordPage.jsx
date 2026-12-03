import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Mail, LockKeyhole, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../api.js';
import Button from '../components/ui/Button.jsx';
import Input from '../components/ui/Input.jsx';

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
    <div className="min-h-screen bg-[#011a40] flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative">
      <div
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, #60a5fa 1px, transparent 0)',
          backgroundSize: '24px 24px',
        }}
      />

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="text-center mb-7">
          <div className="flex justify-center mb-3">
            <img
              src="/drip-logo-dark.png"
              alt="DRIP"
              className="h-20 w-auto object-contain drop-shadow"
            />
          </div>
          <p className="text-xs text-blue-200/80 font-medium tracking-wide">
            Every scheme. Every drop. On record.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" strokeWidth={1.75} />
            <span>{error}</span>
          </div>
        )}

        <div className="bg-white py-8 px-6 shadow-xl rounded-xl sm:px-8 border border-slate-200">
          <div className="mb-5 pb-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Reset Password</h2>
              <p className="text-xs text-slate-500 mt-0.5">We will send a one-time verification link</p>
            </div>
            <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-600">
              <Mail className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>

          {message ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                <div className="flex items-center gap-2 font-bold mb-1 text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" strokeWidth={1.75} />
                  <span>Check your inbox</span>
                </div>
                <p>{message}</p>
                <p className="mt-2 text-[11px] text-emerald-700/80 border-t border-emerald-200/60 pt-2">
                  If testing locally, reset links also output to the local API server terminal.
                </p>
              </div>

              <div className="pt-2">
                <Link to="/login">
                  <Button variant="secondary" size="md" className="w-full" icon={ArrowLeft}>
                    Return to Sign In
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <Input
                label="Government Work Email"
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
                  className="w-full bg-[#01275f] hover:bg-[#07387c]"
                  loading={submitting}
                >
                  Send Reset Link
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

        <p className="mt-6 text-center text-[11px] text-blue-200/60">
          Department Reporting and Irrigation Performance
        </p>
      </div>
    </div>
  );
}
