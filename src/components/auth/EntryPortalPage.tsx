import { Activity, ArrowLeft, ArrowRight, ClipboardList, MessageSquareHeart } from 'lucide-react';

interface EntryPortalPageProps {
  onSelectCustomer: () => void;
  onSelectEmployee: () => void;
  onBackToLanding: () => void;
}

export function EntryPortalPage({
  onSelectCustomer,
  onSelectEmployee,
  onBackToLanding,
}: EntryPortalPageProps) {
  return (
    <div className="min-h-screen bg-[#F1E8C7] text-[#303329] flex flex-col justify-between p-6 sm:p-10">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#343D25] hover:text-[#20251C] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>

        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#343D25] flex items-center justify-center">
            <Activity className="w-4 h-4 text-[#F1E8C7]" />
          </div>
          <span className="font-display font-extrabold text-base tracking-tight text-[#20251C]">
            PULSEIQ
          </span>
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto my-auto py-10 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold bg-[#DCE2C4] text-[#343D25]">
            Retail Voice-of-Store Platform
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#20251C] tracking-tight">
            Choose How You Want to Use PULSEIQ
          </h1>
          <p className="text-sm text-[#5A604D]">
            Select your role to submit customer feedback, log store shift notes, or manage store actions.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 max-w-3xl mx-auto gap-5">
          {/* 1. Customer */}
          <button
            type="button"
            onClick={onSelectCustomer}
            className="text-left bg-[#FAF7EC] hover:bg-white border border-[#DCE2C4] hover:border-[#9CA764] rounded-2xl p-6 shadow-xs transition-all flex flex-col justify-between gap-6 cursor-pointer group"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-[#9CA764]/20 border border-[#9CA764]/40 flex items-center justify-center">
                <MessageSquareHeart className="w-5 h-5 text-[#343D25]" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#20251C]">Customer – Submit Feedback</h2>
                <p className="text-xs text-[#5A604D] mt-1 leading-relaxed">
                  Share your shopping experience, product availability, or store service feedback in seconds.
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#343D25] group-hover:translate-x-0.5 transition-transform">
              <span>Submit Feedback</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </button>

          {/* 2. Employee */}
          <button
            type="button"
            onClick={onSelectEmployee}
            className="text-left bg-[#FAF7EC] hover:bg-white border border-[#DCE2C4] hover:border-[#9CA764] rounded-2xl p-6 shadow-xs transition-all flex flex-col justify-between gap-6 cursor-pointer group"
          >
            <div className="space-y-3">
              <div className="w-11 h-11 rounded-xl bg-[#343D25]/10 border border-[#343D25]/25 flex items-center justify-center">
                <ClipboardList className="w-5 h-5 text-[#343D25]" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#20251C]">Employee – Employee Login</h2>
                <p className="text-xs text-[#5A604D] mt-1 leading-relaxed">
                  Sign in with your store staff account to report stock shortages, equipment issues, and shift notes.
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#343D25] group-hover:translate-x-0.5 transition-transform">
              <span>Employee Sign In</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </button>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-[#5A604D]">
        PULSEIQ Retail Intelligence · Turning Store Chatter Into Action
      </footer>
    </div>
  );
}
