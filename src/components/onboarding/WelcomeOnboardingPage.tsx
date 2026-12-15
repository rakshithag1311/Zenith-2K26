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
import { supabase } from '../../lib/supabaseClient';
import { predictFeedbackLive } from '../../services/intelligenceService';
import { RegionId } from '../../types/intelligence';
import { StepAIBrainIllustration, StepFloatingActionChartIllustration } from '../landing/LandingIllustrations';

export interface BusinessOnboardingData {
  businessName: string;
  businessType: string;
  storeCount: string;
  primaryRegion: Exclude<RegionId, 'all'>;
}

interface WelcomeOnboardingPageProps {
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
    if (supabase) {
      const { error: updateErr } = await supabase.auth.updateUser({
        data: {
          business_name: data.businessName,
          business_type: data.businessType,
          store_count: data.storeCount,
          primary_region: data.primaryRegion,
          onboarding_completed: true,
        },
      });
      if (updateErr) {
        throw new Error(updateErr.message);
      }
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
    <div className="min-h-screen hero-saas-bg text-[#E6ECF8] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Welcome Masthead */}
        <header className="surface-panel rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border border-[#42D9E8]/20">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#42D9E8] to-[#2563EB] flex items-center justify-center shadow-lg shadow-[#42D9E8]/20">
                <Activity className="w-5 h-5 text-[#071127] stroke-[2.5]" />
              </div>
              <div>
                <div className="font-display font-extrabold text-base text-white leading-none">PULSEIQ</div>
                <div className="text-[11px] text-[#42D9E8] mt-0.5">Voice-of-Store Engine</div>
              </div>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight pt-1">
              Welcome, {userName}!
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              PULSEIQ turns messy customer reviews, app comments, employee shift notes, and call centre transcripts into clear store priorities—so you catch problems like broken freezers, expired items, or long queues before they hurt your business.
            </p>
          </div>
          <div className="text-xs text-slate-400 bg-[#0B1020] border border-white/8 rounded-xl px-4 py-3 shrink-0">
            <div>Signed in as</div>
            <div className="font-mono text-white mt-0.5">{userEmail}</div>
            <div className="text-[#34D399] mt-1 inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Private Isolated Workspace</span>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Business Onboarding Form */}
          <section className="lg:col-span-6 surface-panel-elevated rounded-2xl p-6 sm:p-7 space-y-5">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#42D9E8]">
                <Building2 className="w-4 h-4" />
                <span>Step 1 · Tell Us About Your Business</span>
              </div>
              <h2 className="text-lg font-bold text-white mt-1">
                Personalize your store dashboard
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Saved securely to your account so your settings load automatically next time you log in.
              </p>
            </div>

            <form onSubmit={handleStartAnalyze} className="space-y-4">
              <div>
                <label htmlFor="onb-bname" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Business Name
                </label>
                <input
                  id="onb-bname"
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g., FreshMart Superstore"
                  className="w-full px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 bg-[#0B1020] border border-white/12 rounded-xl focus:outline-none focus:border-[#9275FF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="onb-btype" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Business Type
                  </label>
                  <select
                    id="onb-btype"
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs text-white bg-[#0B1020] border border-white/12 rounded-xl focus:outline-none focus:border-[#9275FF]"
                  >
                    <option value="Grocery & Supermarket">Grocery &amp; Supermarket</option>
                    <option value="General Merchandise">General Merchandise</option>
                    <option value="Pharmacy & Wellness">Pharmacy &amp; Wellness</option>
                    <option value="Cafe & Bakery">Cafe &amp; Bakery</option>
                    <option value="Multi-Store Retail">Multi-Store Retail</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="onb-stores" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Number of Stores
                  </label>
                  <select
                    id="onb-stores"
                    value={storeCount}
                    onChange={(e) => setStoreCount(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs text-white bg-[#0B1020] border border-white/12 rounded-xl focus:outline-none focus:border-[#9275FF]"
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
                <label htmlFor="onb-region" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Primary Region
                </label>
                <select
                  id="onb-region"
                  value={primaryRegion}
                  onChange={(e) => setPrimaryRegion(e.target.value as Exclude<RegionId, 'all'>)}
                  className="w-full px-3 py-2.5 text-xs text-white bg-[#0B1020] border border-white/12 rounded-xl focus:outline-none focus:border-[#9275FF]"
                >
                  <option value="south">South Region</option>
                  <option value="west">West Region</option>
                  <option value="north">North Region</option>
                  <option value="east">East Region</option>
                  <option value="central">Central Region</option>
                </select>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-[#FF6B7A]/10 border border-[#FF6B7A]/30 text-xs text-[#FF6B7A]">
                  {error}
                </div>
              )}

              <div className="pt-2 space-y-2.5">
                <button
                  type="submit"
                  disabled={saving || loadingSample}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#9275FF] hover:bg-[#8162F8] disabled:opacity-60 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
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
                  className="w-full py-2.5 px-4 rounded-xl bg-white/6 hover:bg-white/10 border border-white/12 disabled:opacity-60 text-slate-200 font-medium text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  {loadingSample ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Running AI on 4 sample feedback messages...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5 text-[#42D9E8]" />
                      <span>Load 4 Optional Sample Feedback Messages (Demo Exploration)</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>

          {/* Right: 4 Supported Sources & How the ML Works */}
          <section className="lg:col-span-6 space-y-5">
            <div className="surface-panel rounded-2xl p-6 space-y-4">
              <div className="text-xs font-semibold text-[#9275FF]">
                Step 2 · 4 Supported Feedback Sources
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Bring in feedback from any of these four everyday channels—by typing, pasting, or uploading a CSV file:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#0B1020] border border-white/8 flex items-start gap-2.5">
                  <Star className="w-4 h-4 text-[#9275FF] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">Online Reviews</div>
                    <div className="text-slate-400 mt-0.5">Public store &amp; Google reviews</div>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#0B1020] border border-white/8 flex items-start gap-2.5">
                  <MessageSquare className="w-4 h-4 text-[#42D9E8] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">App Ratings</div>
                    <div className="text-slate-400 mt-0.5">Delivery, payment &amp; app comments</div>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#0B1020] border border-white/8 flex items-start gap-2.5">
                  <Store className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">Staff Shift Notes</div>
                    <div className="text-slate-400 mt-0.5">Floor &amp; freezer notes from staff</div>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#0B1020] border border-white/8 flex items-start gap-2.5">
                  <PhoneCall className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">Call Centre Transcripts</div>
                    <div className="text-slate-400 mt-0.5">Customer support call logs</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="surface-panel rounded-2xl p-6 space-y-3.5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#42D9E8]">
                <Radar className="w-4 h-4" />
                <span>Step 3 · How Our AI Turns Chatter Into Action</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#070E22] border border-white/6 p-2">
                  <StepAIBrainIllustration />
                </div>
                <div className="rounded-xl bg-[#070E22] border border-white/6 p-2">
                  <StepFloatingActionChartIllustration />
                </div>
              </div>
              <ul className="space-y-2.5 text-xs text-slate-300">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#42D9E8] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">Understands local languages:</strong> Reads English, Hinglish, Tamil, and Marathi messages automatically.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#9275FF] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">Tags problem, urgency &amp; team:</strong> Identifies the exact problem, sets High/Critical urgency on safety or hygiene risks, and assigns the responsible team.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#FF6B7A] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">Spots rising store problems early:</strong> Alerts you when one store sees a sudden jump before it spreads chain-wide.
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
