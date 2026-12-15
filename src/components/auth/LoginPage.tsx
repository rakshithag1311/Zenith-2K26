import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  User,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../../lib/supabaseClient';
import {
  HeroRetailSceneIllustration,
  StepAIBrainIllustration,
  StepCollectChatterIllustration,
  StepFloatingActionChartIllustration,
  StepStoreShelvesAlertIllustration,
} from '../landing/LandingIllustrations';

type AuthMode = 'login' | 'signup' | 'forgot';

export function LoginPage() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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
    <div className="min-h-screen hero-saas-bg text-[#E6ECF8] relative overflow-x-clip">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 hero-grid-pattern opacity-70" />

      {/* Top Landing Header */}
      <header className="relative z-20 border-b border-white/8 bg-[#070C1B]/75 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#42D9E8] to-[#2563EB] flex items-center justify-center shadow-lg shadow-[#42D9E8]/25">
              <Activity className="w-5 h-5 text-[#071127] stroke-[2.5]" aria-hidden="true" />
            </div>
            <div>
              <div className="font-display font-extrabold text-base tracking-tight text-white leading-none">
                PULSEIQ
              </div>
              <div className="text-[11px] text-[#67E8F9] mt-0.5">Voice-of-Store AI Platform</div>
            </div>
          </div>

          <nav aria-label="Landing navigation" className="hidden sm:flex items-center gap-6 text-xs font-medium text-slate-300">
            <a href="#how-it-works" className="hover:text-[#42D9E8] transition-colors">
              How It Works
            </a>
            <a href="#auth-card" onClick={() => switchMode('login')} className="hover:text-[#42D9E8] transition-colors">
              Log In
            </a>
            <a
              href="#auth-card"
              onClick={() => switchMode('signup')}
              className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#42D9E8] to-[#3B82F6] text-[#071127] font-semibold hover:opacity-95 transition-opacity"
            >
              Get Started Free
            </a>
          </nav>
        </div>
      </header>

      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-16">
        {/* HERO SECTION */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left: Hero Copy + 3D Cartoon Retail & AI Diorama */}
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#42D9E8]/10 border border-[#42D9E8]/25 text-xs font-medium text-[#67E8F9]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>AI Retail Feedback Intelligence · Zero Guesswork</span>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold text-white tracking-tight leading-[1.14]">
                Turn messy store feedback into{' '}
                <span className="bg-gradient-to-r from-[#67E8F9] via-[#38BDF8] to-[#60A5FA] bg-clip-text text-transparent">
                  clear daily actions.
                </span>
              </h1>
              <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                Built for store owners and retail teams. Our AI reads customer reviews, app ratings, staff shift notes, and call transcripts—spotting broken chillers, long queues, and stock issues before they spread.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <span className="px-3 py-1.5 rounded-lg bg-[#0E1731]/90 border border-[#38BDF8]/25 text-slate-200">
                4 Feedback Sources
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-[#0E1731]/90 border border-[#38BDF8]/25 text-slate-200">
                English · Hinglish · Tamil · Marathi
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-[#0E1731]/90 border border-[#38BDF8]/25 text-slate-200">
                Instant Rising Issue Alerts
              </span>
            </div>

            <HeroRetailSceneIllustration />
          </div>

          {/* Right: Frosted SaaS Auth Card */}
          <div
            id="auth-card"
            className="lg:col-span-5 surface-panel-elevated rounded-2xl p-6 sm:p-8 border border-[#42D9E8]/25 shadow-2xl shadow-blue-950/50"
          >
            <div className="max-w-md w-full mx-auto space-y-5">
              <div>
                <h2 className="text-xl font-bold text-white tracking-tight">
                  {mode === 'login' && 'Welcome back'}
                  {mode === 'signup' && 'Create your PULSEIQ account'}
                  {mode === 'forgot' && 'Reset your password'}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {mode === 'login' && 'Sign in to access your store feedback dashboard.'}
                  {mode === 'signup' && 'Start turning customer feedback into store actions.'}
                  {mode === 'forgot' && 'Enter your email and we will send a password reset link.'}
                </p>
              </div>

              {!isSupabaseConfigured && (
                <div className="p-3.5 rounded-xl bg-[#F5A623]/10 border border-[#F5A623]/30 text-xs text-[#FDE68A] space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Supabase Auth Setup Needed</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    Add <code className="font-mono text-white">VITE_SUPABASE_URL</code> and{' '}
                    <code className="font-mono text-white">VITE_SUPABASE_ANON_KEY</code> to your{' '}
                    <code className="font-mono text-white">.env</code> file to enable live email and Google sign-in.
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
                    className="w-full py-2.5 px-4 rounded-xl bg-white text-[#0B1020] hover:bg-slate-100 disabled:opacity-60 font-semibold text-xs flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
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
                    <div className="flex-grow border-t border-white/10" />
                    <span className="px-3 text-[11px] text-slate-400">or with email</span>
                    <div className="flex-grow border-t border-white/10" />
                  </div>
                </>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label htmlFor="auth-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-name"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g., Ananya Deshmukh"
                        autoComplete="name"
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 bg-[#0B1020] border border-white/12 rounded-xl focus:outline-none focus:border-[#42D9E8]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@storecompany.com"
                      autoComplete="email"
                      required
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 bg-[#0B1020] border border-white/12 rounded-xl focus:outline-none focus:border-[#42D9E8]"
                    />
                  </div>
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300">
                        Password
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-xs text-[#42D9E8] hover:text-white transition-colors"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        required
                        className="w-full pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-slate-500 bg-[#0B1020] border border-white/12 rounded-xl focus:outline-none focus:border-[#42D9E8]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 p-3 rounded-xl bg-[#FF6B7A]/10 border border-[#FF6B7A]/30 text-xs text-[#FF6B7A]"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {message && (
                  <div
                    role="status"
                    className="flex items-start gap-2 p-3 rounded-xl bg-[#34D399]/10 border border-[#34D399]/30 text-xs text-[#34D399]"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{message}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || googleLoading}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#38BDF8] to-[#2563EB] hover:opacity-95 disabled:opacity-60 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-lg shadow-blue-900/40 transition-opacity cursor-pointer"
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

              {/* Mode Switch Footer */}
              <div className="pt-2 border-t border-white/8 text-center text-xs text-slate-400">
                {mode === 'login' && (
                  <span>
                    New to PULSEIQ?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="font-semibold text-[#42D9E8] hover:text-white transition-colors"
                    >
                      Create an account
                    </button>
                  </span>
                )}
                {mode === 'signup' && (
                  <span>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold text-[#42D9E8] hover:text-white transition-colors"
                    >
                      Log in instead
                    </button>
                  </span>
                )}
                {mode === 'forgot' && (
                  <span>
                    Remembered your password?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold text-[#42D9E8] hover:text-white transition-colors"
                    >
                      Back to login
                    </button>
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS SECTION (With Dedicated 3D Cartoon Vector Illustrations) */}
        <section id="how-it-works" className="space-y-6 pt-4">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#38BDF8]/10 border border-[#38BDF8]/25 text-[11px] font-semibold text-[#67E8F9]">
              How PULSEIQ Works
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              From noisy store reviews to organized team fixes
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Visual workflow built for busy store owners, regional leads, and retail operations teams.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <article className="surface-panel rounded-2xl p-5 border border-white/10 hover:border-[#42D9E8]/40 transition-colors flex flex-col justify-between gap-4">
              <div className="rounded-xl bg-[#070E22] border border-white/6 p-2">
                <StepCollectChatterIllustration />
              </div>
              <div className="space-y-1.5">
                <span className="inline-block font-mono text-[11px] font-semibold text-[#42D9E8]">
                  STEP 01 · COLLECT
                </span>
                <h3 className="text-sm font-bold text-white">Gather All Store Chatter</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Combine online reviews, app ratings, staff floor notes, and call centre tickets in one workspace.
                </p>
              </div>
            </article>

            <article className="surface-panel rounded-2xl p-5 border border-white/10 hover:border-[#42D9E8]/40 transition-colors flex flex-col justify-between gap-4">
              <div className="rounded-xl bg-[#070E22] border border-white/6 p-2">
                <StepAIBrainIllustration />
              </div>
              <div className="space-y-1.5">
                <span className="inline-block font-mono text-[11px] font-semibold text-[#60A5FA]">
                  STEP 02 · ANALYZE
                </span>
                <h3 className="text-sm font-bold text-white">AI Brain Understands Language</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Scikit-learn models read English, Hinglish, Tamil, and Marathi feedback and tag urgency accurately.
                </p>
              </div>
            </article>

            <article className="surface-panel rounded-2xl p-5 border border-white/10 hover:border-[#42D9E8]/40 transition-colors flex flex-col justify-between gap-4">
              <div className="rounded-xl bg-[#070E22] border border-white/6 p-2">
                <StepStoreShelvesAlertIllustration />
              </div>
              <div className="space-y-1.5">
                <span className="inline-block font-mono text-[11px] font-semibold text-[#42D9E8]">
                  STEP 03 · DETECT
                </span>
                <h3 className="text-sm font-bold text-white">Catch Shelf Spikes Early</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Detects sudden complaint jumps—like melting chillers or expired shelves—days before they escalate.
                </p>
              </div>
            </article>

            <article className="surface-panel rounded-2xl p-5 border border-white/10 hover:border-[#42D9E8]/40 transition-colors flex flex-col justify-between gap-4">
              <div className="rounded-xl bg-[#070E22] border border-white/6 p-2">
                <StepFloatingActionChartIllustration />
              </div>
              <div className="space-y-1.5">
                <span className="inline-block font-mono text-[11px] font-semibold text-[#34D399]">
                  STEP 04 · ACT
                </span>
                <h3 className="text-sm font-bold text-white">Clear Actions &amp; Live Charts</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Routes tasks directly to Store Ops, Supply Chain, Digital, Merchandising, or HR with progress tracking.
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* Bottom Trust Strip */}
        <footer className="pt-6 border-t border-white/8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#42D9E8]" aria-hidden="true" />
            <span>Protected by Supabase Authentication · Powered by FastAPI &amp; Scikit-learn</span>
          </div>
          <a
            href="#auth-card"
            className="text-[#42D9E8] hover:text-white font-medium transition-colors"
          >
            Sign in or create your isolated store workspace ↑
          </a>
        </footer>
      </main>
    </div>
  );
}
