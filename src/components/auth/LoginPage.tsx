import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { motion } from 'motion/react';
import { FormEvent, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../../lib/supabaseClient';

type AuthMode = 'login' | 'signup' | 'forgot';

interface LoginPageProps {
  initialMode?: 'login' | 'signup';
  portalRole?: 'employee' | 'manager';
  onBackToLanding?: () => void;
}

export function LoginPage({ initialMode = 'login', portalRole, onBackToLanding }: LoginPageProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
    setMessage(null);
  }, [initialMode]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setMessage(null);
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setMessage(null);
    if (!supabase) {
      setError('Supabase Authentication is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.');
      return;
    }
    setGoogleLoading(true);
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });
      if (authError) {
        setError(authError.message);
        setGoogleLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start Google sign-in.');
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!supabase) {
      setError('Supabase Authentication is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.');
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your email address.');
      return;
    }

    if (mode !== 'forgot' && password.length < 6) {
      setError('Please enter a password of at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInError) {
          setError(signInError.message);
        }
      } else if (mode === 'signup') {
        if (!fullName.trim()) {
          setError('Please enter your full name.');
          setLoading(false);
          return;
        }
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              full_name: fullName.trim(),
            },
          },
        });
        if (signUpError) {
          setError(signUpError.message);
        } else if (!data.session) {
          setMessage('Account created! Please check your email inbox to confirm your email address, then log in.');
          setMode('login');
        }
      } else {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: window.location.origin,
        });
        if (resetError) {
          setError(resetError.message);
        } else {
          setMessage('Password reset link sent! Check your email inbox to set a new password.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen hero-saas-bg text-[#FAF7EC] relative overflow-x-clip flex flex-col">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 hero-grid-pattern opacity-70" />
      <div aria-hidden="true" className="pointer-events-none fixed -top-36 right-[-120px] w-[420px] h-[420px] rounded-full border border-[#9CA764]/15 animate-orbit-slow" />
      <div aria-hidden="true" className="pointer-events-none fixed -bottom-44 left-[-140px] w-[480px] h-[480px] rounded-full border border-[#F1E8C7]/10 animate-orbit-slow" />

      {/* Minimal Auth Top Header */}
      <header className="relative z-20 border-b border-[#DCE2C4]/12 bg-[#20251C]/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F1E8C7] to-[#9CA764] flex items-center justify-center shadow-lg shadow-black/30">
              <Activity className="w-5 h-5 text-[#20251C] stroke-[2.5]" aria-hidden="true" />
            </div>
            <div>
              <div className="font-display font-extrabold text-base tracking-tight text-[#FAF7EC] leading-none">
                PULSEIQ
              </div>
              <div className="text-[11px] text-[#DCE2C4] mt-0.5">Voice-of-Store AI Platform</div>
            </div>
          </div>

          {onBackToLanding && (
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#343D25]/80 hover:bg-[#343D25] border border-[#DCE2C4]/20 text-xs font-medium text-[#F1E8C7] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </button>
          )}
        </div>
      </header>

      {/* Centered Authentication Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 py-10 sm:py-14">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-md surface-dark-elevated rounded-2xl p-6 sm:p-8 space-y-5"
        >
          {portalRole && (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#343D25] border border-[#9CA764]/40 text-[#F1E8C7] text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 text-[#9CA764]" />
              <span>
                {portalRole === 'employee'
                  ? 'Employee Portal · Store Staff Login'
                  : 'Manager Portal · Retail Intelligence Login'}
              </span>
            </div>
          )}
          {/* Mode Switch Tabs */}
          {mode !== 'forgot' && (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#20251C] border border-[#DCE2C4]/15">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#9CA764] text-[#20251C]'
                    : 'text-[#DCE2C4] hover:text-[#FAF7EC]'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[#9CA764] text-[#20251C]'
                    : 'text-[#DCE2C4] hover:text-[#FAF7EC]'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          <div>
            <h1 className="text-xl font-bold text-[#FAF7EC] tracking-tight">
              {mode === 'login' && 'Welcome back to PULSEIQ'}
              {mode === 'signup' && 'Create your PULSEIQ workspace'}
              {mode === 'forgot' && 'Reset your password'}
            </h1>
            <p className="text-xs text-[#DCE2C4] mt-1">
              {mode === 'login' && 'Sign in to access your store feedback dashboard.'}
              {mode === 'signup' && 'Start turning customer feedback into store actions.'}
              {mode === 'forgot' && 'Enter your email and we will send a password reset link.'}
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div className="p-3.5 rounded-xl bg-[#B86A1B]/18 border border-[#F1E8C7]/25 text-xs text-[#F1E8C7] space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Supabase Auth Setup Needed</span>
              </div>
              <p className="text-[#DCE2C4] leading-relaxed">
                Add <code className="font-mono text-[#FAF7EC]">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono text-[#FAF7EC]">VITE_SUPABASE_ANON_KEY</code> to your{' '}
                <code className="font-mono text-[#FAF7EC]">.env</code> file to enable live email and Google sign-in.
              </p>
            </div>
          )}

          {/* Google Sign-In Button */}
          {mode !== 'forgot' && (
            <>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={googleLoading || loading}
                className="w-full py-2.5 px-4 rounded-xl bg-[#FAF7EC] text-[#20251C] hover:bg-[#F1E8C7] disabled:opacity-60 font-semibold text-xs flex items-center justify-center gap-2.5 transition-colors cursor-pointer shadow-md"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                <span>Continue with Google</span>
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[#DCE2C4]/15" />
                <span className="px-3 text-[11px] text-[#DCE2C4]/80">or with email</span>
                <div className="flex-grow border-t border-[#DCE2C4]/15" />
              </div>
            </>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#F1E8C7] mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#9CA764] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Ananya Deshmukh"
                    autoComplete="name"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm text-[#FAF7EC] placeholder:text-[#DCE2C4]/45 bg-[#20251C] border border-[#DCE2C4]/20 rounded-xl focus:outline-none focus:border-[#9CA764]"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#F1E8C7] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#9CA764] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@storecompany.com"
                  autoComplete="email"
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm text-[#FAF7EC] placeholder:text-[#DCE2C4]/45 bg-[#20251C] border border-[#DCE2C4]/20 rounded-xl focus:outline-none focus:border-[#9CA764]"
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="auth-password" className="block text-xs font-medium text-[#F1E8C7]">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs text-[#9CA764] hover:text-[#F1E8C7] transition-colors cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#9CA764] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    className="w-full pl-10 pr-10 py-2.5 text-sm text-[#FAF7EC] placeholder:text-[#DCE2C4]/45 bg-[#20251C] border border-[#DCE2C4]/20 rounded-xl focus:outline-none focus:border-[#9CA764]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#DCE2C4] hover:text-[#FAF7EC] p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 rounded-xl bg-[#B83B33]/25 border border-[#D96B5C]/45 text-xs text-[#FAF7EC]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#F1E8C7]" />
                <span>{error}</span>
              </div>
            )}

            {message && (
              <div
                role="status"
                className="flex items-start gap-2 p-3 rounded-xl bg-[#9CA764]/20 border border-[#9CA764]/45 text-xs text-[#FAF7EC]"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#F1E8C7]" />
                <span>{message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full py-2.5 px-4 rounded-xl bg-[#9CA764] hover:bg-[#AEBA73] disabled:opacity-60 text-[#20251C] font-semibold text-xs flex items-center justify-center gap-2 shadow-lg shadow-black/35 transition-colors cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Please wait...</span>
                </>
              ) : mode === 'login' ? (
                <>
                  <span>Log In to Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : mode === 'signup' ? (
                <>
                  <span>Create Account</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>Send Password Reset Link</span>
                </>
              )}
            </button>
          </form>

          {/* Footer Note */}
          <div className="pt-3 border-t border-[#DCE2C4]/12 flex items-center justify-between text-[11px] text-[#DCE2C4]">
            {mode === 'forgot' ? (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="font-semibold text-[#F1E8C7] hover:text-[#9CA764] transition-colors cursor-pointer"
              >
                ← Back to Log In
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[#DCE2C4]/80">
                <ShieldCheck className="w-3.5 h-3.5 text-[#9CA764]" />
                Protected by Supabase Auth
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-[#9CA764]">
              <Sparkles className="w-3 h-3" />
              Isolated Workspace
            </span>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
