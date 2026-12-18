/**
 * Resolve the backend API base URL so both local Vite dev proxy (`/api/v1`)
 * and separate-origin production deployments (`https://api.example.com` or
 * `https://api.example.com/api/v1`) work without localhost assumptions.
 */
export function resolveApiBase(
  rawBase = import.meta.env.VITE_API_BASE_URL as string | undefined
): string {
  const trimmed = (rawBase ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return '/api/v1';
  if (trimmed.endsWith('/api/v1')) return trimmed;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) {
    return `${trimmed}/api/v1`;
  }
  return trimmed;
}

export const API_BASE = resolveApiBase();
