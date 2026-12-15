import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';
import type { ActionStatus } from '../types/intelligence';

/**
 * Automatically create or update the logged-in user's row in `profiles`
 * (columns: id, full_name, email, avatar_url, created_at).
 */
export async function ensureUserProfile(session: Session): Promise<{ ok: boolean; error: string | null }> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  const user = session.user;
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

  const { error } = await supabase.from('profiles').upsert(
    {
      id: user.id,
      full_name: fullName,
      email,
      avatar_url: avatarUrl,
    },
    { onConflict: 'id' }
  );

  if (error) {
    return { ok: false, error: `profiles RLS/insert error: ${error.message}` };
  }
  return { ok: true, error: null };
}

/**
 * Update an `action_items` row via FastAPI (which verifies JWT + user ownership + RLS).
 */
export async function updateSupabaseActionStatus(
  actionId: string,
  status: ActionStatus
): Promise<{ ok: boolean; error: string | null }> {
  if (!supabase) return { ok: false, error: 'Supabase not configured.' };
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    return { ok: false, error: 'Authentication session missing.' };
  }

  const res = await fetch(`/api/v1/supabase/actions/${encodeURIComponent(actionId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, error: `action_items update error (${res.status}): ${errText}` };
  }
  return { ok: true, error: null };
}
