import { Activity, ArrowLeft, CheckCircle2, Loader2, Send, Star } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { predictFeedbackLive } from '../../services/intelligenceService';
import { CanonicalStoreOption, DEFAULT_CANONICAL_STORES, fetchCanonicalStores } from '../../services/supabaseDataService';

interface CustomerPublicFeedbackPageProps {
  onBackToPortal: () => void;
}

export function CustomerPublicFeedbackPage({ onBackToPortal }: CustomerPublicFeedbackPageProps) {
  const [stores, setStores] = useState<CanonicalStoreOption[]>(DEFAULT_CANONICAL_STORES);
  const [selectedStore, setSelectedStore] = useState('HYD-024');
  const [customStore, setCustomStore] = useState('');
  const [rating, setRating] = useState<number>(0);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState<{ storeId: string; rating: number; note?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchCanonicalStores().then((list) => {
      if (mounted && list.length > 0) setStores(list);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const resolvedStoreId =
    selectedStore === '__custom__'
      ? customStore.trim().toUpperCase()
      : selectedStore === '__unassigned__'
        ? ''
        : selectedStore;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!text.trim()) {
      setError('Please enter your feedback before submitting.');
      return;
    }
    if (selectedStore === '__custom__' && !resolvedStoreId) {
      setError('Please enter your store code or name.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await predictFeedbackLive({
        text: text.trim(),
        channel: 'in_app',
        source_type: 'in_app',
        submitter_role: 'customer',
        store_id: resolvedStoreId || undefined,
        rating: rating > 0 ? rating : undefined,
      });
      if (res.outcome_status === 'irrelevant') {
        setError(res.outcome_message || 'Please describe a store, product, or service issue.');
        return;
      }
      if (!res.savedToSupabase && !res.queuedForStoreSync) {
        setError(
          res.storageError ||
            'Your feedback was analyzed, but could not be saved right now. Please try again.'
        );
        return;
      }
      setSubmittedInfo({
        storeId: res.resolved_store_id || resolvedStoreId || 'Unassigned (Online)',
        rating,
        note: res.outcome_status === 'new_retail_review' ? (res.outcome_message ?? undefined) : undefined,
      });
      window.dispatchEvent(new CustomEvent('pulseiq:supabase-updated'));
      setText('');
      setRating(0);
    } catch (err) {
      setError(
        err instanceof Error
          ? 'Could not send feedback right now. Please try again shortly.'
          : 'Unable to submit feedback.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F1E8C7] text-[#303329] flex flex-col justify-between p-6 sm:p-10">
      <header className="max-w-3xl w-full mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToPortal}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#343D25] hover:text-[#20251C] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Portal</span>
        </button>

        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#343D25] flex items-center justify-center">
            <Activity className="w-4 h-4 text-[#F1E8C7]" />
          </div>
          <span className="font-display font-extrabold text-sm text-[#20251C]">PULSEIQ</span>
        </div>
      </header>

      <main className="max-w-xl w-full mx-auto my-auto py-8">
        <div className="bg-[#FAF7EC] border border-[#DCE2C4] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
          <div>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#DCE2C4] text-[#343D25]">
              Customer Feedback
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-[#20251C] mt-2">
              Share Your Shopping Experience
            </h1>
            <p className="text-xs sm:text-sm text-[#5A604D] mt-1">
              Tell us what went well or what needs fixing at your store. Your feedback helps our team improve.
            </p>
          </div>

          {submittedInfo ? (
            <div className="p-5 rounded-xl bg-[#2E6F40]/10 border border-[#2E6F40]/25 space-y-3">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#2E6F40] shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-bold text-[#2E6F40]">Thank You for Your Feedback!</h2>
                  <p className="text-xs text-[#303329] mt-1">
                    {submittedInfo.note || 'Our store team has received your message and will review it shortly.'}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-[#5A604D]">
                    <span className="px-2 py-0.5 rounded-full bg-[#FAF7EC] border border-[#DCE2C4]">
                      Submitted as: Customer
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#FAF7EC] border border-[#DCE2C4]">
                      Store: {submittedInfo.storeId}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSubmittedInfo(null)}
                className="px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg transition-colors cursor-pointer"
              >
                Submit Another Feedback
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="cust-store" className="block text-xs font-semibold text-[#303329] mb-1.5">
                  Select Store
                </label>
                <select
                  id="cust-store"
                  value={selectedStore}
                  onChange={(e) => setSelectedStore(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs sm:text-sm text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-xl focus:outline-none focus:border-[#343D25]"
                >
                  {stores.map((opt) => (
                    <option key={opt.store_id} value={opt.store_id}>
                      {opt.store_id} · {opt.store_name}
                    </option>
                  ))}
                  <option value="__unassigned__">Online / Store Not Specified</option>
                  <option value="__custom__">Other / Enter Store ID...</option>
                </select>
                {selectedStore === '__custom__' && (
                  <input
                    type="text"
                    value={customStore}
                    onChange={(e) => setCustomStore(e.target.value)}
                    placeholder="Enter store ID (e.g. ST-NEW-01)"
                    className="mt-2 w-full px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-xl focus:outline-none focus:border-[#343D25]"
                  />
                )}
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#303329] mb-1.5">
                  Rating (Optional)
                </span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(rating === star ? 0 : star)}
                      aria-label={`Rate ${star} out of 5`}
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        star <= rating
                          ? 'bg-[#9CA764]/25 border-[#9CA764] text-[#343D25]'
                          : 'bg-[#F1E8C7]/45 border-[#DCE2C4] text-[#5A604D]'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${star <= rating ? 'fill-[#9CA764] text-[#343D25]' : ''}`} />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="cust-feedback" className="block text-xs font-semibold text-[#303329] mb-1.5">
                  Your Feedback
                </label>
                <textarea
                  id="cust-feedback"
                  rows={4}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Write your review, issue, or suggestion here..."
                  className="w-full px-3.5 py-2.5 text-sm text-[#303329] placeholder:text-[#5A604D]/65 bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-xl focus:outline-none focus:border-[#343D25]"
                />
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-[#B83B33]/10 border border-[#B83B33]/30 text-xs text-[#B83B33]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending Feedback...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Submit Feedback</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </main>

      <footer className="max-w-3xl w-full mx-auto text-center text-xs text-[#5A604D]">
        Your feedback is reviewed by our store operations team.
      </footer>
    </div>
  );
}
