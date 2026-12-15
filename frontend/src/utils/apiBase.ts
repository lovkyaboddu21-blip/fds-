const CANDIDATE_PORTS = [3000, 3001, 3002, 3003, 3004, 3005];
const RETRY_MISS_MS = 10000;

let cachedBaseUrl: string | null = null;
let lastMissAt = 0;
let pendingResolution: Promise<string | null> | null = null;

async function probeCineMindHealth(baseUrl: string): Promise<boolean> {
  try {
    const res = await fetch(`${baseUrl}/api/health`, {
      signal: AbortSignal.timeout(1200)
    });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) return false;
    const data = await res.json();
    return typeof data?.movies_loaded === 'number';
  } catch {
    return false;
  }
}

/**
 * Resolves the active CineMind backend origin on localhost, skipping unrelated
 * servers that may occupy port 3000 and caching the verified origin.
 */
export async function resolveBackendBaseUrl(): Promise<string | null> {
  const configured = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '');
  if (configured) return configured;

  if (typeof window === 'undefined') return null;
  const { hostname } = window.location;
  if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
    return null;
  }

  if (cachedBaseUrl) return cachedBaseUrl;
  if (lastMissAt && Date.now() - lastMissAt < RETRY_MISS_MS) {
    return null;
  }
  if (pendingResolution) return pendingResolution;

  pendingResolution = (async () => {
    const checks = await Promise.all(
      CANDIDATE_PORTS.map(async (port) => {
        const url = `http://localhost:${port}`;
        const ok = await probeCineMindHealth(url);
        return ok ? url : null;
      })
    );
    const found = checks.find(Boolean) || null;
    if (found) {
      cachedBaseUrl = found;
      lastMissAt = 0;
    } else {
      lastMissAt = Date.now();
    }
    pendingResolution = null;
    return found;
  })();

  return pendingResolution;
}

/**
 * Fetches JSON from a CineMind backend endpoint using the resolved backend URL.
 */
export async function fetchBackendJson<T>(endpoint: string, params: URLSearchParams): Promise<T | null> {
  const baseUrl = await resolveBackendBaseUrl();
  if (!baseUrl) return null;

  try {
    const res = await fetch(`${baseUrl}${endpoint}?${params.toString()}`);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    cachedBaseUrl = null;
    return null;
  }
}
