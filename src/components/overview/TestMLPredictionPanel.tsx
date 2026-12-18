import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Database,
  Loader2,
  Send,
  ShieldAlert,
  Smile,
  Tag,
  Upload,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { LivePredictResponse, predictFeedbackLive } from '../../services/intelligenceService';
import { CanonicalStoreOption, DEFAULT_CANONICAL_STORES, fetchCanonicalStores } from '../../services/supabaseDataService';
import { EmailNotificationInfo, NavPageId, Severity } from '../../types/intelligence';
import { EmailNotificationBadge } from '../ui/EmailNotificationBadge';
import { SeverityText } from '../ui/SeverityText';
import { FeedbackAnalyzerBotIcon } from './OverviewIllustrations';

interface SampleFeedback {
  label: string;
  channel: string;
  text: string;
}

const SAMPLE_FEEDBACKS: SampleFeedback[] = [
  {
    label: 'Milk is out of stock.',
    channel: 'online_review',
    text: 'Milk is out of stock.',
  },
  {
    label: 'Customers are waiting too long.',
    channel: 'in_app',
    text: 'Customers are waiting too long.',
  },
  {
    label: 'The payment machine is not working.',
    channel: 'call_centre_ticket',
    text: 'The payment machine is not working.',
  },
  {
    label: 'Staff are reporting a freezer issue.',
    channel: 'staff_shift_note',
    text: 'Staff are reporting a freezer issue.',
  },
];

function formatSeverity(raw: string): Severity {
  const lower = raw.trim().toLowerCase();
  if (lower === 'critical') return 'Critical';
  if (lower === 'high') return 'High';
  if (lower === 'medium') return 'Medium';
  return 'Low';
}

function getSentimentSummary(res: LivePredictResponse): {
  label: string;
  toneClass: string;
} {
  const id = (res.issue_type_id ?? '').toUpperCase();
  const name = (res.issue_name ?? '').toLowerCase();
  const sev = (res.severity ?? 'low').toLowerCase();

  if (id === 'NI01' || name.includes('praise') || name.includes('compliment')) {
    return { label: 'Positive', toneClass: 'text-[#2E6F40] bg-[#2E6F40]/12 border-[#2E6F40]/25' };
  }
  if (res.actionable === 0 && sev === 'low') {
    return { label: 'Neutral', toneClass: 'text-[#5A604D] bg-[#DCE2C4]/60 border-[#DCE2C4]' };
  }
  if (sev === 'critical' || sev === 'high') {
    return { label: 'Negative (Urgent)', toneClass: 'text-[#B83B33] bg-[#B83B33]/12 border-[#B83B33]/25' };
  }
  return { label: 'Concerned', toneClass: 'text-[#B86A1B] bg-[#B86A1B]/12 border-[#B86A1B]/25' };
}

function getFriendlyCategory(res: LivePredictResponse): string {
  const id = (res.issue_type_id ?? '').toUpperCase();
  if (id === 'UNCERTAIN') return 'Needs Manual Review';
  if (id === 'NI01') return 'Customer Compliment';
  if (id.startsWith('NI')) return 'General Comment / Non-Issue';
  const num = Number.parseInt(id.replace('IT', ''), 10);
  if (Number.isFinite(num)) {
    if (num >= 1 && num <= 5) return 'Service & Staffing';
    if (num >= 6 && num <= 13) return 'Store Operations & Equipment';
    if (num >= 14 && num <= 18) return 'Stock, Freshness & Safety';
    if (num >= 19 && num <= 22) return 'Pricing & Product Range';
    if (num >= 23 && num <= 25) return 'Delivery & Orders';
    if (num >= 26 && num <= 30) return 'Payments, App & Billing';
  }
  return res.department ?? res.owner_function ?? 'Store Feedback';
}

function getRecommendedAction(res: LivePredictResponse): string {
  const dept = res.department ?? res.owner_function ?? 'Store Operations';
  const sev = (res.severity ?? 'low').toLowerCase();
  if (res.is_low_confidence || res.issue_type_id === 'UNCERTAIN') {
    return 'Review this message manually before creating a store task.';
  }
  if (res.actionable === 0 && sev !== 'high' && sev !== 'critical') {
    return 'No store fix required — logged for trend tracking.';
  }
  if (sev === 'critical' || sev === 'high') {
    return `Escalate immediately to ${dept} and assign a staff member in Take Action.`;
  }
  return `Assign to ${dept} to investigate and resolve during the next shift check.`;
}

