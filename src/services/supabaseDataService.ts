import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';
import type { ActionStatus } from '../types/intelligence';

const ONBOARDING_STORAGE_PREFIX = 'pulseiq_onboarded_';

export function hasLocalOnboardingFlag(userId: string): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(`${ONBOARDING_STORAGE_PREFIX}${userId}`) === '1';
  } catch {
    return false;
  }
}

export function setLocalOnboardingFlag(userId: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(`${ONBOARDING_STORAGE_PREFIX}${userId}`, '1');
    }
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
}

export async function markOnboardingComplete(
  userId: string,
  metadata?: Record<string, unknown>
): Promise<{ ok: boolean; error: string | null }> {
  setLocalOnboardingFlag(userId);
  if (!supabase) return { ok: true, error: null };

  const { error } = await supabase.auth.updateUser({
    data: {
      ...(metadata ?? {}),
      onboarding_completed: true,
    },
  });
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

/**
 * Automatically create or update the logged-in user's row in `profiles`
 * (columns: id, full_name, email, avatar_url, created_at) and report whether
 * the user already had an existing profile from an earlier session.
 */
export async function ensureUserProfile(
  session: Session
): Promise<{ ok: boolean; error: string | null; isReturningUser: boolean }> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.', isReturningUser: false };
  const user = session.user;

  let isReturningUser = false;
  try {
    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id, created_at')
      .eq('id', user.id)
      .maybeSingle();

    if (existingProfile?.id) {
      const profileAgeMs = existingProfile.created_at
        ? Date.now() - Date.parse(existingProfile.created_at)
        : 0;
      const signInGapMs =
        user.last_sign_in_at && user.created_at
          ? Date.parse(user.last_sign_in_at) - Date.parse(user.created_at)
          : 0;
      isReturningUser = profileAgeMs > 60_000 || signInGapMs > 60_000;
    }
  } catch {
    // Non-fatal: fall through to profile upsert.
  }

  const email = user.email ?? '';
  const meta = user.user_metadata ?? {};
  const fullName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    email.split('@')[0] ||
    'PULSEIQ User';
  const avatarUrl =
    (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
    (typeof meta.picture === 'string' && meta.picture) ||
    null;

  const baseProfile = {
    id: user.id,
    full_name: fullName,
    email,
    avatar_url: avatarUrl,
  };
  let { error } = await supabase.from('profiles').upsert(
    {
      ...baseProfile,
      last_login_at: new Date().toISOString(),
      account_status: 'active',
    },
    { onConflict: 'id' }
  );

  if (
    error &&
    (error.message.toLowerCase().includes('last_login_at') ||
      error.message.toLowerCase().includes('account_status'))
  ) {
    const retry = await supabase.from('profiles').upsert(baseProfile, { onConflict: 'id' });
    error = retry.error;
  }

  if (error) {
    return { ok: false, error: `profiles RLS/insert error: ${error.message}`, isReturningUser };
  }
  return { ok: true, error: null, isReturningUser };
}

export interface RawSupabaseUserRecords {
  userId: string;
  feedback_records: Record<string, unknown>[];
  ml_predictions: Record<string, unknown>[];
  action_items: Record<string, unknown>[];
  email_notifications?: Record<string, unknown>[];
}

export interface DirectSavePredictionInput {
  feedback_text: string;
  source: string;
  submitter_role?: string;
  source_type?: string;
  store_id: string | null;
  region: string | null;
  issue_type: string;
  severity: string;
  actionable: number;
  department: string;
  confidence: number;
  action_description: string;
}

export interface DirectSavePredictionResult {
  savedToSupabase: boolean;
  storageError: string | null;
  supabaseIds: {
    feedback_id: string;
    prediction_id: string;
    action_id?: string | null;
  } | null;
}

/**
 * Save feedback_records -> ml_predictions -> action_items directly via browser Supabase client
 * under the authenticated user's session & RLS (used when Python backend cannot reach Supabase).
 */
export async function savePredictionToSupabaseDirect(
  input: DirectSavePredictionInput
): Promise<DirectSavePredictionResult> {
  if (!supabase) {
    return { savedToSupabase: false, storageError: 'Supabase is not configured.', supabaseIds: null };
  }
  const client = supabase;
  const { data: sessionData } = await client.auth.getSession();
  const userId = sessionData.session?.user?.id;
  if (!userId) {
    return { savedToSupabase: false, storageError: 'Authentication session missing.', supabaseIds: null };
  }

  const fbBase = {
    user_id: userId,
    feedback_text: input.feedback_text,
    source: input.source,
    store_id: input.store_id,
    region: input.region,
  };
  let { data: fbRow, error: fbErr } = await client
    .from('feedback_records')
    .insert({
      ...fbBase,
      ...(input.submitter_role ? { submitter_role: input.submitter_role } : {}),
      ...(input.source_type ? { source_type: input.source_type } : {}),
    })
    .select('*')
    .single();

  if (
    fbErr &&
    (fbErr.message.toLowerCase().includes('submitter_role') ||
      fbErr.message.toLowerCase().includes('source_type'))
  ) {
    const retryFb = await client.from('feedback_records').insert(fbBase).select('*').single();
    fbRow = retryFb.data;
    fbErr = retryFb.error;
  }

  if (fbErr || !fbRow) {
    return {
      savedToSupabase: false,
      storageError: fbErr?.message ?? 'Failed to insert feedback_records.',
      supabaseIds: null,
    };
  }

  const predBase = {
    feedback_id: fbRow.id,
    issue_type: input.issue_type,
    severity: input.severity,
    department: input.department,
    confidence: input.confidence,
  };

  const insertPrediction = async (actionableVal: boolean | number, includeUserId: boolean) => {
    const row: Record<string, unknown> = { ...predBase, actionable: actionableVal };
    if (includeUserId) row.user_id = userId;
    return client.from('ml_predictions').insert(row).select('*').single();
  };

  let { data: predRow, error: predErr } = await insertPrediction(input.actionable === 1, true);
  if (predErr && predErr.message.toLowerCase().includes('user_id')) {
    const retryNoUid = await insertPrediction(input.actionable === 1, false);
    predRow = retryNoUid.data;
    predErr = retryNoUid.error;
  }
  if (predErr && predErr.message.toLowerCase().includes('invalid input syntax for type integer')) {
    const retryInt = await insertPrediction(input.actionable, true);
    predRow = retryInt.data;
    predErr = retryInt.error;
    if (predErr && predErr.message.toLowerCase().includes('user_id')) {
      const retryIntNoUid = await insertPrediction(input.actionable, false);
      predRow = retryIntNoUid.data;
      predErr = retryIntNoUid.error;
    }
  }

  if (predErr || !predRow) {
    return {
      savedToSupabase: false,
      storageError: predErr?.message ?? 'Failed to insert ml_predictions.',
      supabaseIds: null,
    };
  }

  let actionId: string | null = null;
  const sevLower = input.severity.toLowerCase();
  if (input.actionable === 1 || sevLower === 'high' || sevLower === 'critical') {
    // Check for an existing open action item with identical text, store, and department
    const existingRecords = await fetchUserRecordsFromSupabaseDirect();
    if (existingRecords) {
      const fbMap = new Map(existingRecords.feedback_records.map((r) => [String(r.id), r]));
      const predMap = new Map(existingRecords.ml_predictions.map((p) => [String(p.id), p]));
      const normText = input.feedback_text.toLowerCase().replace(/\s+/g, ' ').trim();
      const normStore = (input.store_id ?? '').trim().toUpperCase();

      const dup = existingRecords.action_items.find((act) => {
        const st = String(act.status ?? '').toLowerCase();
        if (st === 'resolved' || st === 'rejected') return false;
        if (String(act.assigned_department ?? '') !== input.department) return false;
        const p = predMap.get(String(act.prediction_id));
        const f = p ? fbMap.get(String(p.feedback_id)) : undefined;
        const prevText = String(f?.feedback_text ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
        const prevStore = String(f?.store_id ?? '').trim().toUpperCase();
        return prevText === normText && prevStore === normStore;
      });
      if (dup?.id != null) {
        actionId = String(dup.id);
      }
    }

    if (!actionId) {
      const validDepts = new Set([
        'Store Operations',
        'Supply Chain',
        'Merchandising',
        'Digital',
        'HR',
      ]);
      const defaultOwner = validDepts.has(input.department)
        ? `${input.department} Team`
        : null;
      const actBase = {
        prediction_id: predRow.id,
        action_description: input.action_description,
        assigned_department: input.department,
        status: 'Pending',
      };
      const actExt = {
        ...actBase,
        priority: input.severity,
        ...(defaultOwner ? { assigned_to: defaultOwner } : {}),
      };
      let { data: actRow, error: actErr } = await supabase
        .from('action_items')
        .insert({ ...actExt, user_id: userId })
        .select('*')
        .single();
      if (
        actErr &&
        (actErr.message.toLowerCase().includes('user_id') ||
          actErr.message.toLowerCase().includes('assigned_to') ||
          actErr.message.toLowerCase().includes('priority'))
      ) {
        const retryAct = await supabase.from('action_items').insert(actBase).select('*').single();
        actRow = retryAct.data;
        actErr = retryAct.error;
      }

      if (actErr) {
        return {
          savedToSupabase: false,
          storageError: actErr.message,
          supabaseIds: {
            feedback_id: String(fbRow.id),
            prediction_id: String(predRow.id),
            action_id: null,
          },
        };
      }
      actionId = actRow ? String(actRow.id) : null;
    }
  }

  return {
    savedToSupabase: true,
    storageError: null,
    supabaseIds: {
      feedback_id: String(fbRow.id),
      prediction_id: String(predRow.id),
      action_id: actionId,
    },
  };
}

/**
 * Fetch ONLY records belonging to the authenticated user directly from Supabase (RLS-enforced).
 */
export async function fetchUserRecordsFromSupabaseDirect(): Promise<RawSupabaseUserRecords | null> {
  if (!supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user?.id;
  if (!userId) return null;

  const { data: fbRows, error: fbErr } = await supabase
    .from('feedback_records')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(500);

  if (fbErr) {
    throw new Error(`Supabase feedback_records error: ${fbErr.message}`);
  }
  const feedback_records = (fbRows ?? []) as Record<string, unknown>[];
  if (feedback_records.length === 0) {
    return { userId, feedback_records: [], ml_predictions: [], action_items: [] };
  }

  const fbIds = feedback_records.map((r) => r.id).filter((id) => id != null);
  const { data: predRows, error: predErr } = await supabase
    .from('ml_predictions')
    .select('*')
    .in('feedback_id', fbIds)
    .order('created_at', { ascending: false })
    .limit(500);

  if (predErr) {
    throw new Error(`Supabase ml_predictions error: ${predErr.message}`);
  }
  const ml_predictions = (predRows ?? []) as Record<string, unknown>[];
  if (ml_predictions.length === 0) {
    return { userId, feedback_records, ml_predictions: [], action_items: [], email_notifications: [] };
  }

  const predIds = ml_predictions.map((p) => p.id).filter((id) => id != null);
  const { data: actRows, error: actErr } = await supabase
    .from('action_items')
    .select('*')
    .in('prediction_id', predIds)
    .order('created_at', { ascending: false })
    .limit(500);

  if (actErr) {
    throw new Error(`Supabase action_items error: ${actErr.message}`);
  }

  let email_notifications: Record<string, unknown>[] = [];
  if (fbIds.length > 0) {
    const { data: notifRows, error: notifErr } = await supabase
      .from('email_notifications')
      .select('*')
      .in('feedback_id', fbIds.map(String))
      .order('created_at', { ascending: false })
      .limit(500);
    if (!notifErr && notifRows) {
      email_notifications = notifRows as Record<string, unknown>[];
    }
  }

  return {
    userId,
    feedback_records,
    ml_predictions,
    action_items: (actRows ?? []) as Record<string, unknown>[],
    email_notifications,
  };
}

export interface ActionItemPatch {
  status?: ActionStatus;
  assigned_department?: string;
  assigned_to?: string;
  resolution_notes?: string;
}

/**
 * Update an `action_items` row via FastAPI, falling back to direct RLS-enforced Supabase update
 * when the backend cannot reach Supabase over TLS.
 */
export async function updateSupabaseActionStatus(
  actionId: string,
  statusOrPatch: ActionStatus | ActionItemPatch
): Promise<{ ok: boolean; error: string | null }> {
  if (!supabase) return { ok: false, error: 'Supabase not configured.' };
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    return { ok: false, error: 'Authentication session missing.' };
  }

  const patch: ActionItemPatch =
    typeof statusOrPatch === 'string' ? { status: statusOrPatch } : statusOrPatch;

  try {
    const res = await fetch(`/api/v1/supabase/actions/${encodeURIComponent(actionId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(patch),
    });

    if (res.ok) {
      return { ok: true, error: null };
    }
    if (res.status < 500) {
      const errText = await res.text();
      return { ok: false, error: `action_items update error (${res.status}): ${errText}` };
    }
  } catch {
    // Fall through to direct Supabase update.
  }

  const directPatch: Record<string, unknown> = {};
  if (patch.status !== undefined) {
    directPatch.status = patch.status;
    if (patch.status === 'Resolved') {
      directPatch.resolved_at = new Date().toISOString();
    }
  }
  if (patch.assigned_department !== undefined) directPatch.assigned_department = patch.assigned_department;
  if (patch.assigned_to !== undefined || patch.resolution_notes !== undefined) {
    const { data: existing } = await supabase
      .from('action_items')
      .select('action_description')
      .eq('id', actionId)
      .maybeSingle();
    let desc = String(existing?.action_description ?? '');
    if (patch.assigned_to !== undefined) {
      desc = desc.replace(/\s*\[Assigned:\s*[^\]]+\]\s*/g, ' ').trim();
      const cleanOwner = patch.assigned_to.trim();
      if (cleanOwner && cleanOwner.toLowerCase() !== 'unassigned') {
        desc = `${desc} [Assigned: ${cleanOwner}]`.trim();
        directPatch.assigned_to = cleanOwner;
      } else {
        directPatch.assigned_to = null;
      }
    }
    if (patch.resolution_notes !== undefined) {
      desc = desc.replace(/\s*\[Notes:\s*[^\]]+\]\s*/g, ' ').trim();
      const cleanNotes = patch.resolution_notes.trim();
      if (cleanNotes) {
        desc = `${desc} [Notes: ${cleanNotes}]`.trim();
        directPatch.resolution_notes = cleanNotes;
      } else {
        directPatch.resolution_notes = null;
      }
    }
    directPatch.action_description = desc;
  }

  let { error } = await supabase
    .from('action_items')
    .update(directPatch)
    .eq('id', actionId);

  if (error) {
    const errLower = error.message.toLowerCase();
    const fallbackPatch = { ...directPatch };
    let changed = false;
    for (const optionalCol of ['assigned_to', 'resolution_notes', 'resolved_at'] as const) {
      if (optionalCol in fallbackPatch && errLower.includes(optionalCol)) {
        delete fallbackPatch[optionalCol];
        changed = true;
      }
    }
    if (changed && Object.keys(fallbackPatch).length > 0) {
      const retry = await supabase
        .from('action_items')
        .update(fallbackPatch)
        .eq('id', actionId);
      error = retry.error;
    }
  }

  if (error) {
    return { ok: false, error: `action_items direct update error: ${error.message}` };
  }
  return { ok: true, error: null };
}

export async function createManualTaskInSupabase(input: {
  title: string;
  description: string;
  storeId: string;
  region: string;
  department: string;
  severity: string;
  assignedOwner?: string;
}): Promise<{ ok: boolean; error: string | null }> {
  const cleanOwner = (input.assignedOwner ?? '').trim();
  const ownerTag =
    cleanOwner && cleanOwner.toLowerCase() !== 'unassigned' ? ` [Assigned: ${cleanOwner}]` : '';
  const desc = `[Manual Task] ${input.description.trim()}${ownerTag}`;

  return savePredictionToSupabaseDirect({
    feedback_text: `[Manual Task] ${input.title.trim()} — ${input.description.trim()}`,
    source: 'manual_manager_task',
    store_id: input.storeId.trim() || null,
    region: input.region,
    issue_type: `MANUAL: ${input.title.trim()}`,
    severity: input.severity,
    actionable: 1,
    department: input.department,
    confidence: 1.0,
    action_description: desc,
  }).then((res) => ({ ok: res.savedToSupabase, error: res.storageError }));
}

export interface WorkspaceSettingsPayload {
  min_surge_pct: number;
  min_confidence: number;
  dedup_similarity_threshold: number;
  quarantine_unverified: boolean;
  auto_digest_emails: boolean;
  languages: unknown[];
  dept_mapping: unknown[];
}

export async function loadWorkspaceSettings(): Promise<WorkspaceSettingsPayload | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session?.user?.id) return null;

  try {
    const { data: row, error } = await supabase
      .from('workspace_settings')
      .select('*')
      .eq('user_id', session.user.id)
      .maybeSingle();
    if (!error && row) {
      return {
        min_surge_pct: Number(row.min_surge_pct ?? 200),
        min_confidence: Number(row.min_confidence ?? 78),
        dedup_similarity_threshold: Number(row.dedup_similarity_threshold ?? 88),
        quarantine_unverified: Boolean(row.quarantine_unverified ?? true),
        auto_digest_emails: Boolean(row.auto_digest_emails ?? true),
        languages: Array.isArray(row.languages) ? row.languages : [],
        dept_mapping: Array.isArray(row.dept_mapping) ? row.dept_mapping : [],
      };
    }
  } catch {
    // Fall back to user_metadata
  }

  const metaSettings = session.user.user_metadata?.workspace_settings;
  if (metaSettings && typeof metaSettings === 'object') {
    return metaSettings as WorkspaceSettingsPayload;
  }
  return null;
}

export async function saveWorkspaceSettings(
  settings: WorkspaceSettingsPayload
): Promise<{ ok: boolean; error: string | null }> {
  if (!supabase) return { ok: false, error: 'Supabase not configured.' };
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session?.user?.id) return { ok: false, error: 'Authentication session missing.' };

  const { error } = await supabase.from('workspace_settings').upsert(
    {
      user_id: session.user.id,
      ...settings,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (!error) {
    return { ok: true, error: null };
  }

  // Fallback to Supabase Auth user_metadata if workspace_settings table is not yet migrated
  const { error: metaErr } = await supabase.auth.updateUser({
    data: { workspace_settings: settings },
  });
  if (metaErr) {
    return { ok: false, error: metaErr.message };
  }
  return { ok: true, error: null };
}
