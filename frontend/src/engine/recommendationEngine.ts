import type { Movie, MovieLanguage, RecommendationMatch } from '../types';
import { MOVIES } from '../catalog_store/catalog';

/**
 * Returns a new Fisher-Yates shuffled copy of the given list.
 */
export function shuffleItems<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Per-visit catalog order that shuffles only Telugu movies at the front on each
 * visit while preserving the remaining languages afterwards in original order.
 */
export const VISIT_SHUFFLED_MOVIES: Movie[] = [
  ...shuffleItems(MOVIES.filter((movie) => movie.language === 'Telugu')),
  ...MOVIES.filter((movie) => movie.language !== 'Telugu'),
];

// ---------------------------------------------------------------------------
// Precomputed TF-IDF + IDF Rare-Tag Index (pure TypeScript, built once lazily)
// ---------------------------------------------------------------------------
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'his', 'her',
  'their', 'they', 'them', 'who', 'what', 'when', 'where', 'while', 'about',
  'after', 'before', 'over', 'under', 'through', 'between', 'against', 'when',
  'film', 'movie', 'story', 'life', 'world', 'one', 'two', 'new', 'must', 'will',
  'has', 'have', 'had', 'are', 'was', 'were', 'been', 'being', 'can', 'could',
  'also', 'more', 'most', 'only', 'very', 'just', 'then', 'than', 'but', 'not',
  'out', 'off', 'own', 'him', 'she', 'its', 'our', 'your', 'all', 'any', 'both',
  'each', 'other', 'some', 'such', 'same', 'how', 'why', 'man', 'woman', 'young'
]);

function lightStem(token: string): string {
  if (token.length <= 4) return token;
  if (token.endsWith('ing') && token.length > 5) return token.slice(0, -3);
  if (token.endsWith('ies') && token.length > 5) return token.slice(0, -3) + 'y';
  if (token.endsWith('ed') && token.length > 4) return token.slice(0, -2);
  if (token.endsWith('es') && token.length > 4) return token.slice(0, -2);
  if (token.endsWith('s') && token.length > 4 && !token.endsWith('ss')) return token.slice(0, -1);
  return token;
}

function tokenizeText(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !STOP_WORDS.has(w))
    .map(lightStem);
}

interface TfidfIndex {
  vectors: Map<string, { weights: Map<string, number>; norm: number }>;
  tagIdf: Map<string, number>;
}

let cachedIndex: TfidfIndex | null = null;

function getTfidfIndex(): TfidfIndex {
  if (cachedIndex) return cachedIndex;

  const docCount = MOVIES.length || 1;
  const termDf = new Map<string, number>();
  const tagDf = new Map<string, number>();
  const docTokens = new Map<string, Map<string, number>>();

  for (const movie of MOVIES) {
    const tf = new Map<string, number>();
    const addWeighted = (raw: string, weight: number) => {
      for (const tok of tokenizeText(raw)) {
        tf.set(tok, (tf.get(tok) || 0) + weight);
      }
    };

    // Weight structured tags higher than overview prose
    for (const t of movie.themes) {
      addWeighted(t, 3);
      const k = `t:${t.trim().toLowerCase()}`;
      tagDf.set(k, (tagDf.get(k) || 0) + 1);
    }
    for (const g of movie.genres) {
      addWeighted(g, 2);
      const k = `g:${g.trim().toLowerCase()}`;
      tagDf.set(k, (tagDf.get(k) || 0) + 1);
    }
    for (const m of movie.mood) {
      addWeighted(m, 2);
      const k = `m:${m.trim().toLowerCase()}`;
      tagDf.set(k, (tagDf.get(k) || 0) + 1);
    }
    if (movie.overview) {
      addWeighted(movie.overview, 1);
    }

    docTokens.set(movie.id, tf);
    for (const tok of tf.keys()) {
      termDf.set(tok, (termDf.get(tok) || 0) + 1);
    }
  }

  const tagIdf = new Map<string, number>();
  for (const [k, df] of tagDf.entries()) {
    tagIdf.set(k, Math.log((docCount + 1) / (df + 1)) + 1);
  }

  const vectors = new Map<string, { weights: Map<string, number>; norm: number }>();
  for (const [id, tf] of docTokens.entries()) {
    const weights = new Map<string, number>();
    let sumSq = 0;
    for (const [tok, count] of tf.entries()) {
      const df = termDf.get(tok) || 1;
      const idf = Math.log((docCount + 1) / (df + 1)) + 1;
      const w = (1 + Math.log(count)) * idf;
      weights.set(tok, w);
      sumSq += w * w;
    }
    vectors.set(id, { weights, norm: Math.sqrt(sumSq) || 1 });
  }

  cachedIndex = { vectors, tagIdf };
  return cachedIndex;
}

