import { AlertCircle, CheckCircle2, Database, Loader2, Send, Sparkles, Upload, XCircle } from 'lucide-react';
import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import { LivePredictResponse, predictFeedbackLive } from '../../services/intelligenceService';
import { Severity } from '../../types/intelligence';
import { SeverityText } from '../ui/SeverityText';

interface SampleFeedback {
  label: string;
  channel: string;
  text: string;
}

const SAMPLE_FEEDBACKS: SampleFeedback[] = [
  {
    label: 'Expired Milk (English)',
    channel: 'online_review',
    text: 'Milk packet expired 3 days ago on shelf at Indiranagar store',
  },
  {
    label: 'Long Queue (Hinglish)',
    channel: 'in_app',
    text: 'Kothrud store me billing counter pe 30 minute line lagi hai',
  },
  {
    label: 'Freezer Failure (Staff Note)',
    channel: 'staff_shift_note',
    text: 'SM note: chiller bay 2 not cooling, ice cream melting',
  },
  {
    label: 'UPI Payment Failed (Call Centre)',
    channel: 'call_centre_ticket',
    text: 'Money debited twice via UPI but order failed',
  },
  {
    label: 'Customer Praise (Tamil)',
    channel: 'online_review',
    text: 'Vegetables fresh ah irukku, staff romba helpful, thank you!',
  },
];

function formatSeverity(raw: string): Severity {
  const lower = raw.trim().toLowerCase();
  if (lower === 'critical') return 'Critical';
  if (lower === 'high') return 'High';
  if (lower === 'medium') return 'Medium';
  return 'Low';
}

