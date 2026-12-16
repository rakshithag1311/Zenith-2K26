import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  Loader2,
  MessageSquare,
  PhoneCall,
  Radar,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Upload,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { predictFeedbackLive } from '../../services/intelligenceService';
import { markOnboardingComplete } from '../../services/supabaseDataService';
import { RegionId } from '../../types/intelligence';
import { StepAIBrainIllustration, StepFloatingActionChartIllustration } from '../landing/LandingIllustrations';

export interface BusinessOnboardingData {
  businessName: string;
  businessType: string;
  storeCount: string;
  primaryRegion: Exclude<RegionId, 'all'>;
}

interface WelcomeOnboardingPageProps {
  userId: string;
  userName: string;
  userEmail: string;
  onComplete: (data: BusinessOnboardingData, goToFeedback?: boolean) => void;
}

const SAMPLE_DEMO_BATCH = [
  {
    text: 'Milk packet expired 3 days ago on shelf at Indiranagar store',
    channel: 'online_review',
    store_id: 'ST-BLYKN',
    region: 'South',
  },
  {
    text: 'SM note: chiller bay 2 not cooling, ice cream melting at Kankarbagh',
    channel: 'staff_shift_note',
    store_id: 'ST-D69EG',
    region: 'East',
  },
  {
    text: 'Kothrud store me billing counter pe 25 minute line lagi hai',
    channel: 'in_app',
    store_id: 'ST-BWWKH',
    region: 'West',
  },
  {
    text: 'Money debited twice via UPI on app order but order failed',
    channel: 'call_centre_ticket',
    store_id: '',
    region: 'South',
  },
];