function computeCosineSimilarity(
  a: { weights: Map<string, number>; norm: number } | undefined,
  b: { weights: Map<string, number>; norm: number } | undefined
): number {
  if (!a || !b) return 0;
  // Iterate over the smaller vector for speed
  const [small, large] = a.weights.size <= b.weights.size ? [a, b] : [b, a];
  let dot = 0;
  for (const [tok, w] of small.weights.entries()) {
    const other = large.weights.get(tok);
    if (other !== undefined) dot += w * other;
  }
  return dot / (a.norm * b.norm);
}

/**
 * Finds similar films using IDF-weighted tags, overview TF-IDF cosine similarity,
 * director/cast boost, release-era proximity, quality rating balance (alpha),
 * and franchise/director diversity capping.
 */
export function findSimilarMovies(
  sourceMovie: Movie, 
  targetLanguage: MovieLanguage | 'All' = 'All', 
  limit: number = 5,
  alpha: number = 0.5
): RecommendationMatch[] {
  if (!sourceMovie) return [];

  const { vectors, tagIdf } = getTfidfIndex();
  const sourceVec = vectors.get(sourceMovie.id);

  // Filter pool by language if specified
  const pool = MOVIES.filter(m => {
    if (m.id === sourceMovie.id) return false;
    if (targetLanguage !== 'All' && m.language !== targetLanguage) return false;
    return true;
  });

  // Precompute max possible IDF-weighted tag score for the source movie
  const getTagWeight = (prefix: string, tag: string, baseWeight: number) =>
    baseWeight * (tagIdf.get(`${prefix}:${tag.trim().toLowerCase()}`) || 1);

  const maxPossibleTagScore =
    sourceMovie.themes.reduce((s, t) => s + getTagWeight('t', t, 2.0), 0) +
    sourceMovie.genres.reduce((s, g) => s + getTagWeight('g', g, 1.5), 0) +
    sourceMovie.mood.reduce((s, m) => s + getTagWeight('m', m, 1.0), 0);

  const scoredMovies = pool.map(candidate => {
    // 1. Content Similarity: IDF-weighted tags (55%) + overview/metadata TF-IDF cosine (45%)
    const sharedThemes = candidate.themes.filter(t => sourceMovie.themes.includes(t));
    const sharedGenres = candidate.genres.filter(g => sourceMovie.genres.includes(g));
    const sharedMoods = candidate.mood.filter(m => sourceMovie.mood.includes(m));

    const sharedTagScore =
      sharedThemes.reduce((s, t) => s + getTagWeight('t', t, 2.0), 0) +
      sharedGenres.reduce((s, g) => s + getTagWeight('g', g, 1.5), 0) +
      sharedMoods.reduce((s, m) => s + getTagWeight('m', m, 1.0), 0);

    const idfTagScore = maxPossibleTagScore > 0 ? Math.min(1, sharedTagScore / maxPossibleTagScore) : 0;
    const tfidfCosine = computeCosineSimilarity(sourceVec, vectors.get(candidate.id));
    const contentScore = (idfTagScore * 0.55) + (tfidfCosine * 0.45);

    // 2. Collaborative / Quality Score: Normalized rating
    const ratingScore = candidate.rating ? (candidate.rating / 10) : 0.8;
    const collaborativeScore = ratingScore;

    // 3. Same Director & Shared Lead Cast Boost
    const sameDirector = Boolean(
      candidate.director &&
      sourceMovie.director &&
      candidate.director.trim().toLowerCase() === sourceMovie.director.trim().toLowerCase()
    );
    const sourceCastNames = new Set((sourceMovie.cast || []).slice(0, 6).map(c => c.name.trim().toLowerCase()));
    const sharedCast = (candidate.cast || [])
      .slice(0, 6)
      .filter(c => sourceCastNames.has(c.name.trim().toLowerCase()))
      .map(c => c.name.trim());
    const peopleBoost = (sameDirector ? 0.12 : 0) + Math.min(sharedCast.length * 0.05, 0.10);

    // 4. Release Era Proximity Bonus
    const yearDiff = (sourceMovie.year && candidate.year) ? Math.abs(candidate.year - sourceMovie.year) : 99;
    const eraBoost = yearDiff <= 5 ? 0.04 : (yearDiff <= 10 ? 0.02 : 0);

    // 5. Dynamic Neural Hybrid Score (clamped alpha between 0 and 1, final score capped at 100%)
    const effectiveAlpha = Math.max(0, Math.min(1, alpha));
    const similarityScore = (contentScore * effectiveAlpha) + (collaborativeScore * (1 - effectiveAlpha)) + peopleBoost + eraBoost;
    const matchScore = Math.min(99, Math.round(similarityScore * 100));

    // 6. Generate Explainable AI metadata ("Why this match?")
    let matchExplanation = '';
    const reasons: string[] = [];

    if (sameDirector) {
      reasons.push(`visionary direction by ${candidate.director}`);
    }
    if (sharedCast.length > 0) {
      reasons.push(`shared cast (${sharedCast.slice(0, 2).join(', ')})`);
    }
    if (sharedThemes.length > 0) {
      reasons.push(`narrative themes (${sharedThemes.slice(0, 2).join(', ')})`);
    }
    if (sharedGenres.length > 0) {
      reasons.push(`genre style (${sharedGenres.slice(0, 2).join(', ')})`);
    }
    if (sharedMoods.length > 0) {
      reasons.push(`pacing tone (${sharedMoods.slice(0, 2).join(', ')})`);
    }

    if (reasons.length > 0) {
      matchExplanation = `Recommended for ${reasons.join(' and ')}.`;
    } else {
      matchExplanation = `High global cinematic acclaim in ${candidate.language} cinema.`;
    }

    return {
      ...candidate,
      matchScore,
      matchPercentage: matchScore,
      matchExplanation,
      sharedThemes,
      sharedGenres,
      sharedMoods
    } as RecommendationMatch;
  });

  // Sort descending by calculated hybrid similarity score
  scoredMovies.sort((a, b) => b.matchScore - a.matchScore);

  // Apply diversity cap: avoid filling results with sequels from the same franchise or same director
  const getFranchiseKey = (title: string): string => {
    const cleaned = title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .split(/[:\-–]/)[0]
      .replace(/\b(part|chapter|vol|volume)\b.*$/i, '')
      .replace(/\b(\d+|ii|iii|iv|v)\b$/i, '')
      .trim();
    return cleaned.split(/\s+/).slice(0, 2).join(' ');
  };

  const diversified: RecommendationMatch[] = [];
  const deferred: RecommendationMatch[] = [];
  const franchiseCounts = new Map<string, number>();
  const directorCounts = new Map<string, number>();

  for (const movie of scoredMovies) {
    const fKey = getFranchiseKey(movie.title);
    const dKey = (movie.director || '').trim().toLowerCase();
    const fCount = franchiseCounts.get(fKey) || 0;
    const dCount = dKey ? (directorCounts.get(dKey) || 0) : 0;

    if (fCount < 2 && dCount < 2) {
      diversified.push(movie);
      franchiseCounts.set(fKey, fCount + 1);
      if (dKey) directorCounts.set(dKey, dCount + 1);
    } else {
      deferred.push(movie);
    }

    if (diversified.length >= limit) break;
  }

  // Fill remaining slots from deferred movies if needed so we always return up to `limit`
  if (diversified.length < limit) {
    diversified.push(...deferred.slice(0, limit - diversified.length));
  }

  return diversified;
}

