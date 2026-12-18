import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Globe2,
  Layers,
  Loader2,
  Lock,
  Mail,
  Save,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  EmailConfigStatusResponse,
  fetchEmailConfigStatusResult,
  saveDepartmentEmailsConfig,
  useSharedReference,
} from '../services/intelligenceService';
import { loadWorkspaceSettings, saveWorkspaceSettings } from '../services/supabaseDataService';
import { Department } from '../types/intelligence';
import { SeverityText } from '../components/ui/SeverityText';

export type SettingsTab =
  | 'stores'
  | 'taxonomy'
  | 'departments'
  | 'severity'
  | 'escalation'
  | 'languages';

interface SettingsPageProps {
  onNotify: (msg: string) => void;
  initialTab?: SettingsTab;
}

const SIMPLE_EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

const TABS: { id: SettingsTab; label: string; Icon: typeof Building2 }[] = [
  { id: 'stores', label: 'Store List', Icon: Building2 },
  { id: 'taxonomy', label: 'Problem Types', Icon: Layers },
  { id: 'departments', label: 'Who Handles What', Icon: Sliders },
  { id: 'severity', label: 'How Serious Is It?', Icon: ShieldAlert },
  { id: 'escalation', label: 'Urgent Issue Rules', Icon: Lock },
  { id: 'languages', label: 'Languages', Icon: Globe2 },
];