export function WelcomeOnboardingPage({
  userId,
  userName,
  userEmail,
  onComplete,
}: WelcomeOnboardingPageProps) {
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('Grocery & Supermarket');
  const [storeCount, setStoreCount] = useState('1–5 stores');
  const [primaryRegion, setPrimaryRegion] = useState<Exclude<RegionId, 'all'>>('south');

  const [saving, setSaving] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveBusinessMetadata = async (data: BusinessOnboardingData) => {
    const res = await markOnboardingComplete(userId, {
      business_name: data.businessName,
      business_type: data.businessType,
      store_count: data.storeCount,
      primary_region: data.primaryRegion,
    });
    if (!res.ok && res.error) {
      throw new Error(res.error);
    }
  };

  const handleSkipToDashboard = async () => {
    setError(null);
    setSaving(true);
    try {
      const data = buildData();
      await markOnboardingComplete(userId);
      onComplete(data, false);
    } finally {
      setSaving(false);
    }
  };

  const buildData = (): BusinessOnboardingData => ({
    businessName: businessName.trim() || `${userName}'s Store`,
    businessType,
    storeCount,
    primaryRegion,
  });

  const handleStartAnalyze = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const data = buildData();
      await saveBusinessMetadata(data);
      onComplete(data, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save your business details.');
    } finally {
      setSaving(false);
    }
  };

  const handleExploreWithSampleData = async () => {
    setError(null);
    setLoadingSample(true);
    try {
      const data = buildData();
      for (const sample of SAMPLE_DEMO_BATCH) {
        await predictFeedbackLive({
          text: sample.text,
          channel: sample.channel,
          store_id: sample.store_id || undefined,
          region: sample.region,
        });
      }
      await saveBusinessMetadata(data);
      window.dispatchEvent(new CustomEvent('pulseiq:supabase-updated'));
      onComplete(data, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run sample ML predictions.');
    } finally {
      setLoadingSample(false);
    }
  };

  return (
    <div className="min-h-screen hero-saas-bg text-[#FAF7EC] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Welcome Masthead */}
        <header className="surface-dark-panel rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border border-[#9CA764]/35">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F1E8C7] to-[#9CA764] flex items-center justify-center shadow-lg shadow-black/25">
                <Activity className="w-5 h-5 text-[#20251C] stroke-[2.5]" />
              </div>
              <div>
                <div className="font-display font-extrabold text-base text-[#FAF7EC] leading-none">PULSEIQ</div>
                <div className="text-[11px] text-[#DCE2C4] mt-0.5">Voice-of-Store Engine</div>
              </div>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#FAF7EC] tracking-tight pt-1">
              Welcome, {userName}!
            </h1>
            <p className="text-sm text-[#DCE2C4] max-w-2xl leading-relaxed">
              PULSEIQ turns messy customer reviews, app comments, employee shift notes, and call centre transcripts into clear store priorities—so you catch problems like broken freezers, expired items, or long queues before they hurt your business.
            </p>
          </div>
          <div className="text-xs text-[#DCE2C4] bg-[#20251C] border border-[#DCE2C4]/15 rounded-xl px-4 py-3 shrink-0">
            <div>Signed in as</div>
            <div className="font-mono text-[#FAF7EC] mt-0.5">{userEmail}</div>
            <div className="text-[#9CA764] mt-1 inline-flex items-center gap-1 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Private Isolated Workspace</span>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Business Onboarding Form */}
          <section className="lg:col-span-6 surface-dark-elevated rounded-2xl p-6 sm:p-7 space-y-5">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#9CA764]">
                <Building2 className="w-4 h-4" />
                <span>Step 1 · Tell Us About Your Business</span>
              </div>
              <h2 className="text-lg font-bold text-[#FAF7EC] mt-1">
                Personalize your store dashboard
              </h2>
              <p className="text-xs text-[#DCE2C4] mt-0.5">
                Saved securely to your account so your settings load automatically next time you log in.
              </p>
            </div>

            <form onSubmit={handleStartAnalyze} className="space-y-4">
              <div>
                <label htmlFor="onb-bname" className="block text-xs font-medium text-[#F1E8C7] mb-1.5">
                  Business Name
                </label>
                <input
                  id="onb-bname"
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g., FreshMart Superstore"
                  className="w-full px-3.5 py-2.5 text-sm text-[#FAF7EC] placeholder:text-[#DCE2C4]/45 bg-[#20251C] border border-[#DCE2C4]/20 rounded-xl focus:outline-none focus:border-[#9CA764]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="onb-btype" className="block text-xs font-medium text-[#F1E8C7] mb-1.5">
                    Business Type
                  </label>
                  <select
                    id="onb-btype"
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs text-[#FAF7EC] bg-[#20251C] border border-[#DCE2C4]/20 rounded-xl focus:outline-none focus:border-[#9CA764]"
                  >
                    <option value="Grocery & Supermarket">Grocery &amp; Supermarket</option>
                    <option value="General Merchandise">General Merchandise</option>
                    <option value="Pharmacy & Wellness">Pharmacy &amp; Wellness</option>
                    <option value="Cafe & Bakery">Cafe &amp; Bakery</option>
                    <option value="Multi-Store Retail">Multi-Store Retail</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="onb-stores" className="block text-xs font-medium text-[#F1E8C7] mb-1.5">
                    Number of Stores
                  </label>
                  <select
                    id="onb-stores"
                    value={storeCount}
                    onChange={(e) => setStoreCount(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs text-[#FAF7EC] bg-[#20251C] border border-[#DCE2C4]/20 rounded-xl focus:outline-none focus:border-[#9CA764]"
                  >
                    <option value="1 store">1 store</option>
                    <option value="1–5 stores">1–5 stores</option>
                    <option value="6–20 stores">6–20 stores</option>
                    <option value="21–60 stores">21–60 stores</option>
                    <option value="60+ stores">60+ stores</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="onb-region" className="block text-xs font-medium text-[#F1E8C7] mb-1.5">
                  Primary Region
                </label>
                <select
                  id="onb-region"
                  value={primaryRegion}
                  onChange={(e) => setPrimaryRegion(e.target.value as Exclude<RegionId, 'all'>)}
                  className="w-full px-3 py-2.5 text-xs text-[#FAF7EC] bg-[#20251C] border border-[#DCE2C4]/20 rounded-xl focus:outline-none focus:border-[#9CA764]"
                >
                  <option value="south">South Region</option>
                  <option value="west">West Region</option>
                  <option value="north">North Region</option>
                  <option value="east">East Region</option>
                  <option value="central">Central Region</option>
                </select>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-[#B83B33]/25 border border-[#D96B5C]/45 text-xs text-[#FAF7EC]">
                  {error}
                </div>
              )}

              <div className="pt-2 space-y-2.5">
                <button
                  type="submit"
                  disabled={saving || loadingSample}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#9CA764] hover:bg-[#AEBA73] disabled:opacity-60 text-[#20251C] font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving business details...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Analyze Feedback (Start with Empty Dashboard)</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleExploreWithSampleData()}
                  disabled={saving || loadingSample}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#FAF7EC]/10 hover:bg-[#FAF7EC]/16 border border-[#DCE2C4]/20 disabled:opacity-60 text-[#F1E8C7] font-medium text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  {loadingSample ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Running AI on 4 sample feedback messages...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5 text-[#9CA764]" />
                      <span>Load 4 Optional Sample Feedback Messages (Demo Exploration)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleSkipToDashboard()}
                  disabled={saving || loadingSample}
                  className="w-full py-2 px-4 rounded-xl text-[#DCE2C4] hover:text-[#FAF7EC] hover:bg-[#FAF7EC]/8 disabled:opacity-60 text-xs transition-colors"
                >
                  Skip setup &amp; go straight to Dashboard
                </button>
              </div>
            </form>
          </section>

          {/* Right: 4 Supported Sources & How the ML Works */}
          <section className="lg:col-span-6 space-y-5">
            <div className="surface-dark-panel rounded-2xl p-6 space-y-4">
              <div className="text-xs font-semibold text-[#9CA764]">
                Step 2 · 4 Supported Feedback Sources
              </div>
              <p className="text-xs text-[#DCE2C4] leading-relaxed">
                Bring in feedback from any of these four everyday channels—by typing, pasting, or uploading a CSV file:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#20251C] border border-[#DCE2C4]/15 flex items-start gap-2.5">
                  <Star className="w-4 h-4 text-[#F1E8C7] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-[#FAF7EC]">Online Reviews</div>
                    <div className="text-[#DCE2C4] mt-0.5">Public store &amp; Google reviews</div>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#20251C] border border-[#DCE2C4]/15 flex items-start gap-2.5">
                  <MessageSquare className="w-4 h-4 text-[#9CA764] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-[#FAF7EC]">App Ratings</div>
                    <div className="text-[#DCE2C4] mt-0.5">Delivery, payment &amp; app comments</div>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#20251C] border border-[#DCE2C4]/15 flex items-start gap-2.5">
                  <Store className="w-4 h-4 text-[#DCE2C4] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-[#FAF7EC]">Staff Shift Notes</div>
                    <div className="text-[#DCE2C4] mt-0.5">Floor &amp; freezer notes from staff</div>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#20251C] border border-[#DCE2C4]/15 flex items-start gap-2.5">
                  <PhoneCall className="w-4 h-4 text-[#F1E8C7] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-[#FAF7EC]">Call Centre Transcripts</div>
                    <div className="text-[#DCE2C4] mt-0.5">Customer support call logs</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="surface-dark-panel rounded-2xl p-6 space-y-3.5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#F1E8C7]">
                <Radar className="w-4 h-4 text-[#9CA764]" />
                <span>Step 3 · How Our AI Turns Chatter Into Action</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#20251C] border border-[#DCE2C4]/10 p-2">
                  <StepAIBrainIllustration />
                </div>
                <div className="rounded-xl bg-[#20251C] border border-[#DCE2C4]/10 p-2">
                  <StepFloatingActionChartIllustration />
                </div>
              </div>
              <ul className="space-y-2.5 text-xs text-[#DCE2C4]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#9CA764] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#FAF7EC]">Understands local languages:</strong> Reads English, Hinglish, Tamil, and Marathi messages automatically.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#F1E8C7] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#FAF7EC]">Tags problem, urgency &amp; team:</strong> Identifies the exact problem, sets High/Critical urgency on safety or hygiene risks, and assigns the responsible team.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#D96B5C] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#FAF7EC]">Spots rising store problems early:</strong> Alerts you when one store sees a sudden jump before it spreads chain-wide.
                  </span>
                </li>
              </ul>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
