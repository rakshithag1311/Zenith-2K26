import {
  Building2,
  CheckCircle2,
  Globe2,
  Layers,
  Lock,
  Save,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSharedReference } from '../services/intelligenceService';
import { loadWorkspaceSettings, saveWorkspaceSettings } from '../services/supabaseDataService';
import { Department } from '../types/intelligence';
import { SeverityText } from '../components/ui/SeverityText';

interface SettingsPageProps {
  onNotify: (msg: string) => void;
}

type SettingsTab =
  | 'stores'
  | 'taxonomy'
  | 'departments'
  | 'severity'
  | 'escalation'
  | 'languages';

const TABS: { id: SettingsTab; label: string; Icon: typeof Building2 }[] = [
  { id: 'stores', label: 'Store List', Icon: Building2 },
  { id: 'taxonomy', label: 'Problem Types', Icon: Layers },
  { id: 'departments', label: 'Who Handles What', Icon: Sliders },
  { id: 'severity', label: 'How Serious Is It?', Icon: ShieldAlert },
  { id: 'escalation', label: 'Urgent Issue Rules', Icon: Lock },
  { id: 'languages', label: 'Languages', Icon: Globe2 },
];

export function SettingsPage({ onNotify }: SettingsPageProps) {
  const { storeMapNodes, taxonomyCategories: issueCategories } = useSharedReference();
  const [activeTab, setActiveTab] = useState<SettingsTab>('escalation');
  const [storeQuery, setStoreQuery] = useState('');

  // Interactive configurable settings state
  const [minSurgePct, setMinSurgePct] = useState(200);
  const [minConfidence, setMinConfidence] = useState(78);
  const [dedupSimilarityThreshold, setDedupSimilarityThreshold] = useState(88);
  const [quarantineUnverified, setQuarantineUnverified] = useState(true);
  const [autoDigestEmails, setAutoDigestEmails] = useState(true);

  const [languages, setLanguages] = useState([
    { code: 'English', script: 'Latin', enabled: true, preserveOriginal: true, coverage: '100%' },
    { code: 'Hinglish', script: 'Romanized Hindi + English', enabled: true, preserveOriginal: true, coverage: '98.4%' },
    { code: 'Tamil (Transliterated)', script: 'Tanglish / Romanized Tamil', enabled: true, preserveOriginal: true, coverage: '96.1%' },
    { code: 'Marathi (Transliterated)', script: 'Romanized Marathi + Devanagari', enabled: true, preserveOriginal: true, coverage: '95.8%' },
    { code: 'Telugu (Transliterated)', script: 'Tenglish (Beta Pilot)', enabled: false, preserveOriginal: true, coverage: '89.0%' },
  ]);

  const [deptMapping, setDeptMapping] = useState<
    { functionName: Department; lead: string; slaHours: number; categoriesCount: number }[]
  >([
    { functionName: 'Store Operations', lead: 'Store Operations Lead', slaHours: 4, categoriesCount: 9 },
    { functionName: 'Supply Chain', lead: 'Supply Chain Lead', slaHours: 12, categoriesCount: 6 },
    { functionName: 'Merchandising', lead: 'Merchandising Lead', slaHours: 8, categoriesCount: 4 },
    { functionName: 'Digital', lead: 'Digital Lead', slaHours: 4, categoriesCount: 5 },
    { functionName: 'HR', lead: 'HR Lead', slaHours: 6, categoriesCount: 4 },
  ]);

  const filteredStores = storeMapNodes.filter(
    (s) =>
      s.storeId.toLowerCase().includes(storeQuery.toLowerCase()) ||
      s.name.toLowerCase().includes(storeQuery.toLowerCase()) ||
      s.city.toLowerCase().includes(storeQuery.toLowerCase())
  );

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadWorkspaceSettings().then((saved) => {
      if (!saved) return;
      if (typeof saved.min_surge_pct === 'number') setMinSurgePct(saved.min_surge_pct);
      if (typeof saved.min_confidence === 'number') setMinConfidence(saved.min_confidence);
      if (typeof saved.dedup_similarity_threshold === 'number') {
        setDedupSimilarityThreshold(saved.dedup_similarity_threshold);
      }
      setQuarantineUnverified(saved.quarantine_unverified);
      setAutoDigestEmails(saved.auto_digest_emails);
      if (Array.isArray(saved.languages) && saved.languages.length > 0) {
        setLanguages(saved.languages as typeof languages);
      }
      if (Array.isArray(saved.dept_mapping) && saved.dept_mapping.length > 0) {
        setDeptMapping(saved.dept_mapping as typeof deptMapping);
      }
    });
  }, []);

  const handleSave = async () => {
    setSaving(true);
    const res = await saveWorkspaceSettings({
      min_surge_pct: minSurgePct,
      min_confidence: minConfidence,
      dedup_similarity_threshold: dedupSimilarityThreshold,
      quarantine_unverified: quarantineUnverified,
      auto_digest_emails: autoDigestEmails,
      languages,
      dept_mapping: deptMapping,
    });
    setSaving(false);
    if (res.ok) {
      onNotify('Settings saved to Supabase.');
    } else {
      onNotify(res.error ?? 'Could not save settings to Supabase.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE2C4] pb-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#343D25] text-[#FAF7EC] font-semibold shadow-xs'
                    : 'bg-[#FAF7EC] border border-[#DCE2C4] text-[#5A604D] hover:text-[#303329] hover:bg-[#DCE2C4]/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] rounded-lg transition-colors whitespace-nowrap shadow-xs"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Save Changes</span>
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'stores' && (
        <section className="surface-panel rounded-xl overflow-hidden">
          <div className="p-5 border-b border-[#DCE2C4] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#303329]">Store List (60 Stores)</h2>
              <p className="text-xs text-[#5A604D] mt-0.5">
                All 60 stores with their region, city, and recent message counts.
              </p>
            </div>
            <input
              type="text"
              value={storeQuery}
              onChange={(e) => setStoreQuery(e.target.value)}
              placeholder="Filter store ID or city..."
              className="px-3 py-2 text-xs text-[#303329] placeholder:text-[#5A604D]/65 bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-lg focus:outline-none focus:border-[#343D25] w-60"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[700px]">
              <thead>
                <tr className="border-b border-[#DCE2C4] text-[11px] text-[#5A604D] bg-[#F1E8C7]/65">
                  <th className="py-3 px-5">Store ID</th>
                  <th className="py-3 px-4">Store Name</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4">Region</th>
                  <th className="py-3 px-4 text-right">7d Feedback</th>
                  <th className="py-3 px-4 text-right">Sentiment</th>
                  <th className="py-3 px-5">Current Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE2C4]/70">
                {filteredStores.map((s) => (
                  <tr key={s.storeId} className="hover:bg-[#F1E8C7]/45">
                    <td className="py-3 px-5 font-mono font-semibold text-[#343D25]">{s.storeId}</td>
                    <td className="py-3 px-4 text-[#303329] font-medium">{s.name}</td>
                    <td className="py-3 px-4 text-[#5A604D]">{s.city}</td>
                    <td className="py-3 px-4 text-[#5A604D] capitalize">{s.region}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#303329]">
                      {s.feedbackCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#343D25]">
                      {s.sentimentScore}/100
                    </td>
                    <td className="py-3 px-5">
                      <SeverityText severity={s.severity} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'taxonomy' && (
        <section className="surface-panel rounded-xl overflow-hidden">
          <div className="p-5 border-b border-[#DCE2C4]">
            <h2 className="text-base font-semibold text-[#303329]">
              Problem Types ({issueCategories.length} Categories)
            </h2>
            <p className="text-xs text-[#5A604D] mt-0.5">
              List of store problems, default teams, and urgency levels.
            </p>
          </div>
          <div className="divide-y divide-[#DCE2C4]/70 max-h-[540px] overflow-y-auto">
            {issueCategories.map((cat) => (
              <div
                key={cat.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-[#F1E8C7]/45"
              >
                <div className="min-w-0 max-w-xl">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[#5A604D]">{cat.id}</span>
                    <span className="font-semibold text-[#303329]">{cat.name}</span>
                  </div>
                  <p className="text-[11px] text-[#5A604D] mt-0.5">{cat.description}</p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-[#5A604D]">{cat.department}</span>
                  <SeverityText severity={cat.severity} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'departments' && (
        <section className="surface-panel rounded-xl overflow-hidden">
          <div className="p-5 border-b border-[#DCE2C4]">
            <h2 className="text-base font-semibold text-[#303329]">Who Handles What</h2>
            <p className="text-xs text-[#5A604D] mt-0.5">
              Default team leads and reply times for urgent issues.
            </p>
          </div>
          <div className="divide-y divide-[#DCE2C4]">
            {deptMapping.map((row, idx) => (
              <div
                key={row.functionName}
                className="px-6 py-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center text-xs"
              >
                <div className="md:col-span-3">
                  <div className="font-semibold text-[#303329]">{row.functionName}</div>
                  <div className="text-[11px] text-[#5A604D] mt-0.5">
                    {row.categoriesCount} problem types owned
                  </div>
                </div>
                <div className="md:col-span-5">
                  <label className="text-[11px] text-[#5A604D] block mb-1">Team Lead</label>
                  <input
                    type="text"
                    value={row.lead}
                    onChange={(e) => {
                      const next = [...deptMapping];
                      next[idx] = { ...row, lead: e.target.value };
                      setDeptMapping(next);
                    }}
                    className="w-full max-w-xs px-3 py-1.5 text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-md focus:outline-none focus:border-[#343D25]"
                  />
                </div>
                <div className="md:col-span-4">
                  <label className="text-[11px] text-[#5A604D] block mb-1">Target Reply Time (Hours)</label>
                  <input
                    type="number"
                    min={1}
                    max={72}
                    value={row.slaHours}
                    onChange={(e) => {
                      const next = [...deptMapping];
                      next[idx] = { ...row, slaHours: Number(e.target.value) || 1 };
                      setDeptMapping(next);
                    }}
                    className="w-28 px-3 py-1.5 font-mono tabular-nums text-xs text-[#303329] bg-[#F1E8C7]/60 border border-[#DCE2C4] rounded-md focus:outline-none focus:border-[#343D25]"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'severity' && (
        <section className="surface-panel rounded-xl p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-[#303329]">How Serious Is It?</h2>
            <p className="text-xs text-[#5A604D] mt-0.5">
              Adjust when AI flags rising problems or asks for a quick human check.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-4 rounded-xl bg-[#F1E8C7]/55 border border-[#DCE2C4] space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#303329] font-medium">Rising Problem Trigger</span>
                <span className="font-mono font-semibold text-[#B83B33]">+{minSurgePct}% WoW</span>
              </div>
              <input
                type="range"
                min={100}
                max={400}
                step={25}
                value={minSurgePct}
                onChange={(e) => setMinSurgePct(Number(e.target.value))}
                className="w-full accent-[#343D25]"
              />
              <p className="text-[11px] text-[#5A604D]">
                Flags store spikes even when weekly reports are as low as 4.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#F1E8C7]/55 border border-[#DCE2C4] space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#303329] font-medium">Minimum AI Certainty</span>
                <span className="font-mono font-semibold text-[#343D25]">{minConfidence}%</span>
              </div>
              <input
                type="range"
                min={60}
                max={95}
                step={1}
                value={minConfidence}
                onChange={(e) => setMinConfidence(Number(e.target.value))}
                className="w-full accent-[#9CA764]"
              />
              <p className="text-[11px] text-[#5A604D]">
                Messages below this score are flagged for human review first.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#F1E8C7]/55 border border-[#DCE2C4] space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#303329] font-medium">Matching Report Threshold</span>
                <span className="font-mono font-semibold text-[#343D25]">{dedupSimilarityThreshold}%</span>
              </div>
              <input
                type="range"
                min={75}
                max={98}
                step={1}
                value={dedupSimilarityThreshold}
                onChange={(e) => setDedupSimilarityThreshold(Number(e.target.value))}
                className="w-full accent-[#343D25]"
              />
              <p className="text-[11px] text-[#5A604D]">
                How closely two messages must match to be grouped together within 72h.
              </p>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'escalation' && (
        <section className="surface-panel rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#303329]">Urgent Issue Rules</h2>
            <p className="text-xs text-[#5A604D] mt-0.5">
              Built-in safety rules and team routing options.
            </p>
          </div>

          <div className="divide-y divide-[#DCE2C4] border-t border-b border-[#DCE2C4]">
            {/* Immutable Safety Guardrail */}
            <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#303329]">
                  <Lock className="w-3.5 h-3.5 text-[#B83B33]" />
                  <span>Safety Issues Are Always Urgent (Safety, Allergens, Hygiene, Staff Conduct)</span>
                </div>
                <p className="text-xs text-[#5A604D]">
                  Always sent straight to the urgent queue, even from a single report. Locked for safety.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B83B33] shrink-0">
                <CheckCircle2 className="w-4 h-4" />
                <span>Always On</span>
              </span>
            </div>

            {/* Unverified Quarantine */}
            <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#303329]">
                  Hold Unconfirmed Reports for Review
                </div>
                <p className="text-xs text-[#5A604D]">
                  Holds unconfirmed single reports until a manager checks them.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={quarantineUnverified}
                onClick={() => setQuarantineUnverified((v) => !v)}
                className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                  quarantineUnverified ? 'bg-[#343D25]' : 'bg-[#DCE2C4]'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-[#FAF7EC] shadow-xs transition-transform ${
                    quarantineUnverified ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Weekly Regional Digest */}
            <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#303329]">
                  Weekly Summary for Regional Managers (Monday 08:00 IST)
                </div>
                <p className="text-xs text-[#5A604D]">
                  Prepares one-page Top 5 problem reports with sample quotes for each region.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={autoDigestEmails}
                onClick={() => setAutoDigestEmails((v) => !v)}
                className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                  autoDigestEmails ? 'bg-[#343D25]' : 'bg-[#DCE2C4]'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-[#FAF7EC] shadow-xs transition-transform ${
                    autoDigestEmails ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'languages' && (
        <section className="surface-panel rounded-xl overflow-hidden">
          <div className="p-5 border-b border-[#DCE2C4]">
            <h2 className="text-base font-semibold text-[#303329]">Languages</h2>
            <p className="text-xs text-[#5A604D] mt-0.5">
              Original messages are always saved alongside the English text read by AI.
            </p>
          </div>
          <div className="divide-y divide-[#DCE2C4]">
            {languages.map((lang, idx) => (
              <div
                key={lang.code}
                className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs"
              >
                <div>
                  <div className="font-semibold text-[#303329]">{lang.code}</div>
                  <div className="text-[11px] text-[#5A604D] mt-0.5">
                    Script: {lang.script} · AI coverage:{' '}
                    <span className="font-mono font-semibold text-[#343D25]">{lang.coverage}</span>
                  </div>
                </div>
                <div className="flex items-center gap-5">
                  <span className="text-[11px] text-[#5A604D]">Original text preserved</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={lang.enabled}
                    onClick={() => {
                      const next = [...languages];
                      next[idx] = { ...lang, enabled: !lang.enabled };
                      setLanguages(next);
                    }}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                      lang.enabled ? 'bg-[#9CA764]' : 'bg-[#DCE2C4]'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-[#FAF7EC] shadow-xs transition-transform ${
                        lang.enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
