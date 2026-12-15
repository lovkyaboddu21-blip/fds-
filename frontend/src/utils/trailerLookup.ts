import { Movie } from '../types';
import { fetchBackendJson } from './apiBase';

const trailerCache = new Map<string, string | null>();

/**
 * Resolves a YouTube trailer ID for any movie.
 * Uses hardcoded trailerYoutubeId if present, otherwise queries the backend TMDB /api/trailer endpoint.
 */
export async function resolveTrailerYoutubeId(movie: Movie): Promise<string | null> {
  if (movie.trailerYoutubeId) return movie.trailerYoutubeId;
  if (trailerCache.has(movie.id)) return trailerCache.get(movie.id) ?? null;

  const tmdbId = movie.tmdbId || (movie.id.startsWith('tmdb-') ? movie.id.replace('tmdb-', '') : '');
  const params = new URLSearchParams({
    title: movie.title,
    year: String(movie.year || '')
  });
  if (tmdbId) params.set('tmdbId', String(tmdbId));

  const data = await fetchBackendJson<{ youtubeId?: string }>('/api/trailer', params);
  if (!data) return null;

  const ytId = data.youtubeId || null;
  trailerCache.set(movie.id, ytId);
  return ytId;
}