export function SettingsPage({ onNotify, initialTab }: SettingsPageProps) {
  const { storeMapNodes, taxonomyCategories: issueCategories } = useSharedReference();
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab ?? 'departments');
  const [storeQuery, setStoreQuery] = useState('');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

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
  const [emailStatus, setEmailStatus] = useState<EmailConfigStatusResponse | null>(null);
  const [emailConfigLoading, setEmailConfigLoading] = useState(true);
  const [emailConfigLoadError, setEmailConfigLoadError] = useState<string | null>(null);
  const [deptEmailInputs, setDeptEmailInputs] = useState<Record<Department, string>>({
    'Store Operations': '',
    'Supply Chain': '',
    Merchandising: '',
    Digital: '',
    HR: '',
  });
  const [deptEmailsDirty, setDeptEmailsDirty] = useState(false);
  const [deptEmailErrors, setDeptEmailErrors] = useState<Partial<Record<Department, string>>>({});
  const [testModeEnabled, setTestModeEnabled] = useState(false);
  const [testEmailInput, setTestEmailInput] = useState('');
  const [testEmailError, setTestEmailError] = useState<string | null>(null);
  const [savingDeptEmails, setSavingDeptEmails] = useState(false);
  const [deptEmailBanner, setDeptEmailBanner] = useState<{ ok: boolean; text: string } | null>(null);

  const hydrateEmailInputs = (status: EmailConfigStatusResponse | null) => {
    if (!status) return;
    setEmailStatus(status);
    setEmailConfigLoadError(null);
    setTestModeEnabled(Boolean(status.testMode));
    if (typeof status.testEmail === 'string') {
      setTestEmailInput(status.testEmail);
    }
    setDeptEmailInputs((prev) => {
      const next = { ...prev };
      status.departments.forEach((d) => {
        if (typeof d.email === 'string' && d.department in next) {
          next[d.department as Department] = d.email;
        }
      });
      return next;
    });
    setDeptEmailsDirty(false);
  };

  const reloadEmailConfig = async () => {
    setEmailConfigLoading(true);
    const res = await fetchEmailConfigStatusResult();
    setEmailConfigLoading(false);
    if (res.data) {
      hydrateEmailInputs(res.data);
    } else if (res.error) {
      setEmailConfigLoadError(res.error);
    }
  };

  useEffect(() => {
    void reloadEmailConfig();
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

  const handleSaveDepartmentEmails = async (): Promise<boolean> => {
    setDeptEmailBanner(null);
    setTestEmailError(null);
    const errors: Partial<Record<Department, string>> = {};
    const payload: Record<string, string> = {};

    (Object.keys(deptEmailInputs) as Department[]).forEach((dept) => {
      const trimmed = deptEmailInputs[dept].trim();
      if (trimmed && !SIMPLE_EMAIL_RE.test(trimmed)) {
        errors[dept] = `Enter a valid email address for ${dept}.`;
      } else {
        payload[dept] = trimmed;
      }
    });

    const trimmedTest = testEmailInput.trim();
    if (trimmedTest && !SIMPLE_EMAIL_RE.test(trimmedTest)) {
      setTestEmailError('Enter a valid test recipient email address.');
      setDeptEmailBanner({ ok: false, text: 'Fix the highlighted email address format(s) before saving.' });
      return false;
    }
    if (testModeEnabled && !trimmedTest) {
      setTestEmailError('Enter a Resend-verified test recipient email before enabling Prototype Test Mode.');
      setDeptEmailBanner({ ok: false, text: 'Enter a test recipient email before enabling Prototype Test Mode.' });
      return false;
    }

    setDeptEmailErrors(errors);
    if (Object.keys(errors).length > 0) {
      setDeptEmailBanner({ ok: false, text: 'Fix the highlighted email address format(s) before saving.' });
      return false;
    }

    setSavingDeptEmails(true);
    const res = await saveDepartmentEmailsConfig(payload, {
      testMode: testModeEnabled,
      alertTestEmail: trimmedTest,
    });
    setSavingDeptEmails(false);

    if (res.ok) {
      if (res.config) {
        hydrateEmailInputs(res.config);
      } else {
        await reloadEmailConfig();
      }
      window.dispatchEvent(new CustomEvent('pulseiq:supabase-updated'));
      const msg = testModeEnabled
        ? 'Department routing & prototype test inbox saved securely on the backend.'
        : 'Department receiving email addresses saved securely on the backend.';
      setDeptEmailBanner({ ok: true, text: msg });
      onNotify(msg);
      return true;
    } else {
      const errMsg = res.error ?? 'Could not save department email configuration.';
      setDeptEmailBanner({ ok: false, text: errMsg });
      onNotify(errMsg);
      return false;
    }
  };

  const handleSave = async () => {
    setSaving(true);
    const shouldSaveEmails = activeTab === 'departments' || deptEmailsDirty;
    const [wsRes, emailOk] = await Promise.all([
      saveWorkspaceSettings({
        min_surge_pct: minSurgePct,
        min_confidence: minConfidence,
        dedup_similarity_threshold: dedupSimilarityThreshold,
        quarantine_unverified: quarantineUnverified,
        auto_digest_emails: autoDigestEmails,
        languages,
        dept_mapping: deptMapping,
      }),
      shouldSaveEmails ? handleSaveDepartmentEmails() : Promise.resolve(true),
    ]);
    setSaving(false);
    if (!wsRes.ok) {
      onNotify(wsRes.error ?? 'Could not save settings to Supabase.');
    } else if (emailOk) {
      onNotify(
        shouldSaveEmails
          ? 'Settings and department email routing saved.'
          : 'Settings saved to Supabase.'
      );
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
          disabled={saving || savingDeptEmails}
          onClick={handleSave}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#20251C] bg-[#9CA764] hover:bg-[#8E9A57] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shadow-xs cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Saving...' : 'Save Changes'}</span>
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
          <div className="p-6 bg-[#F1E8C7]/35 border-b border-[#DCE2C4] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#303329]">
                  <Mail className="w-4 h-4 text-[#343D25]" aria-hidden="true" />
                  <span>High-Severity Department Email Recipients (Resend Routing)</span>
                </div>
                <p className="text-xs text-[#5A604D] mt-0.5">
                  Configure the receiving email address for each retail department. Saved securely on the backend without modifying source files.
                </p>
              </div>
              {emailStatus && (
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span
                    className={`px-2 py-0.5 rounded-full border font-semibold ${
                      emailStatus.departments.every((d) => d.directConfigured)
                        ? 'bg-[#2E6F40]/10 border-[#2E6F40]/25 text-[#2E6F40]'
                        : 'bg-[#B86A1B]/10 border-[#B86A1B]/25 text-[#8D4F12]'
                    }`}
                  >
                    {emailStatus.departments.filter((d) => d.directConfigured).length}/5 Direct Set
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#FAF7EC] border border-[#DCE2C4] text-[#303329]">
                    Provider: <strong className="uppercase">{emailStatus.provider}</strong>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full border font-medium ${
                      emailStatus.apiKeyConfigured
                        ? 'bg-[#2E6F40]/10 border-[#2E6F40]/25 text-[#2E6F40]'
                        : 'bg-[#B83B33]/10 border-[#B83B33]/25 text-[#B83B33]'
                    }`}
                  >
                    API Key: {emailStatus.apiKeyConfigured ? 'Configured' : 'Missing'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full border font-medium ${
                      emailStatus.senderConfigured
                        ? emailStatus.usingResendOnboardingSender
                          ? 'bg-[#B86A1B]/10 border-[#B86A1B]/25 text-[#8D4F12]'
                          : 'bg-[#2E6F40]/10 border-[#2E6F40]/25 text-[#2E6F40]'
                        : 'bg-[#B83B33]/10 border-[#B83B33]/25 text-[#B83B33]'
                    }`}
                  >
                    Sender:{' '}
                    {emailStatus.senderConfigured
                      ? emailStatus.usingResendOnboardingSender
                        ? `${emailStatus.fromEmail} (Testing Only)`
                        : emailStatus.fromEmail || 'Verified'
                      : 'Missing'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#FAF7EC] border border-[#DCE2C4] text-[#5A604D]">
                    Mode: {emailStatus.testMode ? 'Test Override' : 'Production (Dept Only)'}
                  </span>
                </div>
              )}
            </div>

            {emailConfigLoadError && (
              <div className="p-3 rounded-lg bg-[#B83B33]/10 border border-[#B83B33]/30 text-xs text-[#B83B33] flex flex-wrap items-center justify-between gap-2">
                <span>Could not load server email configuration: {emailConfigLoadError}</span>
                <button
                  type="button"
                  onClick={() => void reloadEmailConfig()}
                  className="px-2.5 py-1 rounded bg-[#FAF7EC] border border-[#DCE2C4] text-[#303329] font-semibold cursor-pointer"
                >
                  Reload Status
                </button>
              </div>
            )}

            {emailConfigLoading && !emailStatus && (
              <div className="flex items-center gap-2 text-xs text-[#5A604D]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Loading saved department email configuration...</span>
              </div>
            )}

            {emailStatus?.usingResendOnboardingSender && (
              <div className="p-3 rounded-lg bg-[#B86A1B]/10 border border-[#B86A1B]/30 text-xs text-[#8D4F12] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong>Restricted Testing Sender (<code>onboarding@resend.dev</code>):</strong> Production multi-department email delivery is <strong>not</strong> ready yet. Resend allows <code>onboarding@resend.dev</code> to deliver only to your Resend account owner&apos;s verified email address. For multi-department production routing, verify a custom domain at resend.com/domains and set <code>EMAIL_FROM</code> in backend <code>.env</code>.
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {(
                emailStatus?.departments ?? [
                  { department: 'Store Operations', envVar: 'DEPT_EMAIL_STORE_OPS', directConfigured: false, configured: false },
                  { department: 'Supply Chain', envVar: 'DEPT_EMAIL_SUPPLY_CHAIN', directConfigured: false, configured: false },
                  { department: 'Merchandising', envVar: 'DEPT_EMAIL_MERCHANDISING', directConfigured: false, configured: false },
                  { department: 'Digital', envVar: 'DEPT_EMAIL_DIGITAL', directConfigured: false, configured: false },
                  { department: 'HR', envVar: 'DEPT_EMAIL_HR', directConfigured: false, configured: false },
                ]
              ).map((d) => {
                const deptKey = d.department as Department;
                const val = deptEmailInputs[deptKey] ?? '';
                const fieldErr = deptEmailErrors[deptKey];
                return (
                  <div
                    key={d.envVar}
                    className="p-3.5 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#303329]">{d.department}</div>
                        <div className="font-mono text-[10px] text-[#5A604D]">{d.envVar}</div>
                      </div>
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${
                          d.directConfigured
                            ? 'bg-[#2E6F40]/10 border-[#2E6F40]/25 text-[#2E6F40]'
                            : d.configured
                              ? 'bg-[#B86A1B]/10 border-[#B86A1B]/25 text-[#8D4F12]'
                              : 'bg-[#B83B33]/10 border-[#B83B33]/25 text-[#B83B33]'
                        }`}
                      >
                        {d.directConfigured
                          ? 'Configured'
                          : d.configured
                            ? 'Test Recipient'
                            : 'Missing'}
                      </span>
                    </div>
                    <div>
                      <label htmlFor={`dept-email-${d.envVar}`} className="sr-only">
                        {d.department} Receiving Email
                      </label>
                      <input
                        id={`dept-email-${d.envVar}`}
                        type="email"
                        value={val}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setDeptEmailsDirty(true);
                          setDeptEmailInputs((prev) => ({ ...prev, [deptKey]: nextVal }));
                          if (fieldErr) {
                            setDeptEmailErrors((prev) => ({ ...prev, [deptKey]: undefined }));
                          }
                        }}
                        placeholder={`Enter ${d.department} email...`}
                        className={`w-full px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/55 border rounded-lg focus:outline-none focus:border-[#343D25] ${
                          fieldErr ? 'border-[#B83B33]' : 'border-[#DCE2C4]'
                        }`}
                      />
                      {fieldErr && <p className="text-[11px] text-[#B83B33] mt-1">{fieldErr}</p>}
                    </div>
                  </div>
                );
              })}
            </div>

            {deptEmailBanner && (
              <div
                role="status"
                className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
                  deptEmailBanner.ok
                    ? 'bg-[#2E6F40]/10 border-[#2E6F40]/30 text-[#2E6F40]'
                    : 'bg-[#B83B33]/10 border-[#B83B33]/30 text-[#B83B33]'
                }`}
              >
                {deptEmailBanner.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{deptEmailBanner.text}</span>
              </div>
            )}

            <div className="p-4 rounded-xl bg-[#FAF7EC] border border-[#DCE2C4] space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-[#303329]">
                    Temporary Prototype Test Mode (Optional Single Inbox)
                  </div>
                  <p className="text-[11px] text-[#5A604D] mt-0.5">
                    When disabled (production default), each department sends strictly to its own configured email. Enable only while testing with Resend&apos;s onboarding sender or a single inbox.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={testModeEnabled}
                  onClick={() => {
                    setDeptEmailsDirty(true);
                    setTestModeEnabled((v) => !v);
                  }}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                    testModeEnabled ? 'bg-[#343D25]' : 'bg-[#DCE2C4]'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-[#FAF7EC] shadow-xs transition-transform ${
                      testModeEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <div>
                  <label htmlFor="alert-test-email" className="block text-[11px] font-medium text-[#5A604D] mb-1">
                    Test Recipient Email (<code>ALERT_TEST_EMAIL</code>)
                  </label>
                  <input
                    id="alert-test-email"
                    type="email"
                    value={testEmailInput}
                    onChange={(e) => {
                      setDeptEmailsDirty(true);
                      setTestEmailInput(e.target.value);
                      if (testEmailError) setTestEmailError(null);
                    }}
                    placeholder="Enter your Resend-verified email for testing..."
                    className={`w-full px-3 py-2 text-xs text-[#303329] bg-[#F1E8C7]/55 border rounded-lg focus:outline-none focus:border-[#343D25] ${
                      testEmailError ? 'border-[#B83B33]' : 'border-[#DCE2C4]'
                    }`}
                  />
                  {testEmailError && <p className="text-[11px] text-[#B83B33] mt-1">{testEmailError}</p>}
                </div>
                <div className="text-[11px] text-[#5A604D] pt-1 sm:pt-5">
                  When Test Mode is ON, all department alerts route to Test Recipient Email for Resend sandbox testing. Turn Test Mode OFF to route each department to its own address above.
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-[#5A604D]">
                Provider credentials (<code>RESEND_API_KEY</code>) are stored strictly in backend <code>.env</code> and are never exposed to the browser.
              </p>
              <button
                type="button"
                disabled={savingDeptEmails}
                onClick={() => void handleSaveDepartmentEmails()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#FAF7EC] bg-[#343D25] hover:bg-[#20251C] disabled:opacity-55 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                {savingDeptEmails ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{savingDeptEmails ? 'Saving Emails...' : 'Save Department Emails'}</span>
              </button>
            </div>
          </div>

          <div className="p-5 border-b border-[#DCE2C4]">
            <h2 className="text-base font-semibold text-[#303329]">Team Leads &amp; Target Reply Times</h2>
            <p className="text-xs text-[#5A604D] mt-0.5">
              Default team leads and SLA targets for urgent issues.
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
