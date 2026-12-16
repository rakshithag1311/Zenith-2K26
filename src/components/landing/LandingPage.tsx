import {
  Activity,
  ArrowRight,
  BrainCircuit,
  GitBranch,
  Globe2,
  Layers,
  Menu,
  MessageSquareText,
  Radar,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { lazy, Suspense, useState } from 'react';
import {
  StepAIBrainIllustration,
  StepCollectChatterIllustration,
  StepFloatingActionChartIllustration,
  StepStoreShelvesAlertIllustration,
} from './LandingIllustrations';

const RetailGlobe3D = lazy(() => import('./RetailGlobe3D'));

interface LandingPageProps {
  onNavigateAuth: (mode?: 'login' | 'signup') => void;
}

const FEATURES = [
  {
    icon: MessageSquareText,
    tag: '01 · FEEDBACK COLLECTION',
    title: 'Unified Store Chatter Capture',
    description:
      'Ingest Google reviews, in-app shopper ratings, staff shift notes, and call-centre tickets in English, Hinglish, Tamil, and Marathi within one timeline.',
    highlight: '4 Channels · 4 Languages',
  },
  {
    icon: BrainCircuit,
    tag: '02 · AI ANALYSIS',
    title: 'Multi-Task Retail Classification',
    description:
      'Trained Scikit-learn NLP models filter vague noise, deduplicate repeated alerts across channels, and score severity and actionability automatically.',
    highlight: '33 Issue Classes · Live Confidence',
  },
  {
    icon: Radar,
    tag: '03 · ISSUE IDENTIFICATION',
    title: 'Early Surge & Silent Risk Detection',
    description:
      'Spot creeping store problems—like failing dairy chillers, POS printer jams, expired stock, or long billing queues—days before weekly reports flag them.',
    highlight: 'Safety & Hygiene Override',
  },
  {
    icon: GitBranch,
    tag: '04 · DEPARTMENT ROUTING',
    title: 'Automated Team Assignment',
    description:
      'Route verified incidents straight to Store Operations, Supply Chain, Digital & IT, Merchandising, or HR with clear recommended actions and SLAs.',
    highlight: 'Action Center Ready',
  },
];

function GlobeLoadingFallback() {
  return (
    <div className="w-full h-[430px] sm:h-[510px] lg:h-[560px] flex items-center justify-center relative">
      <div className="relative w-64 h-64 sm:w-80 sm:h-80 rounded-full border border-[#9CA764]/30 bg-gradient-to-br from-[#343D25]/60 to-[#20251C]/90 flex flex-col items-center justify-center gap-3 shadow-2xl">
        <div className="w-72 h-72 sm:w-96 sm:h-96 absolute rounded-full border border-[#F1E8C7]/15 animate-orbit-slow pointer-events-none" />
        <Globe2 className="w-10 h-10 text-[#9CA764] animate-pulse" />
        <span className="text-xs font-medium text-[#F1E8C7]">Initializing 3D Retail Globe...</span>
      </div>
    </div>
  );
}

export function LandingPage({ onNavigateAuth }: LandingPageProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const handleAnchorClick = () => {
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#20251C] text-[#FAF7EC] relative overflow-x-clip">
      {/* Subtle architectural background texture */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 hero-grid-pattern opacity-65" />

      {/* 1. Minimal Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#DCE2C4]/12 bg-[#20251C]/88 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#home" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F1E8C7] to-[#9CA764] flex items-center justify-center shadow-md shadow-black/30">
              <Activity className="w-5 h-5 text-[#20251C] stroke-[2.5]" aria-hidden="true" />
            </div>
            <div>
              <div className="font-display font-extrabold text-base tracking-tight text-[#FAF7EC] leading-none">
                PULSEIQ
              </div>
              <div className="text-[11px] text-[#DCE2C4] mt-0.5">Retail Intelligence</div>
            </div>
          </a>

          {/* Desktop Links */}
          <nav aria-label="Primary landing navigation" className="hidden md:flex items-center gap-8 text-xs font-medium text-[#DCE2C4]">
            <a href="#home" className="hover:text-[#F1E8C7] transition-colors">
              Home
            </a>
            <a href="#features" className="hover:text-[#F1E8C7] transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#F1E8C7] transition-colors">
              How It Works
            </a>
            <a href="#about" className="hover:text-[#F1E8C7] transition-colors">
              About
            </a>
          </nav>

          {/* Subtle Action Button (navigates to dedicated login route; no inline form) */}
          <div className="hidden md:flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateAuth('login')}
              className="px-4 py-2 rounded-xl bg-[#9CA764] hover:bg-[#AEBA73] text-[#20251C] text-xs font-semibold transition-colors cursor-pointer shadow-sm"
            >
              Get Started
            </button>
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden p-2 rounded-lg text-[#F1E8C7] hover:bg-[#343D25] transition-colors"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="md:hidden border-t border-[#DCE2C4]/12 bg-[#20251C] px-4 py-4 space-y-3 text-sm">
            <div className="flex flex-col space-y-2 text-[#DCE2C4]">
              <a href="#home" onClick={handleAnchorClick} className="py-1.5 hover:text-[#F1E8C7]">
                Home
              </a>
              <a href="#features" onClick={handleAnchorClick} className="py-1.5 hover:text-[#F1E8C7]">
                Features
              </a>
              <a href="#how-it-works" onClick={handleAnchorClick} className="py-1.5 hover:text-[#F1E8C7]">
                How It Works
              </a>
              <a href="#about" onClick={handleAnchorClick} className="py-1.5 hover:text-[#F1E8C7]">
                About
              </a>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                onNavigateAuth('login');
              }}
              className="w-full py-2.5 rounded-xl bg-[#9CA764] text-[#20251C] font-semibold text-xs"
            >
              Get Started
            </button>
          </div>
        )}
      </header>

      <main className="relative z-10">
        {/* 2, 3, 4. HERO SECTION WITH INTERACTIVE 3D RETAIL GLOBE */}
        <section
          id="home"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-16 sm:pt-12 sm:pb-24"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Hero Copy (No auth form or login card here) */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-5 space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#343D25] border border-[#9CA764]/40 text-xs font-medium text-[#F1E8C7]">
                <Sparkles className="w-3.5 h-3.5 text-[#9CA764]" aria-hidden="true" />
                <span>AI-Powered Retail Feedback Intelligence</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[2.95rem] font-extrabold text-[#FAF7EC] tracking-tight leading-[1.1]">
                Every Store Has a Story.{' '}
                <span className="text-[#9CA764]">We Turn It Into Action.</span>
              </h1>

              <p className="text-sm sm:text-base text-[#DCE2C4] leading-relaxed max-w-xl">
                Unify customer reviews, app comments, call tickets, and staff floor notes across every retail format. PULSEIQ detects real operational risks in seconds and routes clear actions directly to the team that can fix them.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigateAuth('login')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#9CA764] hover:bg-[#AEBA73] text-[#20251C] font-semibold text-sm transition-colors shadow-lg shadow-black/30 cursor-pointer"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#features"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#343D25]/70 hover:bg-[#343D25] border border-[#DCE2C4]/20 text-[#F1E8C7] font-medium text-sm transition-colors"
                >
                  <span>Explore Features</span>
                </a>
              </div>

              {/* Clean ecosystem tags */}
              <div className="pt-3 border-t border-[#DCE2C4]/12 grid grid-cols-3 gap-3 text-xs">
                <div>
                  <div className="font-mono font-bold text-[#F1E8C7] text-sm">6 Store Types</div>
                  <div className="text-[#DCE2C4]/75 mt-0.5">Grocery to Malls</div>
                </div>
                <div>
                  <div className="font-mono font-bold text-[#F1E8C7] text-sm">4 Languages</div>
                  <div className="text-[#DCE2C4]/75 mt-0.5">EN · HI · TA · MR</div>
                </div>
                <div>
                  <div className="font-mono font-bold text-[#F1E8C7] text-sm">33 Classes</div>
                  <div className="text-[#DCE2C4]/75 mt-0.5">Direct Team Routing</div>
                </div>
              </div>
            </motion.div>

            {/* Large Interactive 3D Retail Intelligence Globe */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.08 }}
              className="lg:col-span-7"
            >
              <div className="rounded-3xl bg-gradient-to-b from-[#2A3122]/85 to-[#20251C]/95 border border-[#DCE2C4]/15 shadow-2xl shadow-black/45 overflow-hidden">
                <Suspense fallback={<GlobeLoadingFallback />}>
                  <RetailGlobe3D />
                </Suspense>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 5. FEATURE SECTION (Warm Cream contrast section) */}
        <section id="features" className="bg-[#F1E8C7] text-[#303329] py-20 sm:py-24 border-y border-[#DCE2C4]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45 }}
              className="max-w-2xl space-y-3"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#DCE2C4] text-[#343D25] text-xs font-semibold">
                <Layers className="w-3.5 h-3.5" />
                <span>Platform Capabilities</span>
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#20251C]">
                Built for Real Store Floors, Not Vanity Dashboards
              </h2>
              <p className="text-sm sm:text-base text-[#5A604D] leading-relaxed">
                From messy customer messages to department-owned tasks, every step is engineered to surface critical issues early and eliminate manual triage.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {FEATURES.map((feat, i) => {
                const Icon = feat.icon;
                return (
                  <motion.article
                    key={feat.title}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.4, delay: i * 0.06 }}
                    className="rounded-2xl bg-[#FAF7EC] border border-[#DCE2C4] p-6 sm:p-7 shadow-sm hover:shadow-md hover:border-[#9CA764] transition-all flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-mono text-[11px] font-semibold text-[#5D7041]">
                          {feat.tag}
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-[#343D25] text-[#F1E8C7] flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="text-lg font-bold text-[#20251C] tracking-tight">
                        {feat.title}
                      </h3>
                      <p className="text-sm text-[#5A604D] leading-relaxed">
                        {feat.description}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[#DCE2C4]/80 flex items-center justify-between text-xs font-medium text-[#343D25]">
                      <span>Verified Workflow</span>
                      <span className="font-mono text-[11px] px-2.5 py-1 rounded-md bg-[#DCE2C4]/70">
                        {feat.highlight}
                      </span>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>

        {/* 6. HOW IT WORKS SECTION */}
        <section id="how-it-works" className="py-20 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 scene-3d-stage">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45 }}
            className="text-center max-w-2xl mx-auto space-y-3"
          >
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#343D25] border border-[#9CA764]/40 text-xs font-semibold text-[#F1E8C7]">
              How It Works
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#FAF7EC] tracking-tight">
              From Multilingual Feedback to Store Fixes in Four Steps
            </h2>
            <p className="text-sm text-[#DCE2C4]">
              Continuous intelligence connecting every store format, channel, and operations team.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <article className="surface-dark-panel card-3d-tilt rounded-2xl p-5 hover:border-[#9CA764]/60 flex flex-col justify-between gap-4">
              <div className="rounded-xl bg-[#20251C] border border-[#DCE2C4]/10 p-2">
                <StepCollectChatterIllustration />
              </div>
              <div className="space-y-1.5">
                <span className="inline-block font-mono text-[11px] font-semibold text-[#9CA764]">
                  STEP 01 · COLLECT
                </span>
                <h3 className="text-sm font-bold text-[#FAF7EC]">Gather All Store Chatter</h3>
                <p className="text-xs text-[#DCE2C4] leading-relaxed">
                  Unify public reviews, mobile app feedback, call logs, and staff shift notes from every store location.
                </p>
              </div>
            </article>

            <article className="surface-dark-panel card-3d-tilt rounded-2xl p-5 hover:border-[#9CA764]/60 flex flex-col justify-between gap-4">
              <div className="rounded-xl bg-[#20251C] border border-[#DCE2C4]/10 p-2">
                <StepAIBrainIllustration />
              </div>
              <div className="space-y-1.5">
                <span className="inline-block font-mono text-[11px] font-semibold text-[#F1E8C7]">
                  STEP 02 · ANALYZE
                </span>
                <h3 className="text-sm font-bold text-[#FAF7EC]">Normalize &amp; Classify</h3>
                <p className="text-xs text-[#DCE2C4] leading-relaxed">
                  Scikit-learn TF-IDF &amp; classifier pipelines decode English, Hinglish, Tamil, and Marathi signals accurately.
                </p>
              </div>
            </article>

            <article className="surface-dark-panel card-3d-tilt rounded-2xl p-5 hover:border-[#9CA764]/60 flex flex-col justify-between gap-4">
              <div className="rounded-xl bg-[#20251C] border border-[#DCE2C4]/10 p-2">
                <StepStoreShelvesAlertIllustration />
              </div>
              <div className="space-y-1.5">
                <span className="inline-block font-mono text-[11px] font-semibold text-[#9CA764]">
                  STEP 03 · IDENTIFY
                </span>
                <h3 className="text-sm font-bold text-[#FAF7EC]">Surface Emerging Risks</h3>
                <p className="text-xs text-[#DCE2C4] leading-relaxed">
                  Detect rising store complaints, hygiene incidents, and hardware glitches early—with safety overrides enforced.
                </p>
              </div>
            </article>

            <article className="surface-dark-panel card-3d-tilt rounded-2xl p-5 hover:border-[#9CA764]/60 flex flex-col justify-between gap-4">
              <div className="rounded-xl bg-[#20251C] border border-[#DCE2C4]/10 p-2">
                <StepFloatingActionChartIllustration />
              </div>
              <div className="space-y-1.5">
                <span className="inline-block font-mono text-[11px] font-semibold text-[#F1E8C7]">
                  STEP 04 · ROUTE &amp; ACT
                </span>
                <h3 className="text-sm font-bold text-[#FAF7EC]">Dispatch &amp; Track Resolution</h3>
                <p className="text-xs text-[#DCE2C4] leading-relaxed">
                  Create traceable action tasks for Operations, Supply Chain, Digital, Merchandising, or HR teams.
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* 7. ABOUT SECTION */}
        <section id="about" className="bg-[#272E21] border-t border-[#DCE2C4]/12 py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#9CA764] uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                <span>About PULSEIQ</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#FAF7EC] tracking-tight">
                Designed for Retail Operators Who Care About Every Shopper Visit
              </h2>
              <p className="text-sm text-[#DCE2C4] leading-relaxed">
                Retail teams receive thousands of fragmented comments every week—from grocery chillers warming up to pharmacy shelf stockouts or electronics POS delays. PULSEIQ combines fast machine learning triage with strict workspace isolation so each retail team acts quickly on real store evidence.
              </p>
            </div>

            <div className="lg:col-span-5 grid grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-[#20251C] border border-[#DCE2C4]/12 space-y-1">
                <div className="text-[#9CA764] font-semibold">Workspace Privacy</div>
                <p className="text-[#DCE2C4]/85 leading-relaxed">
                  Row-level security isolates every store manager&apos;s feedback and task queue in Supabase.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-[#20251C] border border-[#DCE2C4]/12 space-y-1">
                <div className="text-[#F1E8C7] font-semibold">Safety First Policy</div>
                <p className="text-[#DCE2C4]/85 leading-relaxed">
                  Allergens, food safety, hygiene, and staff misconduct are escalated automatically.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 8. FINAL GET STARTED CTA */}
        <section className="py-16 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-gradient-to-br from-[#343D25] via-[#2C3420] to-[#20251C] border border-[#9CA764]/40 p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 shadow-2xl shadow-black/40">
            <div className="space-y-2.5 max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#FAF7EC] tracking-tight">
                Ready to listen to every store at scale?
              </h2>
              <p className="text-sm text-[#DCE2C4] leading-relaxed">
                Launch your isolated PULSEIQ workspace to run live ML predictions, explore store intelligence charts, and manage department actions.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateAuth('login')}
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#9CA764] hover:bg-[#AEBA73] text-[#20251C] font-bold text-sm transition-colors shadow-lg shadow-black/30 cursor-pointer"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* 9. FOOTER */}
      <footer className="border-t border-[#DCE2C4]/12 bg-[#1B2018] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#DCE2C4]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#9CA764] flex items-center justify-center">
              <Activity className="w-4 h-4 text-[#20251C] stroke-[2.5]" aria-hidden="true" />
            </div>
            <span className="font-semibold text-[#FAF7EC]">PULSEIQ</span>
            <span className="text-[#DCE2C4]/50">·</span>
            <span>Retail Voice-of-Store Intelligence</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <a href="#home" className="hover:text-[#F1E8C7] transition-colors">
              Home
            </a>
            <a href="#features" className="hover:text-[#F1E8C7] transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#F1E8C7] transition-colors">
              How It Works
            </a>
            <a href="#about" className="hover:text-[#F1E8C7] transition-colors">
              About
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