export function TestMLPredictionPanel() {
  const [text, setText] = useState('');
  const [channel, setChannel] = useState('online_review');
  const [loading, setLoading] = useState(false);
  const [csvStatus, setCsvStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LivePredictResponse | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const runPrediction = async (feedbackText: string, feedbackChannel: string) => {
    const trimmed = feedbackText.trim();
    if (!trimmed) {
      setError('Please enter customer or staff feedback text before analyzing.');
      setResult(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const prediction = await predictFeedbackLive({
        text: trimmed,
        channel: feedbackChannel,
      });
      setResult(prediction);
      if (prediction.savedToSupabase) {
        window.dispatchEvent(new CustomEvent('pulseiq:supabase-updated'));
      }
    } catch (err) {
      setResult(null);
      setError(
        err instanceof Error
          ? `Could not reach the FastAPI ML backend (${err.message}). Make sure uvicorn ml.api:app is running on port 8000.`
          : 'Failed to analyze feedback. Please check that the FastAPI backend is running.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runPrediction(text, channel);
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
        lastPred = await predictFeedbackLive({ text: cleanRow, channel });
        if (lastPred.savedToSupabase) savedCount += 1;
      }
      if (lastPred) setResult(lastPred);
      window.dispatchEvent(new CustomEvent('pulseiq:supabase-updated'));
      setCsvStatus(`Analyzed ${batch.length} row(s) from ${file.name} (${savedCount} saved to your Supabase account).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process uploaded file.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="Test ML Prediction"
      className="surface-panel-elevated rounded-xl p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#343D25]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#303329] tracking-tight">
              Test ML Prediction
            </h2>
          </div>
          <p className="text-xs text-[#5A604D] mt-0.5">
            Enter any customer review or staff note (English, Hinglish, Tamil, or Marathi) to run live inference on your FastAPI Scikit-learn models.
          </p>
        </div>
        <span className="text-[11px] font-mono text-[#343D25] bg-[#DCE2C4]/70 border border-[#9CA764]/45 px-2.5 py-1 rounded-md self-start sm:self-auto whitespace-nowrap">
          POST /api/v1/predict
        </span>
      </div>

      {/* Quick Sample Feedback Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-[#5A604D] mr-1">Try a sample:</span>
        {SAMPLE_FEEDBACKS.map((sample) => (
          <button
            key={sample.label}
            type="button"
            onClick={() => handleSampleClick(sample)}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#F1E8C7] hover:bg-[#DCE2C4] text-[#303329] border border-[#DCE2C4] transition-colors"
          >
            {sample.label}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type or click a sample feedback above (e.g., Kankarbagh store ke freezer mein ice melt ho raha hai)..."
          aria-label="Customer feedback text"
          className="w-full px-3.5 py-2.5 text-sm text-[#303329] placeholder:text-[#5A604D]/65 bg-[#F1E8C7]/55 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25] resize-y"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <label htmlFor="ml-channel-select" className="text-[#5A604D]">
              Source:
            </label>
            <select
              id="ml-channel-select"
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="px-2.5 py-1.5 text-xs text-[#303329] bg-[#F1E8C7]/70 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25]"
            >
              <option value="online_review">Online Review</option>
              <option value="in_app">App Rating</option>
              <option value="staff_shift_note">Staff Shift Note</option>
              <option value="call_centre_ticket">Call Centre Ticket</option>
            </select>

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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#303329] bg-[#F1E8C7] hover:bg-[#DCE2C4] border border-[#DCE2C4] rounded-lg transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-[#343D25]" aria-hidden="true" />
              <span>Upload CSV / TXT</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors shadow-xs"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Analyzing Feedback...</span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Analyze Feedback</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#B83B33]/10 border border-[#B83B33]/30 text-xs text-[#B83B33]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {csvStatus && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#2E6F40]/10 border border-[#2E6F40]/30 text-xs text-[#2E6F40]"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{csvStatus}</span>
        </div>
      )}

      {/* Live ML Prediction Result */}
      {result && (
        <div className="pt-3 border-t border-[#DCE2C4] space-y-3">
          {result.is_low_confidence && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3 rounded-lg bg-[#B86A1B]/12 border border-[#B86A1B]/35 text-xs text-[#8D4F12]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Low model confidence ({Math.round((result.confidence ?? 0) * 100)}%) — input is out-of-domain or ambiguous and has been flagged for manual review
                {result.suggested_issue_type_id && result.suggested_issue_name
                  ? ` (closest match: ${result.suggested_issue_type_id} ${result.suggested_issue_name}).`
                  : '.'}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg p-3.5">
              <div className="text-[11px] text-[#5A604D]">Issue Type</div>
              <div className="text-sm font-semibold text-[#303329] mt-1">
                <span className="font-mono text-[#343D25] mr-1.5">{result.issue_type_id}</span>
                {result.issue_name}
              </div>
            </div>

            <div className="bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg p-3.5">
              <div className="text-[11px] text-[#5A604D]">Severity</div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <SeverityText severity={formatSeverity(result.severity)} />
                <span className="text-[11px] text-[#5A604D]">{result.escalation_rule}</span>
              </div>
            </div>

            <div className="bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg p-3.5">
              <div className="text-[11px] text-[#5A604D]">Actionable Status</div>
              <div className="mt-1.5">
                {result.actionable === 1 ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E6F40]">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Yes (Actionable)</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A604D]">
                    <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>No (Not Actionable)</span>
                  </span>
                )}
              </div>
            </div>

            <div className="bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg p-3.5">
              <div className="text-[11px] text-[#5A604D]">Department</div>
              <div className="text-sm font-semibold text-[#343D25] mt-1">
                {result.department ?? result.owner_function}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-lg bg-[#F1E8C7]/55 border border-[#DCE2C4]">
            <span className="inline-flex items-center gap-1.5 text-[#303329]">
              <Database className="w-3.5 h-3.5 text-[#343D25]" aria-hidden="true" />
              {result.savedToSupabase ? (
                <span className="text-[#2E6F40] font-medium">
                  Saved to Supabase (<span className="font-mono">feedback_records</span>,{' '}
                  <span className="font-mono">ml_predictions</span>
                  {result.supabaseIds?.action_id ? ', action_items' : ''})
                </span>
              ) : result.storageError ? (
                <span className="text-[#8D4F12]">
                  ML prediction succeeded, but Supabase save was blocked: {result.storageError}
                </span>
              ) : (
                <span className="text-[#5A604D]">
                  Confidence: {Math.round((result.confidence ?? 0.9) * 100)}%
                </span>
              )}
            </span>
            {typeof result.confidence === 'number' && (
              <span className="font-mono text-[11px] font-semibold text-[#343D25]">
                Confidence: {Math.round(result.confidence * 100)}%
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