const EMPLOYEE_SAMPLES: SampleFeedback[] = [
  {
    label: 'Stock shortage (Milk)',
    channel: 'staff_shift_note',
    text: 'Dairy shelf is empty, milk cartons ran out during morning rush.',
  },
  {
    label: 'Freezer problem',
    channel: 'staff_shift_note',
    text: 'The freezer is not working in our store and ice cream is melting.',
  },
  {
    label: 'Cleanliness issue',
    channel: 'staff_shift_note',
    text: 'Store floor near entrance is wet and washroom needs cleaning.',
  },
  {
    label: 'Staff shortage',
    channel: 'staff_shift_note',
    text: 'Only one cashier on billing counter, long queue at checkout.',
  },
  {
    label: 'Delivery delay',
    channel: 'staff_shift_note',
    text: 'Morning fresh produce delivery truck is delayed by 3 hours.',
  },
];

interface TestMLPredictionPanelProps {
  onNavigate?: (page: NavPageId) => void;
  mode?: 'default' | 'customer' | 'employee';
  userRole?: 'customer' | 'employee' | 'manager';
}

export function TestMLPredictionPanel({
  onNavigate,
  mode = 'default',
  userRole = 'manager',
}: TestMLPredictionPanelProps) {
  const isEmployeeMode = mode === 'employee';
  const isCustomerMode = mode === 'customer';
  const isCustomerUser = !isEmployeeMode && (userRole === 'customer' || isCustomerMode);
  const [stores, setStores] = useState<CanonicalStoreOption[]>(DEFAULT_CANONICAL_STORES);
  const [text, setText] = useState('');
  const [channel, setChannel] = useState(isEmployeeMode ? 'staff_shift_note' : isCustomerMode ? 'in_app' : 'online_review');
  const [storeId, setStoreId] = useState('');
  const [customStoreId, setCustomStoreId] = useState('');
  const [rating, setRating] = useState<number | undefined>(undefined);
  const [isImported, setIsImported] = useState(false);
  const [loading, setLoading] = useState(false);
  const [csvStatus, setCsvStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LivePredictResponse | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchCanonicalStores().then((list) => {
      if (mounted && list.length > 0) setStores(list);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const effectiveStoreId = storeId === '__custom__' ? customStoreId.trim().toUpperCase() : storeId;

  const runPrediction = async (feedbackText: string, feedbackChannel: string, selectedStore: string) => {
    const trimmed = feedbackText.trim();
    if (!trimmed) {
      setError('Please enter feedback before submitting.');
      setResult(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const prediction = await predictFeedbackLive({
        text: trimmed,
        channel: feedbackChannel,
        source_type: feedbackChannel === 'call_centre_ticket' ? 'call_centre' : feedbackChannel,
        submitter_role: isEmployeeMode ? 'employee' : isImported ? 'imported' : undefined,
        is_imported: isImported,
        store_id: selectedStore || undefined,
        rating,
      });
      setResult(prediction);
      if (prediction.savedToSupabase) {
        window.dispatchEvent(new CustomEvent('pulseiq:supabase-updated'));
      }
    } catch (err) {
      setResult(null);
      setError(
        err instanceof Error
          ? `Could not reach the AI service (${err.message}). Make sure the backend server is running.`
          : 'Failed to analyse feedback. Please check that the backend server is running.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runPrediction(text, channel, effectiveStoreId);
  };

  const handleSampleClick = (sample: SampleFeedback) => {
    setText(sample.text);
    setChannel(sample.channel);
    setError(null);
    setCsvStatus(null);
  };

  const handleCsvUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setCsvStatus(null);
    setLoading(true);
    try {
      const content = await file.text();
      const lines = content
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) {
        setError('The selected file is empty.');
        return;
      }

      const firstLower = lines[0].toLowerCase();
      const dataLines =
        firstLower.includes('text') || firstLower.includes('feedback') ? lines.slice(1) : lines;
      const batch = dataLines.slice(0, 15);
      if (batch.length === 0) {
        setError('No feedback rows found in the uploaded file.');
        return;
      }

      let savedCount = 0;
      let lastPred: LivePredictResponse | null = null;
      for (const row of batch) {
        const cleanRow = row.replace(/^"|"$/g, '').trim();
        if (!cleanRow) continue;
        lastPred = await predictFeedbackLive({
          text: cleanRow,
          channel,
          source_type: channel === 'call_centre_ticket' ? 'call_centre' : channel,
          submitter_role: isEmployeeMode ? 'employee' : 'imported',
          is_imported: !isEmployeeMode,
          store_id: effectiveStoreId || undefined,
        });
        if (lastPred.savedToSupabase) savedCount += 1;
      }
      if (lastPred) setResult(lastPred);
      window.dispatchEvent(new CustomEvent('pulseiq:supabase-updated'));
      setCsvStatus(`Analysed ${batch.length} row(s) from ${file.name} (${savedCount} saved to your account).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process uploaded file.');
    } finally {
      setLoading(false);
    }
  };

  const sentiment = result && !result.customer_safe && !isCustomerUser ? getSentimentSummary(result) : null;
  const activeSamples = isEmployeeMode ? EMPLOYEE_SAMPLES : SAMPLE_FEEDBACKS;

  return (
    <section
      id="ai-feedback-analysis"
      aria-label={isEmployeeMode ? 'Report Store Operational Issue' : 'Try AI Feedback Analysis'}
      className="surface-panel-elevated rounded-2xl p-5 sm:p-6 space-y-5"
    >
      {/* Header with friendly AI bot illustration */}
      <div className="flex items-start sm:items-center gap-3.5">
        <FeedbackAnalyzerBotIcon />
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#303329] tracking-tight">
            {isEmployeeMode
              ? 'Submit Store Shift Note or Operational Issue'
              : isCustomerUser
              ? 'Share Your Store Feedback'
              : 'Try AI Feedback Analysis'}
          </h2>
          <p className="text-xs sm:text-sm text-[#5A604D] mt-0.5">
            {isEmployeeMode
              ? 'Report stock shortages, equipment problems, cleanliness, or delivery delays.'
              : isCustomerUser
              ? 'Tell us about your shopping experience so our store team can help.'
              : 'Enter a customer review, transcript, or staff report and let AI identify and route the problem.'}
          </p>
        </div>
      </div>

      {/* Clickable Example Feedback Chips */}
      {!isCustomerUser && (
        <div className="space-y-2">
          <span className="text-xs font-medium text-[#5A604D] block">
            Click an example to test how it works:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {activeSamples.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => handleSampleClick(sample)}
                className="px-3 py-1.5 text-xs font-medium rounded-full bg-[#F1E8C7] hover:bg-[#DCE2C4] text-[#303329] border border-[#DCE2C4] transition-colors cursor-pointer"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="feedback-input-area" className="block text-xs font-semibold text-[#303329] mb-1.5">
            Customer or Staff Feedback
          </label>
          <textarea
            id="feedback-input-area"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write what a customer or staff member reported (e.g., Milk is out of stock at checkout)..."
            className="w-full px-4 py-3 text-sm text-[#303329] placeholder:text-[#5A604D]/65 bg-[#F1E8C7]/55 border border-[#DCE2C4] rounded-xl focus:outline-none focus:border-[#343D25] resize-y"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3 text-xs">
            <div>
              <label htmlFor="ml-store-select" className="block text-[11px] font-medium text-[#5A604D] mb-1">
                Store (Optional)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  id="ml-store-select"
                  value={storeId}
                  onChange={(e) => setStoreId(e.target.value)}
                  className="px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/70 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
                >
                  <option value="">Auto-detect from message</option>
                  {stores.map((opt) => (
                    <option key={opt.store_id} value={opt.store_id}>
                      {opt.store_id} · {opt.store_name}
                    </option>
                  ))}
                  <option value="__custom__">Other / Enter Store ID...</option>
                </select>
                {storeId === '__custom__' && (
                  <input
                    type="text"
                    aria-label="Custom Store ID"
                    value={customStoreId}
                    onChange={(e) => setCustomStoreId(e.target.value)}
                    placeholder="e.g. HYD-024"
                    className="w-32 px-3 py-2 text-xs font-mono text-[#303329] bg-[#F1E8C7]/70 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
                  />
                )}
              </div>
            </div>

            {isCustomerUser && (
              <div>
                <label htmlFor="ml-rating-select" className="block text-[11px] font-medium text-[#5A604D] mb-1">
                  Rating (Optional)
                </label>
                <select
                  id="ml-rating-select"
                  value={rating ?? ''}
                  onChange={(e) => setRating(e.target.value ? Number(e.target.value) : undefined)}
                  className="px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/70 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
                >
                  <option value="">No rating</option>
                  <option value="5">5 ★ · Excellent</option>
                  <option value="4">4 ★ · Good</option>
                  <option value="3">3 ★ · Okay</option>
                  <option value="2">2 ★ · Poor</option>
                  <option value="1">1 ★ · Very Poor</option>
                </select>
              </div>
            )}

            {!isCustomerUser && (
              <>
                <div>
                  <label htmlFor="ml-channel-select" className="block text-[11px] font-medium text-[#5A604D] mb-1">
                    Feedback Source
                  </label>
                  <select
                    id="ml-channel-select"
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                    className="px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/70 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
                  >
                    <option value="online_review">Online Review</option>
                    <option value="in_app">App Rating</option>
                    <option value="staff_shift_note">Staff Shift Note</option>
                    <option value="call_centre_ticket">Call Centre Transcript</option>
                  </select>
                </div>

                {!isEmployeeMode && (
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs text-[#303329] bg-[#F1E8C7]/70 border border-[#DCE2C4] rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isImported}
                      onChange={(e) => setIsImported(e.target.checked)}
                      className="rounded border-[#DCE2C4]"
                    />
                    <span>Imported external source</span>
                  </label>
                )}

                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.txt"
                    onChange={(e) => void handleCsvUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#303329] bg-[#F1E8C7] hover:bg-[#DCE2C4] border border-[#DCE2C4] rounded-lg transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#343D25]" aria-hidden="true" />
                    <span>Import CSV / TXT</span>
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] disabled:opacity-60 disabled:cursor-not-allowed rounded-xl transition-colors shadow-xs cursor-pointer shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Analysing Feedback...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Analyse Feedback</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#B83B33]/10 border border-[#B83B33]/30 text-xs text-[#B83B33]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {csvStatus && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#2E6F40]/10 border border-[#2E6F40]/30 text-xs text-[#2E6F40]"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{csvStatus}</span>
        </div>
      )}

      {/* Customer-Safe Confirmation (No Internal AI Details Exposed) */}
      {result && (result.customer_safe || isCustomerUser) && (
        <div
          role="status"
          className="pt-4 border-t border-[#DCE2C4] flex items-start gap-3 p-4 rounded-xl bg-[#2E6F40]/10 border border-[#2E6F40]/25 text-sm text-[#2E6F40]"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <div className="font-semibold">Feedback Submitted</div>
            <p className="text-xs text-[#303329] mt-0.5">
              {result.confirmation_message ??
                'Thank you for your feedback! Our store team has received your message and will review it shortly.'}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#5A604D]">
              <span className="px-2 py-0.5 rounded-full bg-[#FAF7EC] border border-[#DCE2C4] font-medium text-[#303329]">
                Submitted as: {result.submitter_role ?? 'customer'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#FAF7EC] border border-[#DCE2C4] font-medium text-[#303329]">
                Source: {result.source_type ?? 'in_app'}
              </span>
              {result.resolved_store_id && (
                <span className="px-2 py-0.5 rounded-full bg-[#FAF7EC] border border-[#DCE2C4] font-mono text-[#343D25]">
                  Store: {result.resolved_store_id}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Clean Beginner-Friendly Analysis Result (Authorized Employees & Managers) */}
      {result && !result.customer_safe && !isCustomerUser && sentiment && (
        <div className="pt-4 border-t border-[#DCE2C4] space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="px-2.5 py-0.5 rounded-full bg-[#DCE2C4]/75 text-[#303329] font-semibold">
              Submitted as: {result.submitter_role ?? (isEmployeeMode ? 'employee' : 'customer')}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#F1E8C7] border border-[#DCE2C4] text-[#343D25] font-semibold">
              Source: {result.source_type ?? channel}
            </span>
            {result.resolved_store_id && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#FAF7EC] border border-[#DCE2C4] font-mono text-[#343D25]">
                Store: {result.resolved_store_id}
              </span>
            )}
          </div>
          {result.outcome_status === 'irrelevant' ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-4 rounded-xl bg-[#B83B33]/10 border border-[#B83B33]/30 text-xs text-[#B83B33]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {result.outcome_message ??
                  "This feedback doesn't appear to describe a retail-related issue. Please submit feedback related to store operations, products, services or customer experience."}
              </span>
            </div>
          ) : result.outcome_status === 'new_retail_review' ||
            result.outcome_status === 'uncertain' ||
            result.is_low_confidence ? (
            <div
              role="status"
              className="flex items-start gap-2.5 p-4 rounded-xl bg-[#F1E8C7]/75 border border-[#DCE2C4] text-xs text-[#303329]"
            >
              <AlertCircle className="w-4 h-4 text-[#343D25] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <div className="font-semibold text-[#343D25]">Needs Review</div>
                <p>
                  {result.outcome_message ??
                    'This appears to be a retail-related issue, but we could not confidently match it to an existing category. It has been flagged for further review.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* 1. Predicted Issue Category */}
            <div className="bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-xl p-3.5 space-y-1">
              <div className="text-[11px] font-medium text-[#5A604D] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#343D25]" />
                <span>Predicted Issue Category</span>
              </div>
              <div className="text-sm font-bold text-[#303329]">
                {result.issue_type_id ? `${result.issue_type_id}: ${result.issue_name}` : result.issue_name}
              </div>
            </div>

            {/* 2. Severity */}
            <div className="bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-xl p-3.5 space-y-1.5">
              <div className="text-[11px] font-medium text-[#5A604D] flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-[#343D25]" />
                <span>Severity</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <SeverityText severity={formatSeverity(result.severity ?? 'low')} />
                {typeof result.confidence === 'number' && (
                  <span className="text-[11px] font-mono text-[#5A604D]">
                    {Math.round(result.confidence * 100)}% match
                  </span>
                )}
              </div>
            </div>

            {/* 3. Priority */}
            <div className="bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-xl p-3.5 space-y-1">
              <div className="text-[11px] font-medium text-[#5A604D] flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-[#343D25]" />
                <span>Priority</span>
              </div>
              <div className="text-sm font-semibold text-[#303329]">
                {result.escalation_rule || 'Standard Queue'}
              </div>
            </div>

            {/* 4. Responsible Department */}
            <div className="bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-xl p-3.5 space-y-1">
              <div className="text-[11px] font-medium text-[#5A604D] flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#343D25]" />
                <span>Responsible Department</span>
              </div>
              <div className="text-sm font-bold text-[#343D25]">
                {result.department ?? result.owner_function}
              </div>
            </div>

            {/* 5. Actionability */}
            <div className="bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-xl p-3.5 space-y-1.5">
              <div className="text-[11px] font-medium text-[#5A604D] flex items-center gap-1.5">
                <Smile className="w-3.5 h-3.5 text-[#343D25]" />
                <span>Actionability</span>
              </div>
              <div>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                    result.actionable === 1
                      ? 'text-[#2E6F40] bg-[#2E6F40]/12 border-[#2E6F40]/25'
                      : 'text-[#5A604D] bg-[#DCE2C4]/60 border-[#DCE2C4]'
                  }`}
                >
                  {result.actionable === 1 ? 'Actionable · Routed' : 'Not Actionable'}
                </span>
              </div>
            </div>

            {/* 6. Recommended Action */}
            <div className="bg-[#DCE2C4]/45 border border-[#9CA764]/45 rounded-xl p-3.5 space-y-1">
              <div className="text-[11px] font-semibold text-[#343D25] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#2E6F40]" />
                <span>Recommended Action</span>
              </div>
              <p className="text-xs text-[#303329] leading-relaxed">
                {getRecommendedAction(result)}
              </p>
            </div>
          </div>
          )}

          {result.outcome_status !== 'irrelevant' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-3.5 py-2.5 rounded-xl bg-[#F1E8C7]/55 border border-[#DCE2C4]">
                <span className="inline-flex items-center gap-1.5 text-[#303329]">
                  <Database className="w-3.5 h-3.5 text-[#343D25]" aria-hidden="true" />
                  {result.savedToSupabase ? (
                    <span className="text-[#2E6F40] font-medium">
                      Saved to your workspace{result.supabaseIds?.action_id ? ' and added to Take Action' : ''}.
                    </span>
                  ) : result.storageError ? (
                    <span className="text-[#8D4F12]">
                      Analysis succeeded, but saving to Supabase was blocked: {result.storageError}
                    </span>
                  ) : (
                    <span className="text-[#5A604D]">Analysis completed.</span>
                  )}
                </span>
                {onNavigate && result.actionable === 1 && (
                  <button
                    type="button"
                    onClick={() => onNavigate('actions')}
                    className="inline-flex items-center gap-1 font-semibold text-[#343D25] hover:text-[#20251C] transition-colors cursor-pointer"
                  >
                    <span>Open Take Action</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {(result.emailNotification ||
                (result.outcome_status === 'recognised' &&
                  ['high', 'critical'].includes((result.severity ?? '').toLowerCase()))) && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#303329]">
                    Department Email Alert
                  </span>
                  {result.emailNotification ? (
                    <EmailNotificationBadge
                      notification={result.emailNotification}
                      showDepartment
                      onOpenSettings={
                        userRole === 'manager' && onNavigate ? () => onNavigate('settings') : undefined
                      }
                      onUpdated={(updated: EmailNotificationInfo) =>
                        setResult((prev) => (prev ? { ...prev, emailNotification: updated } : prev))
                      }
                    />
                  ) : (
                    <span className="text-xs text-[#B83B33]">
                      Not dispatched ({result.storageError ?? 'Save to Supabase required before sending'})
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
