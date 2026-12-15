import { CastMember, Movie } from '../types';
import { fetchBackendJson } from './apiBase';

export interface ResolvedCredits {
  cast: CastMember[];
  director?: string;
}

const creditsCache = new Map<string, ResolvedCredits>();

/**
 * Resolves real cast members (and director if missing) for a movie.
 * Uses pre-populated movie.cast first, falling back to the backend /api/credits endpoint.
 */
export async function resolveMovieCredits(movie: Movie): Promise<ResolvedCredits> {
  if (movie.cast && movie.cast.length > 0) {
    return { cast: movie.cast, director: movie.director };
  }
  if (creditsCache.has(movie.id)) {
    return creditsCache.get(movie.id)!;
  }

  const tmdbId = movie.tmdbId || (movie.id.startsWith('tmdb-') ? movie.id.replace('tmdb-', '') : '');
  const params = new URLSearchParams({
    title: movie.title,
    year: String(movie.year || '')
  });
  if (tmdbId) params.set('tmdbId', String(tmdbId));

  const data = await fetchBackendJson<{ cast?: CastMember[]; director?: string }>('/api/credits', params);
  if (!data) return { cast: [] };

  const resolved: ResolvedCredits = {
    cast: Array.isArray(data.cast) ? data.cast : [],
    director: data.director || undefined
  };
  creditsCache.set(movie.id, resolved);
  return resolved;
}
