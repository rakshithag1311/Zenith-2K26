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
            <Sparkles className="w-4 h-4 text-[#42D9E8]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-white tracking-tight">
              Test ML Prediction
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Enter any customer review or staff note (English, Hinglish, Tamil, or Marathi) to run live inference on your FastAPI Scikit-learn models.
          </p>
        </div>
        <span className="text-[11px] font-mono text-[#42D9E8] bg-[#42D9E8]/10 border border-[#42D9E8]/25 px-2.5 py-1 rounded-md self-start sm:self-auto whitespace-nowrap">
          POST /api/v1/predict
        </span>
      </div>

      {/* Quick Sample Feedback Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-slate-400 mr-1">Try a sample:</span>
        {SAMPLE_FEEDBACKS.map((sample) => (
          <button
            key={sample.label}
            type="button"
            onClick={() => handleSampleClick(sample)}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-slate-200 border border-white/10 transition-colors"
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
          className="w-full px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 bg-[#0B1020] border border-white/10 rounded-lg focus:outline-none focus:border-[#9275FF] resize-y"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <label htmlFor="ml-channel-select" className="text-slate-400">
              Source:
            </label>
            <select
              id="ml-channel-select"
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="px-2.5 py-1.5 text-xs text-slate-200 bg-[#0B1020] border border-white/10 rounded-lg focus:outline-none focus:border-[#9275FF]"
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 rounded-lg transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-[#42D9E8]" aria-hidden="true" />
              <span>Upload CSV / TXT</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#9275FF] hover:bg-[#8162F8] disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors"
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
          className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FF6B7A]/10 border border-[#FF6B7A]/30 text-xs text-[#FF6B7A]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {csvStatus && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#34D399]/10 border border-[#34D399]/30 text-xs text-[#34D399]"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{csvStatus}</span>
        </div>
      )}

      {/* Live ML Prediction Result */}
      {result && (
        <div className="pt-3 border-t border-white/8 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#0B1020] border border-white/8 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-400">Issue Type</div>
              <div className="text-sm font-semibold text-white mt-1">
                <span className="font-mono text-[#42D9E8] mr-1.5">{result.issue_type_id}</span>
                {result.issue_name}
              </div>
            </div>

            <div className="bg-[#0B1020] border border-white/8 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-400">Severity</div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <SeverityText severity={formatSeverity(result.severity)} />
                <span className="text-[11px] text-slate-400">{result.escalation_rule}</span>
              </div>
            </div>

            <div className="bg-[#0B1020] border border-white/8 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-400">Actionable Status</div>
              <div className="mt-1.5">
                {result.actionable === 1 ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#34D399]">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Yes (Actionable)</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                    <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>No (Not Actionable)</span>
                  </span>
                )}
              </div>
            </div>

            <div className="bg-[#0B1020] border border-white/8 rounded-lg p-3.5">
              <div className="text-[11px] text-slate-400">Department</div>
              <div className="text-sm font-semibold text-[#B59EFF] mt-1">
                {result.department ?? result.owner_function}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-lg bg-[#0B1020] border border-white/8">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <Database className="w-3.5 h-3.5 text-[#42D9E8]" aria-hidden="true" />
              {result.savedToSupabase ? (
                <span className="text-[#34D399]">
                  Saved to Supabase (<span className="font-mono">feedback_records</span>,{' '}
                  <span className="font-mono">ml_predictions</span>
                  {result.supabaseIds?.action_id ? ', action_items' : ''})
                </span>
              ) : result.storageError ? (
                <span className="text-[#F5A623]">
                  ML prediction succeeded, but Supabase save was blocked: {result.storageError}
                </span>
              ) : (
                <span className="text-slate-400">
                  Confidence: {Math.round((result.confidence ?? 0.9) * 100)}%
                </span>
              )}
            </span>
            {typeof result.confidence === 'number' && (
              <span className="font-mono text-[11px] text-[#42D9E8]">
                Confidence: {Math.round(result.confidence * 100)}%
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
