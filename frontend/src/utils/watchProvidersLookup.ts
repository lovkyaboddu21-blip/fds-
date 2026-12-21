import { Movie } from '../types';
import { resolveBackendBaseUrl } from './apiBase';
import { getFallbackOttProviders } from './ottCatalogFallback';

export interface WatchProviderItem {
  id: number;
  name: string;
  logo: string | null;
  color?: string;
  short?: string;
  url?: string;
}

export interface WatchProvidersResult {
  region: string;
  link: string | null;
  source: 'tmdb' | 'catalog' | 'search';
  flatrate: WatchProviderItem[];
  rent: WatchProviderItem[];
  buy: WatchProviderItem[];
}

const providersCache = new Map<string, WatchProvidersResult>();

/**
 * Builds a direct link to the specific OTT platform for a given movie title,
 * so clicking Netflix opens Netflix (not TMDB), Prime opens Prime Video, etc.
 */
function buildDirectOttUrl(providerName: string, title: string): string {
  const name = providerName.toLowerCase();
  const q = encodeURIComponent(title.trim());

  if (name.includes('netflix')) return `https://www.netflix.com/search?q=${q}`;
  if (name.includes('prime video') || name.includes('amazon'))
    return `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${q}`;
  if (name.includes('hotstar') || name.includes('jiohotstar'))
    return `https://www.hotstar.com/in/explore?search_query=${q}`;
  if (name.includes('zee5')) return `https://www.zee5.com/search?q=${q}`;
  if (name.includes('sonyliv') || name.includes('sony liv'))
    return `https://www.sonyliv.com/search?search=${q}`;
  if (name.includes('aha')) return `https://www.aha.video/search?q=${q}`;
  if (name.includes('apple tv')) return `https://tv.apple.com/in/search?term=${q}`;
  if (name.includes('jiocinema') || name.includes('jio cinema'))
    return `https://www.jiocinema.com/search/${q}`;
  if (name.includes('sun nxt')) return `https://www.sunnxt.com/search?q=${q}`;
  if (name.includes('manorama')) return `https://www.manoramamax.com/search?q=${q}`;
  if (name.includes('hoichoi')) return `https://www.hoichoi.tv/search?q=${q}`;
  if (name.includes('lionsgate')) return `https://lionsgateplay.com/en/search?q=${q}`;
  if (name.includes('youtube')) return `https://www.youtube.com/results?search_query=${q}+movie`;
  if (name.includes('google play'))
    return `https://play.google.com/store/search?q=${q}&c=movies`;
  if (name.includes('mx player')) return `https://www.mxplayer.in/search?q=${q}`;
  if (name.includes('vi movies')) return `https://moviesandtv.myvi.in/search?q=${q}`;

  return `https://www.google.com/search?q=${encodeURIComponent(`watch ${title.trim()} on ${providerName}`)}`;
}

function attachDirectUrls(items: WatchProviderItem[], title: string): WatchProviderItem[] {
  return items.map((p) => ({
    ...p,
    url: p.url || buildDirectOttUrl(p.name, title)
  }));
}

/**
 * Resolves OTT streaming / rent / buy providers for a movie.
 * 1. Tries backend TMDB /api/watch-providers with a short timeout (live exact OTT data).
 * 2. Maps each provider badge directly to that OTT platform's own movie page/search.
 * 3. Falls back to the built-in curated India OTT catalog if TMDB is unreachable.
 */
export async function resolveWatchProviders(
  movie: Movie,
  region: string = 'IN'
): Promise<WatchProvidersResult> {
  const cacheKey = `${movie.id}::${region}`;
  if (providersCache.has(cacheKey)) {
    return providersCache.get(cacheKey)!;
  }

  // Try live TMDB endpoint with a fast 3.5s timeout
  try {
    const baseUrl = await resolveBackendBaseUrl();
    if (baseUrl) {
      const tmdbId =
        movie.tmdbId || (movie.id.startsWith('tmdb-') ? movie.id.replace('tmdb-', '') : '');
      const params = new URLSearchParams({
        title: movie.title,
        year: String(movie.year || ''),
        region
      });
      if (tmdbId) params.set('tmdbId', String(tmdbId));

      const res = await fetch(`${baseUrl}/api/watch-providers?${params.toString()}`, {
        signal: AbortSignal.timeout(6000)
      });
      if (res.ok) {
        const data = await res.json();
        const flatrate = Array.isArray(data?.flatrate) ? data.flatrate : [];
        const rent = Array.isArray(data?.rent) ? data.rent : [];
        const buy = Array.isArray(data?.buy) ? data.buy : [];
        if (flatrate.length > 0 || rent.length > 0 || buy.length > 0) {
          const liveResult: WatchProvidersResult = {
            region: data.region || region,
            link: data.link || null,
            source: 'tmdb',
            flatrate: attachDirectUrls(flatrate, movie.title),
            rent: attachDirectUrls(rent, movie.title),
            buy: attachDirectUrls(buy, movie.title)
          };
          providersCache.set(cacheKey, liveResult);
          return liveResult;
        }
      }
    }
  } catch {
    // Live TMDB unavailable/timed out — fall back to offline curated catalog below
  }

  // Offline curated exact OTT catalog (only when verified for this specific movie)
  const { platforms } = getFallbackOttProviders(movie.title);
  if (platforms.length > 0) {
    const q = encodeURIComponent(movie.title.trim());
    const justWatchUrl = `https://www.justwatch.com/in/search?q=${q}`;

    const result: WatchProvidersResult = {
      region: 'IN',
      link: justWatchUrl,
      source: 'catalog',
      flatrate: platforms.map((p) => ({
        id: p.id,
        name: p.name,
        logo: null,
        color: p.color,
        short: p.short,
        url: `${p.url}${q}`
      })),
      rent: [],
      buy: []
    };
    providersCache.set(cacheKey, result);
    return result;
  }

  // Default fallback so the user always gets a real JustWatch link
  const q = encodeURIComponent(movie.title.trim());
  const searchResult: WatchProvidersResult = {
    region: 'IN',
    link: `https://www.justwatch.com/in/search?q=${q}`,
    source: 'search',
    flatrate: [],
    rent: [],
    buy: []
  };
  providersCache.set(cacheKey, searchResult);
  return searchResult;
}