/**
 * Searches the catalog across title, director, themes, genres, and language.
 */
export function searchMovies(query: string, limit: number = 6): Movie[] {
  if (!query || !query.trim()) return [];
  const q = query.toLowerCase().trim();

  const scored: { movie: Movie; score: number }[] = [];
  for (const m of MOVIES) {
    const title = m.title.toLowerCase();
    const words = title.split(/\s+/);
    let score = 0;

    if (title === q) score = 100;
    else if (title.startsWith(q)) score = 80;
    else if (words.some(w => w.startsWith(q))) score = 60;
    else if (q.length >= 2 && title.includes(q)) score = 40;
    else if (q.length >= 2) {
      if (m.director.toLowerCase().includes(q)) score = 25;
      else if (m.language.toLowerCase() === q || m.language.toLowerCase().startsWith(q)) score = 22;
      else if (m.genres.some(g => g.toLowerCase().includes(q))) score = 18;
      else if (q.length >= 3 && m.themes.some(t => t.toLowerCase().includes(q))) score = 12;
    }

    if (score > 0) {
      scored.push({ movie: m, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || (b.movie.rating ?? 0) - (a.movie.rating ?? 0));
  return scored.slice(0, limit).map(s => s.movie);
}

/**
 * Returns distinct themes across the catalog for DNA filtering.
 */
export function getAllThemes(): string[] {
  const set = new Set<string>();
  MOVIES.forEach(m => m.themes.forEach(t => set.add(t)));
  return Array.from(set).sort();
}

/**
 * Returns distinct moods across the catalog.
 */
export function getAllMoods(): string[] {
  const set = new Set<string>();
  MOVIES.forEach(m => m.mood.forEach(mo => set.add(mo)));
  return Array.from(set).sort();
}

export interface UserTasteSummary {
  likedCount: number;
  vaultCount: number;
  recommendations: RecommendationMatch[];
}

/**
 * Builds personalized recommendations by combining the user's Liked films
 * (localStorage reactions) and My Taste Vault (watchlist), while penalizing
 * disliked films.
 */
export function getPersonalizedRecommendations(
  watchlist: Movie[],
  limit: number = 6
): UserTasteSummary {
  const likedIds = new Set<string>();
  const dislikedIds = new Set<string>();

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('cinemind_reaction_')) continue;
      const id = k.slice('cinemind_reaction_'.length);
      const val = localStorage.getItem(k);
      if (val === 'like') likedIds.add(id);
      else if (val === 'dislike') dislikedIds.add(id);
    }
  } catch {
    // Ignore storage access errors
  }

  const vaultIds = new Set(watchlist.map(m => m.id));
  const seedMap = new Map<string, { movie: Movie; weight: number }>();

  watchlist.forEach(m => seedMap.set(m.id, { movie: m, weight: 1.0 }));
  likedIds.forEach(id => {
    const found = MOVIES.find(m => m.id === id);
    if (found) {
      const prev = seedMap.get(id)?.weight ?? 0;
      seedMap.set(id, { movie: found, weight: Math.max(prev, 1.25) });
    }
  });

  if (seedMap.size === 0) {
    return { likedCount: 0, vaultCount: watchlist.length, recommendations: [] };
  }

  const genreWeights = new Map<string, number>();
  const themeWeights = new Map<string, number>();
  const moodWeights = new Map<string, number>();
  const directorWeights = new Map<string, number>();
  const langWeights = new Map<string, number>();

  seedMap.forEach(({ movie, weight }) => {
    movie.genres.forEach(g => genreWeights.set(g, (genreWeights.get(g) ?? 0) + weight * 3));
    movie.themes.forEach(t => themeWeights.set(t, (themeWeights.get(t) ?? 0) + weight * 2));
    movie.mood.forEach(mo => moodWeights.set(mo, (moodWeights.get(mo) ?? 0) + weight * 2));
    if (movie.director && movie.director !== 'Featured Release') {
      directorWeights.set(movie.director, (directorWeights.get(movie.director) ?? 0) + weight * 4);
    }
    langWeights.set(movie.language, (langWeights.get(movie.language) ?? 0) + weight * 1.5);
  });

  // Penalize genres/themes of explicitly disliked movies
  dislikedIds.forEach(id => {
    const dm = MOVIES.find(m => m.id === id);
    if (!dm) return;
    dm.genres.forEach(g => genreWeights.set(g, (genreWeights.get(g) ?? 0) - 1.5));
    dm.themes.forEach(t => themeWeights.set(t, (themeWeights.get(t) ?? 0) - 1.0));
  });

  const maxPossible =
    Array.from(genreWeights.values()).filter(v => v > 0).slice(0, 3).reduce((a, b) => a + b, 0) +
    Array.from(themeWeights.values()).filter(v => v > 0).slice(0, 3).reduce((a, b) => a + b, 0) +
    Array.from(moodWeights.values()).filter(v => v > 0).slice(0, 2).reduce((a, b) => a + b, 0) || 10;

  const scored: RecommendationMatch[] = [];

  for (const candidate of MOVIES) {
    if (seedMap.has(candidate.id) || vaultIds.has(candidate.id) || dislikedIds.has(candidate.id)) {
      continue;
    }

    let raw = 0;
    const matchedGenres: string[] = [];
    const matchedThemes: string[] = [];
    const matchedMoods: string[] = [];

    candidate.genres.forEach(g => {
      const w = genreWeights.get(g) ?? 0;
      if (w > 0) {
        raw += w;
        matchedGenres.push(g);
      } else if (w < 0) {
        raw += w;
      }
    });

    candidate.themes.forEach(t => {
      const w = themeWeights.get(t) ?? 0;
      if (w > 0) {
        raw += w;
        matchedThemes.push(t);
      }
    });

    candidate.mood.forEach(mo => {
      const w = moodWeights.get(mo) ?? 0;
      if (w > 0) {
        raw += w;
        matchedMoods.push(mo);
      }
    });

    const dirBonus = directorWeights.get(candidate.director) ?? 0;
    if (dirBonus > 0) raw += dirBonus;

    const langBonus = langWeights.get(candidate.language) ?? 0;
    if (langBonus > 0) raw += langBonus;

    if (raw <= 0 || (matchedGenres.length === 0 && matchedThemes.length === 0 && dirBonus <= 0)) {
      continue;
    }

    const ratingBoost = ((candidate.rating ?? 7.5) - 6.0) * 0.4;
    const pct = Math.min(98, Math.max(72, Math.round(70 + (raw / maxPossible) * 26 + ratingBoost)));

    const reasonParts: string[] = [];
    if (dirBonus > 0) reasonParts.push(`Dir. ${candidate.director}`);
    if (matchedGenres.length > 0) reasonParts.push(matchedGenres.slice(0, 2).join(' & '));

    scored.push({
      ...candidate,
      matchScore: raw + ratingBoost,
      matchPercentage: pct,
      sharedGenres: matchedGenres,
      sharedThemes: matchedThemes,
      sharedMoods: matchedMoods,
      matchExplanation: `Matches your Likes & Vault${reasonParts.length ? ` • ${reasonParts.join(' • ')}` : ''}`,
    });
  }

  scored.sort((a, b) => b.matchScore - a.matchScore || (b.rating ?? 0) - (a.rating ?? 0));

  return {
    likedCount: likedIds.size,
    vaultCount: watchlist.length,
    recommendations: scored.slice(0, limit),
  };
}
