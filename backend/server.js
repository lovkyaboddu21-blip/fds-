/**
 * CineMatch AI: Spatial Cinema Engine - Pure Node.js & Express Architecture
 * Runs 100% on Node.js + Express with In-Memory JSON Indexing (Zero Python or .pkl runtime).
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const DEFAULT_PORT = Number(process.env.PORT) || 3000;
const EXPLICIT_PORT = Boolean(process.env.PORT);
const MAX_PORT_ATTEMPTS = 15;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// -----------------------------------------------------------------------------
// 1. In-Memory Cinema Database Load
// -----------------------------------------------------------------------------
const DB_PATH = path.join(__dirname, 'database', 'cinema_db.json');
let cinemaDb = null;
const movieMap = new Map();
const userWatchlists = new Map(); // userId -> Set(movieId)
const groupRooms = new Map();     // roomCode -> { code, members, votes, movies }

function loadCinemaDatabase() {
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    cinemaDb = JSON.parse(raw);
    movieMap.clear();

    cinemaDb.movies.forEach(m => {
      movieMap.set(m.id, m);
    });

    console.log(`[SUCCESS] Loaded CineMatch 3D Spatial Database:`);
    console.log(`          - ${cinemaDb.movies.length} Masterwork Film Monoliths`);
    console.log(`          - ${cinemaDb.personas.length} Cinephile Persona Vectors`);
    console.log(`          - Engine: Pure Node.js V8 (Sub-10ms in-memory queries)`);
  } catch (err) {
    console.error('[ERROR] Failed to load cinema_db.json:', err);
  }
}

loadCinemaDatabase();

// Helper: Vector Dot & Norm
function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0.5;
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0.5;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// -----------------------------------------------------------------------------
// 2. REST Endpoints
// -----------------------------------------------------------------------------

// Health Check Endpoint: GET /api/health
app.get('/api/health', async (req, res) => {
  const dbReady = Boolean(cinemaDb && Array.isArray(cinemaDb.movies) && cinemaDb.movies.length > 0);
  const tmdbConfigured = Boolean(getTmdbApiKey());
  let tmdbReachable = null;

  if (req.query.checkTmdb === 'true' && tmdbConfigured) {
    try {
      const cfg = await fetchJsonWithRetry(
        `https://api.themoviedb.org/3/configuration?api_key=${encodeURIComponent(getTmdbApiKey())}`,
        2
      );
      tmdbReachable = Boolean(cfg && cfg.images);
    } catch {
      tmdbReachable = false;
    }
  }

  return res.status(dbReady ? 200 : 503).json({
    status: dbReady ? 'ok' : 'degraded',
    uptime_seconds: Math.round(process.uptime()),
    movies_loaded: dbReady ? cinemaDb.movies.length : 0,
    personas_loaded: dbReady && Array.isArray(cinemaDb.personas) ? cinemaDb.personas.length : 0,
    tmdb_configured: tmdbConfigured,
    ...(tmdbReachable !== null ? { tmdb_reachable: tmdbReachable } : {}),
    timestamp: new Date().toISOString()
  });
});

// Guard database-dependent JSON API routes when cinemaDb failed to load
app.use('/api', (req, res, next) => {
  if (req.path === '/health' || req.path === '/tmdb-search' || req.path === '/credits' || req.path === '/trailer') {
    return next();
  }
  if (!cinemaDb || !Array.isArray(cinemaDb.movies)) {
    return res.status(503).json({ status: 'error', error: 'Cinema database is not loaded' });
  }
  return next();
});

// GET /api/movies: Fast catalog search for autocomplete
app.get('/api/movies', (req, res) => {
  const query = (req.query.q || '').toLowerCase().trim();
  const limit = parseInt(req.query.limit || '100', 10);

  let results = cinemaDb.movies;
  if (query) {
    results = cinemaDb.movies.filter(m => 
      m.title.toLowerCase().includes(query) ||
      (m.director && m.director.toLowerCase().includes(query)) ||
      (m.top_cast && m.top_cast.some(actor => actor.toLowerCase().includes(query)))
    );
  }

  return res.json({
    status: 'success',
    count: results.length,
    data: results.slice(0, limit)
  });
});

// GET /api/personas: 10 Cinephile VIP Personas
app.get('/api/personas', (req, res) => {
  return res.json({
    status: 'success',
    personas: cinemaDb.personas
  });
});

// 1. GET /api/discover: Human Vibe Presets + Runtime Filtering + Hybrid Recs
app.get('/api/discover', (req, res) => {
  const t0 = process.hrtime();
  const anchorId = parseInt(req.query.movieId || '155', 10); // Default: The Dark Knight
  const userId = req.query.userId || '12';
  const vibe = (req.query.vibe || 'all').toLowerCase();
  const maxRuntime = parseInt(req.query.maxRuntime || '0', 10);
  const parsedAlpha = parseFloat(req.query.alpha);
  const alpha = Number.isFinite(parsedAlpha) ? Math.max(0, Math.min(1, parsedAlpha)) : 0.55;

  const anchor = movieMap.get(anchorId) || cinemaDb.movies[0];
  const userCollab = (cinemaDb.collaborative_profiles && cinemaDb.collaborative_profiles[String(userId)]) || {};

  const candidates = [];

  for (const cand of cinemaDb.movies) {
    if (cand.id === anchor.id) continue;

    // Runtime filter
    if (maxRuntime > 0 && cand.runtime > maxRuntime) continue;

    // Human Vibe Presets
    const gStr = (cand.genres || []).join(' ').toLowerCase();
    const oStr = (cand.overview || '').toLowerCase();
    const kStr = (cand.keywords || []).join(' ').toLowerCase();
    const fullText = `${gStr} ${oStr} ${kStr}`;

    if (vibe === 'brain_twister') {
      // Mind-bending, Sci-Fi, Mystery, high complexity
      if (!fullText.includes('science fiction') && !fullText.includes('mystery') && !fullText.includes('dream') && !fullText.includes('subconscious') && !cand.title.includes('Memento') && !cand.title.includes('Prestige')) {
        continue;
      }
    } else if (vibe === 'sunday_comfort') {
      // Warm, uplifting, drama, animation
      if (!fullText.includes('drama') && !fullText.includes('animation') && !fullText.includes('family') && !cand.title.includes('Forrest Gump') && !cand.title.includes('Toy Story') && !cand.title.includes('Spirited Away')) {
        continue;
      }
    } else if (vibe === 'adrenaline') {
      // High-octane action, thrillers
      if (!fullText.includes('action') && !fullText.includes('adventure') && !fullText.includes('thriller') && !fullText.includes('crime')) {
        continue;
      }
    } else if (vibe === 'hidden_gem') {
      // High rating >= 7.8, cult / auteur status
      if (cand.vote_average < 7.8) continue;
    }

    // 1. Content Neighbor Cosine
    const neighbor = (anchor.top_neighbors || []).find(n => n.id === cand.id);
    const contentScore = neighbor ? neighbor.similarity : 0.50;

    // 2. Collaborative Score
    let cfScore = userCollab[String(cand.id)];
    if (cfScore === undefined) {
      cfScore = 0.65;
    }

    // 3. Hybrid Score
    const hybridScore = (alpha * contentScore) + ((1.0 - alpha) * cfScore);
    const matchPct = Math.round(hybridScore * 100);

    // 4. Explainable Match Reason
    const isSameDirector = anchor.director && anchor.director === cand.director;
    const sharedGenres = (anchor.genres || []).filter(g => (cand.genres || []).includes(g));
    const sharedCast = (anchor.top_cast || []).filter(c => (cand.top_cast || []).includes(c));

    let matchReason = `Shares ${sharedGenres.slice(0, 2).join(' & ')} cinematic DNA`;
    if (isSameDirector) {
      matchReason = `Auteur Kinship: Directed by ${anchor.director}`;
    } else if (sharedCast.length > 0) {
      matchReason = `Star Link: Features ${sharedCast[0]}`;
    }

    candidates.push({
      ...cand,
      match_score: matchPct,
      match_reason: matchReason,
      shared_genres: sharedGenres,
      shared_cast: sharedCast,
      raw_score: hybridScore
    });
  }

  candidates.sort((a, b) => b.raw_score - a.raw_score);

  const diff = process.hrtime(t0);
  const latencyMs = (diff[0] * 1000 + diff[1] / 1000000).toFixed(2);

  return res.json({
    status: 'success',
    latency_ms: parseFloat(latencyMs),
    anchor,
    vibe,
    maxRuntime,
    count: candidates.length,
    recommendations: candidates.slice(0, 15)
  });
});

// 2. POST /api/scene-finder: Natural-Language "Scene-to-Movie" AI Search
app.post('/api/scene-finder', (req, res) => {
  const query = ((req.body && req.body.query) || '').toLowerCase().trim();
  if (!query) {
    return res.json({ status: 'success', matches: cinemaDb.movies.slice(0, 6) });
  }

  const queryTokens = query.split(/\s+/).filter(t => t.length > 2);

  const scored = cinemaDb.movies.map(m => {
    let score = 0;
    const matchedTokens = [];

    const overview = (m.overview || '').toLowerCase();
    const keywords = (m.keywords || []).map(k => k.toLowerCase()).join(' ');
    const genres = (m.genres || []).map(g => g.toLowerCase()).join(' ');
    const director = (m.director || '').toLowerCase();
    const cast = (m.top_cast || []).map(c => c.toLowerCase()).join(' ');

    queryTokens.forEach(t => {
      if (overview.includes(t)) { score += 4; matchedTokens.push(t); }
      if (keywords.includes(t)) { score += 6; matchedTokens.push(t); }
      if (genres.includes(t)) { score += 3; matchedTokens.push(t); }
      if (director.includes(t)) { score += 8; matchedTokens.push(t); }
      if (cast.includes(t)) { score += 5; matchedTokens.push(t); }
      if (m.title.toLowerCase().includes(t)) { score += 10; matchedTokens.push(t); }
    });

    return {
      ...m,
      scene_score: score,
      matched_keywords: Array.from(new Set(matchedTokens))
    };
  });

  scored.sort((a, b) => b.scene_score - a.scene_score);

  return res.json({
    status: 'success',
    query,
    count: scored.length,
    matches: scored.slice(0, 8)
  });
});

// 3. GET /api/mashup: Movie Mashup 2-Movie Midpoint Blender
app.get('/api/mashup', (req, res) => {
  const idA = parseInt(req.query.movieA || '27205', 10); // Inception
  const idB = parseInt(req.query.movieB || '238', 10);   // The Godfather

  const movieA = movieMap.get(idA) || cinemaDb.movies[0];
  const movieB = movieMap.get(idB) || cinemaDb.movies[1];

  const vecA = movieA.latent_vector || [];
  const vecB = movieB.latent_vector || [];
  const dim = Math.min(vecA.length, vecB.length, 15);

  // Compute Midpoint Vector
  const midVec = [];
  for (let i = 0; i < dim; i++) {
    midVec[i] = ((vecA[i] || 0) + (vecB[i] || 0)) / 2.0;
  }

  const results = [];
  for (const m of cinemaDb.movies) {
    if (m.id === movieA.id || m.id === movieB.id) continue;
    const sim = cosineSimilarity(midVec, m.latent_vector || []);
    const matchPct = Math.round(Math.max(50, Math.min(99, ((sim + 1) / 2) * 100)));

    const sharedA = (movieA.genres || []).filter(g => (m.genres || []).includes(g));
    const sharedB = (movieB.genres || []).filter(g => (m.genres || []).includes(g));
    const unionGenres = Array.from(new Set([...sharedA, ...sharedB]));

    results.push({
      ...m,
      blend_score: matchPct,
      raw_sim: sim,
      dna_tags: unionGenres,
      synthesis_reason: `Harmonizes the conceptual tension of ${movieA.title} with the dramatic power of ${movieB.title}`
    });
  }

  results.sort((a, b) => b.raw_sim - a.raw_sim);

  return res.json({
    status: 'success',
    movieA: { id: movieA.id, title: movieA.title, poster_path: movieA.poster_path, year: movieA.year },
    movieB: { id: movieB.id, title: movieB.title, poster_path: movieB.poster_path, year: movieB.year },
    blended_bridges: results.slice(0, 4)
  });
});

// 4. GET /api/six-degrees: Interactive Pathfinder
app.get('/api/six-degrees', (req, res) => {
  const fromId = parseInt(req.query.movieId || '155', 10);
  const targetId = parseInt(req.query.targetId || '238', 10);

  const startMovie = movieMap.get(fromId) || cinemaDb.movies[0];
  const targetMovie = movieMap.get(targetId) || cinemaDb.movies[1];

  // Helper to test if two movies share an edge
  function getEdgeInfo(m1, m2) {
    if (m1.id === m2.id) return null;
    if (m1.director && m1.director === m2.director) {
      return { type: 'DIRECTOR', desc: `Both directed by ${m1.director}` };
    }
    const sharedCast = (m1.top_cast || []).filter(c => (m2.top_cast || []).includes(c));
    if (sharedCast.length > 0) {
      return { type: 'ACTOR', desc: `Shared Lead Actor: ${sharedCast.join(', ')}` };
    }
    const neighbor = (m1.top_neighbors || []).find(n => n.id === m2.id);
    if (neighbor && neighbor.similarity > 0.35) {
      return { type: 'THEMATIC', desc: `Thematic & Narrative Kinship (${Math.round(neighbor.similarity * 100)}% match)` };
    }
    return null;
  }

  // BFS
  const queue = [{ movie: startMovie, path: [{ movie: startMovie, link: null }] }];
  const visited = new Set([startMovie.id]);
  let foundPath = null;

  while (queue.length > 0) {
    const current = queue.shift();
    if (current.movie.id === targetMovie.id) {
      foundPath = current.path;
      break;
    }

    for (const cand of cinemaDb.movies) {
      if (visited.has(cand.id)) continue;
      const edge = getEdgeInfo(current.movie, cand);
      if (edge) {
        visited.add(cand.id);
        const newPath = [...current.path, { movie: cand, link: edge.desc, linkType: edge.type }];
        queue.push({ movie: cand, path: newPath });
        if (cand.id === targetMovie.id) {
          foundPath = newPath;
          break;
        }
      }
    }
    if (foundPath) break;
  }

  if (!foundPath) {
    foundPath = [
      { movie: startMovie, link: null },
      { movie: targetMovie, link: `Cinematic Golden Bridge (${Math.round((targetMovie.vote_average/10)*85)}% alignment)` }
    ];
  }

  return res.json({
    status: 'success',
    hops_count: foundPath.length - 1,
    start: startMovie.title,
    target: targetMovie.title,
    path: foundPath.map(step => ({
      id: step.movie.id,
      title: step.movie.title,
      year: step.movie.year,
      poster_path: step.movie.poster_path,
      director: step.movie.director,
      vote_average: step.movie.vote_average,
      link: step.link,
      linkType: step.linkType || 'INITIAL'
    }))
  });
});

// 5. POST /api/group-room: 4-Digit Live Group Swipe Room & Consensus Solver
app.post('/api/group-room', (req, res) => {
  const { action, code, userId, movieId, vote } = req.body || {};

  if (action === 'create') {
    // Generate 4-digit room code
    const roomCode = String(Math.floor(1000 + Math.random() * 9000));
    // Curate 5 diverse masterwork candidates
    const shuffled = [...cinemaDb.movies].sort(() => 0.5 - Math.random()).slice(0, 5);
    
    groupRooms.set(roomCode, {
      code: roomCode,
      members: ['You (Host)', 'Alex (Sci-Fi)', 'Sarah (Crime)'],
      movies: shuffled,
      votes: {} // movieId -> { yes: count, total: count }
    });

    return res.json({
      status: 'success',
      action: 'created',
      code: roomCode,
      members: ['You (Host)', 'Alex (Sci-Fi)', 'Sarah (Crime)'],
      movies: shuffled
    });
  }

  if (action === 'swipe') {
    const room = groupRooms.get(code);
    if (!room) {
      return res.status(404).json({ status: 'error', error: 'Room not found' });
    }
    if (movieId === undefined || movieId === null || movieId === '') {
      return res.status(400).json({ status: 'error', error: 'Missing movieId' });
    }

    const voteKey = String(movieId);
    if (!room.votes[voteKey]) room.votes[voteKey] = { yes: 0, total: 0 };
    room.votes[voteKey].total += 1;
    if (vote === 'yes') room.votes[voteKey].yes += 1;

    return res.json({ status: 'success', recorded: true });
  }

  if (action === 'resolve' || action === 'join') {
    const room = groupRooms.get(code) || {
      code: code || '7842',
      members: ['You (Host)', 'Alex (Sci-Fi)', 'Sarah (Crime)'],
      movies: cinemaDb.movies.slice(0, 5),
      votes: {}
    };

    const votes = room.votes || {};
    const scoredCandidates = [...room.movies].sort((a, b) => {
      const va = votes[String(a.id)] || { yes: 0, total: 0 };
      const vb = votes[String(b.id)] || { yes: 0, total: 0 };
      const ratioA = va.total > 0 ? va.yes / va.total : -1;
      const ratioB = vb.total > 0 ? vb.yes / vb.total : -1;
      if (ratioB !== ratioA) return ratioB - ratioA;
      if (vb.yes !== va.yes) return vb.yes - va.yes;
      return (b.vote_average || 0) - (a.vote_average || 0);
    });

    const winner = scoredCandidates[0];
    const winnerVotes = votes[String(winner.id)];
    const consensusScore = winnerVotes && winnerVotes.total > 0
      ? Math.round((winnerVotes.yes / winnerVotes.total) * 100)
      : Math.min(99, Math.round(((winner.vote_average || 8.0) / 10) * 100 + 8));
    const harmonyIndex = winnerVotes && winnerVotes.total > 0 ? consensusScore : 94;

    return res.json({
      status: 'success',
      code: room.code,
      members: room.members,
      winner: {
        id: winner.id,
        title: winner.title,
        year: winner.year,
        director: winner.director,
        runtime: winner.runtime,
        vote_average: winner.vote_average,
        poster_path: winner.poster_path,
        overview: winner.overview,
        consensus_score: consensusScore,
        harmony_index: harmonyIndex,
        agreement_quote: "100% Group Match! Highest mutual enjoyment index across all attendees."
      },
      candidates: scoredCandidates
    });
  }

  return res.status(400).json({ status: 'error', error: 'Invalid or missing action (expected create, swipe, join, or resolve)' });
});

// 6. POST /api/watchlist & GET /api/watchlist & GET /api/cinephile-wrapped
app.post('/api/watchlist', (req, res) => {
  const { userId = '12', movieId } = req.body || {};
  if (movieId === undefined || movieId === null || movieId === '') {
    return res.status(400).json({ status: 'error', error: 'Missing movieId' });
  }

  const numericId = Number(movieId);
  const normalizedId = Number.isFinite(numericId) && movieMap.has(numericId) ? numericId : movieId;
  if (!movieMap.has(normalizedId)) {
    return res.status(404).json({ status: 'error', error: 'Movie not found in catalog' });
  }

  const userKey = String(userId);
  if (!userWatchlists.has(userKey)) userWatchlists.set(userKey, new Set());
  const list = userWatchlists.get(userKey);

  let isSaved = false;
  if (list.has(normalizedId)) {
    list.delete(normalizedId);
    isSaved = false;
  } else {
    list.add(normalizedId);
    isSaved = true;
  }

  return res.json({ status: 'success', is_saved: isSaved, count: list.size });
});

app.get('/api/watchlist', (req, res) => {
  const userKey = String(req.query.userId || '12');
  const list = userWatchlists.get(userKey) || new Set();
  const saved = Array.from(list).map(id => movieMap.get(id)).filter(Boolean);
  return res.json({ status: 'success', data: saved, count: saved.length });
});

app.get('/api/cinephile-wrapped', (req, res) => {
  const userId = req.query.userId || '12';
  const persona = cinemaDb.personas.find(p => String(p.id) === String(userId)) || cinemaDb.personas[0];
  const list = userWatchlists.get(userId) || new Set();

  return res.json({
    status: 'success',
    wrapped: {
      userId: persona.id,
      name: persona.name,
      archetype: persona.archetype,
      bio: persona.bio,
      top_director: persona.favorite_directors[0],
      favorite_era: "2000s Neo-Cinema Renaissance",
      compatibility_score: 94,
      taste_breakdown: {
        sci_fi_pct: 38,
        crime_noir_pct: 32,
        psychological_pct: 20,
        spectacle_pct: 10
      },
      saved_films_count: list.size,
      vip_tier: "Obsidian Gold VIP Cinephile"
    }
  });
});

const trailerCache = new Map();
const providersCache = new Map();

function getTmdbApiKey() {
  if (process.env.TMDB_API_KEY) return process.env.TMDB_API_KEY.trim();
  try {
    const envPath = path.join(__dirname, '.env');
    if (fs.existsSync(envPath)) {
      const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
      for (const line of lines) {
        const m = line.match(/^\s*TMDB_API_KEY\s*=\s*(.+)\s*$/);
        if (m) return m[1].replace(/^['"]|['"]$/g, '').trim();
      }
    }
  } catch (_) {}
  return '';
}

async function fetchJsonWithRetry(url, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (r.status === 429 || r.status >= 500) {
        if (i === retries - 1) return null;
        await new Promise(resolve => setTimeout(resolve, 350 * (i + 1)));
        continue;
      }
      if (!r.ok) return null;
      return await r.json();
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise(resolve => setTimeout(resolve, 250 * (i + 1)));
    }
  }
  return null;
}

const TMDB_GENRE_MAP = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
  99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History',
  27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi',
  53: 'Thriller', 10752: 'War', 37: 'Western'
};
const TMDB_LANG_MAP = {
  te: 'Telugu', hi: 'Hindi', ta: 'Tamil', ml: 'Malayalam', en: 'English'
};
const tmdbSearchCache = new Map();

// GET /api/tmdb-search?q=...
app.get('/api/tmdb-search', async (req, res) => {
  const apiKey = getTmdbApiKey();
  const q = String(req.query.q || '').trim();
  if (!apiKey || q.length < 2) {
    return res.json({ status: 'ok', results: [] });
  }
  const cacheKey = q.toLowerCase();
  if (tmdbSearchCache.has(cacheKey)) {
    return res.json({ status: 'ok', results: tmdbSearchCache.get(cacheKey) });
  }
  try {
    const searchUrl = `https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(apiKey)}&query=${encodeURIComponent(q)}&include_adult=false`;
    const data = await fetchJsonWithRetry(searchUrl);
    const raw = Array.isArray(data?.results) ? data.results.slice(0, 10) : [];
    const results = raw
      .filter(r => r.title && (r.poster_path || r.backdrop_path))
      .map(r => {
        const genres = (r.genre_ids || []).map(id => TMDB_GENRE_MAP[id]).filter(Boolean);
        const safeGenres = genres.length > 0 ? genres : ['Drama'];
        const lang = TMDB_LANG_MAP[r.original_language] || 'English';
        const year = r.release_date ? parseInt(r.release_date.slice(0, 4), 10) : new Date().getFullYear();
        const votes = r.vote_count ? (r.vote_count >= 1000 ? `${(r.vote_count / 1000).toFixed(1)}k` : String(r.vote_count)) : '1.2k';
        return {
          id: `tmdb-${r.id}`,
          tmdbId: r.id,
          title: r.title,
          year: Number.isFinite(year) ? year : 2025,
          language: lang,
          runtime: '2h 15m',
          director: 'TMDB Live',
          genres: safeGenres,
          themes: safeGenres.map(g => g.toLowerCase()),
          mood: safeGenres.includes('Action') ? ['Adrenaline', 'Gritty'] : safeGenres.includes('Sci-Fi') || safeGenres.includes('Mystery') ? ['Cerebral', 'Tension-Filled'] : ['Heartfelt'],
          overview: r.overview || `${r.title} (${year || 'New'})`,
          poster: r.poster_path ? `https://image.tmdb.org/t/p/w500${r.poster_path}` : `https://image.tmdb.org/t/p/w500${r.backdrop_path}`,
          backdrop: r.backdrop_path ? `https://image.tmdb.org/t/p/w1280${r.backdrop_path}` : `https://image.tmdb.org/t/p/w1280${r.poster_path}`,
          rating: r.vote_average ? Number(r.vote_average.toFixed(1)) : 7.8,
          voteCount: votes,
          colorAccent: '#E75A3C'
        };
      });
    tmdbSearchCache.set(cacheKey, results);
    return res.json({ status: 'ok', results });
  } catch (err) {
    return res.status(500).json({ status: 'error', results: [] });
  }
});

const creditsCache = new Map();

/**
 * Resolves a TMDB numeric movie ID from either a provided tmdbId or title+year search.
 */
async function resolveTmdbMovieId(apiKey, rawTmdbId, title, year) {
  let tmdbId = rawTmdbId ? String(rawTmdbId).trim() : '';
  if (!tmdbId && title) {
    const searchUrl = `https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(apiKey)}&query=${encodeURIComponent(title)}${year ? `&year=${encodeURIComponent(year)}` : ''}`;
    const sData = await fetchJsonWithRetry(searchUrl);
    if (sData?.results?.[0]?.id) {
      tmdbId = String(sData.results[0].id);
    }
  }
  return tmdbId;
}

// GET /api/credits?tmdbId=...&title=...&year=...
app.get('/api/credits', async (req, res) => {
  const apiKey = getTmdbApiKey();
  if (!apiKey) {
    return res.json({ status: 'missing_key', cast: [], director: null });
  }

  const rawTmdbId = req.query.tmdbId ? String(req.query.tmdbId).trim() : '';
  const title = req.query.title ? String(req.query.title).trim() : '';
  const year = req.query.year ? String(req.query.year).trim() : '';
  const cacheKey = rawTmdbId || `${title}::${year}`;

  if (creditsCache.has(cacheKey)) {
    return res.json({ status: 'ok', ...creditsCache.get(cacheKey) });
  }

  try {
    const tmdbId = await resolveTmdbMovieId(apiKey, rawTmdbId, title, year);
    if (!tmdbId) {
      return res.json({ status: 'not_found', cast: [], director: null });
    }

    const creditsUrl = `https://api.themoviedb.org/3/movie/${encodeURIComponent(tmdbId)}/credits?api_key=${encodeURIComponent(apiKey)}`;
    const cData = await fetchJsonWithRetry(creditsUrl);
    const rawCast = Array.isArray(cData?.cast) ? cData.cast : [];
    const seenActors = new Set();
    const cast = [...rawCast]
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
      .filter(c => {
        const name = (c.name || '').trim();
        if (!name || seenActors.has(name)) return false;
        seenActors.add(name);
        return true;
      })
      .slice(0, 6)
      .map(c => ({
        name: c.name.trim(),
        character: c.character || undefined,
        avatar: c.profile_path ? `https://image.tmdb.org/t/p/w185${c.profile_path}` : undefined
      }));

    const rawCrew = Array.isArray(cData?.crew) ? cData.crew : [];
    const directors = [...new Set(rawCrew.filter(c => c.job === 'Director' && c.name).map(c => c.name))];
    const payload = { cast, director: directors.slice(0, 2).join(', ') || null };

    creditsCache.set(cacheKey, payload);
    return res.json({ status: 'ok', ...payload });
  } catch (err) {
    return res.status(500).json({ status: 'error', cast: [], director: null });
  }
});

async function fetchYoutubeTrailerIdFallback(title, year) {
  if (!title) return null;
  try {
    const q = encodeURIComponent(`${title} ${year || ''} official trailer`.trim());
    const res = await fetch(`https://www.youtube.com/results?search_query=${q}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9'
      },
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
    return match ? match[1] : null;
  } catch (_) {
    return null;
  }
}

// GET /api/trailer?tmdbId=...&title=...&year=...
app.get('/api/trailer', async (req, res) => {
  const apiKey = getTmdbApiKey();
  const rawTmdbId = req.query.tmdbId ? String(req.query.tmdbId).trim() : '';
  const title = req.query.title ? String(req.query.title).trim() : '';
  const year = req.query.year ? String(req.query.year).trim() : '';
  const cacheKey = rawTmdbId || `${title}::${year}`;

  if (trailerCache.has(cacheKey)) {
    const cached = trailerCache.get(cacheKey);
    return res.json({ status: 'ok', youtubeId: cached, trailerUrl: cached ? `https://www.youtube.com/watch?v=${cached}` : null });
  }

  let youtubeId = null;

  // 1. Try TMDB first if configured (short 1-retry timeout so blocked networks fall back fast)
  if (apiKey) {
    try {
      const tmdbId = await resolveTmdbMovieId(apiKey, rawTmdbId, title, year);
      if (tmdbId) {
        const vidUrl = `https://api.themoviedb.org/3/movie/${encodeURIComponent(tmdbId)}/videos?api_key=${encodeURIComponent(apiKey)}`;
        const vData = await fetchJsonWithRetry(vidUrl, 1);
        const videos = Array.isArray(vData?.results) ? vData.results : [];
        const ytVideos = videos.filter(v => v.site === 'YouTube' && v.key);
        const nonTrailerRe = /\b(full\s*movie|dialogue|scene|clip|song|jukebox|making|behind\s*the\s*scenes|interview|review|reaction)\b/i;
        const trailersOnly = ytVideos.filter(
          v => (v.type === 'Trailer' || v.type === 'Teaser') && !nonTrailerRe.test(v.name || '')
        );
        const best =
          trailersOnly.find(v => v.type === 'Trailer' && v.official && /official\s*trailer/i.test(v.name || '')) ||
          trailersOnly.find(v => v.type === 'Trailer' && v.official) ||
          trailersOnly.find(v => v.type === 'Trailer') ||
          trailersOnly.find(v => v.type === 'Teaser' && v.official) ||
          trailersOnly.find(v => v.type === 'Teaser') ||
          null;
        youtubeId = best ? best.key : null;
      }
    } catch (_) {
      // Fall through to YouTube search fallback
    }
  }

  // 2. Fallback: direct YouTube search (works even when TMDB is blocked/unreachable)
  if (!youtubeId) {
    youtubeId = await fetchYoutubeTrailerIdFallback(title, year);
  }

  if (youtubeId) {
    trailerCache.set(cacheKey, youtubeId);
    return res.json({
      status: 'ok',
      youtubeId,
      trailerUrl: `https://www.youtube.com/watch?v=${youtubeId}`
    });
  }

  return res.json({ status: 'not_found', youtubeId: null, trailerUrl: null });
});

async function fetchJustWatchProviders(title, year, region = 'IN') {
  if (!title) return null;
  const cleanTitle = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const query = `
    query GetWatchProviders($country: Country!, $searchQuery: String!) {
      popularTitles(country: $country, first: 5, filter: { searchQuery: $searchQuery, objectTypes: [MOVIE] }) {
        edges {
          node {
            content(country: $country, language: en) {
              title
              fullPath
              originalReleaseYear
            }
            offers(country: $country, platform: WEB) {
              monetizationType
              standardWebURL
              package {
                packageId
                clearName
                shortName
                icon(profile: S100, format: JPG)
              }
            }
          }
        }
      }
    }
  `;

  const res = await fetch('https://apis.justwatch.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query,
      variables: { country: region, searchQuery: cleanTitle }
    }),
    signal: AbortSignal.timeout(6000)
  });
  if (!res.ok) return null;
  const json = await res.json();
  const edges = json?.data?.popularTitles?.edges || [];
  if (edges.length === 0) return null;

  const targetTitle = cleanTitle.toLowerCase();
  const targetYear = Number(year) || 0;

  // Pick the best matching movie by title + release year (reject unrelated remakes > 2 years apart, prefer entries that actually have offers)
  let bestNode = null;
  let bestScore = -1;
  for (const edge of edges) {
    const node = edge?.node;
    const content = node?.content;
    if (!content) continue;
    const nodeOffers = Array.isArray(node.offers) ? node.offers : [];
    if (nodeOffers.length === 0) continue;
    const nodeTitle = (content.title || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
    const nodeYear = Number(content.originalReleaseYear) || 0;
    if (targetYear && nodeYear && Math.abs(nodeYear - targetYear) > 2) continue;
    let score = 0;
    if (nodeTitle === targetTitle) score += 100;
    else if (nodeTitle.includes(targetTitle) || targetTitle.includes(nodeTitle)) score += 50;
    if (targetYear && nodeYear) {
      const diff = Math.abs(nodeYear - targetYear);
      if (diff === 0) score += 40;
      else if (diff === 1) score += 20;
    }
    if (score > bestScore) {
      bestScore = score;
      bestNode = node;
    }
  }
  if (!bestNode) return null;

  const offers = Array.isArray(bestNode?.offers) ? bestNode.offers : [];
  const flatrate = [];
  const free = [];
  const rent = [];
  const buy = [];

  const pushUnique = (arr, seen, offer) => {
    const pkg = offer?.package;
    const id = pkg?.packageId;
    const name = pkg?.clearName;
    const url = offer?.standardWebURL;
    if (!id || !name || !url || seen.has(id)) return;
    seen.add(id);
    arr.push({
      id,
      name,
      logo: pkg.icon ? `https://images.justwatch.com${pkg.icon}` : null,
      url
    });
  };

  const seenFlat = new Set();
  const seenFree = new Set();
  const seenRent = new Set();
  const seenBuy = new Set();

  for (const offer of offers) {
    const type = offer?.monetizationType;
    if (type === 'FLATRATE') pushUnique(flatrate, seenFlat, offer);
    else if (type === 'FREE' || type === 'ADS') pushUnique(free, seenFree, offer);
    else if (type === 'RENT') pushUnique(rent, seenRent, offer);
    else if (type === 'BUY') pushUnique(buy, seenBuy, offer);
  }

  if (flatrate.length === 0 && free.length === 0 && rent.length === 0 && buy.length === 0) {
    return null;
  }

  const fullPath = bestNode?.content?.fullPath;
  return {
    region,
    source: 'justwatch',
    link: fullPath ? `https://www.justwatch.com${fullPath}` : null,
    flatrate: [...flatrate, ...free].slice(0, 15),
    rent: rent.slice(0, 10),
    buy: buy.slice(0, 10)
  };
}

// GET /api/watch-providers?tmdbId=...&title=...&year=...&region=IN
app.get('/api/watch-providers', async (req, res) => {
  const rawTmdbId = req.query.tmdbId ? String(req.query.tmdbId).trim() : '';
  const title = req.query.title ? String(req.query.title).trim() : '';
  const year = req.query.year ? String(req.query.year).trim() : '';
  const requestedRegion = req.query.region ? String(req.query.region).trim().toUpperCase() : 'IN';
  const cacheKey = `${rawTmdbId || `${title}::${year}`}::${requestedRegion}`;

  if (providersCache.has(cacheKey)) {
    return res.json({ status: 'ok', ...providersCache.get(cacheKey) });
  }

  // 1. Primary: JustWatch GraphQL (returns exact direct movie URLs on Netflix, Prime, JioHotstar, Zee5, Aha, etc.)
  try {
    const jw = await fetchJustWatchProviders(title, year, requestedRegion);
    if (jw) {
      providersCache.set(cacheKey, jw);
      return res.json({ status: 'ok', ...jw });
    }
  } catch (_) {
    // Fall through to TMDB if JustWatch fails
  }

  // 2. Fallback: TMDB watch providers
  const apiKey = getTmdbApiKey();
  if (!apiKey) {
    return res.json({ status: 'not_found', region: requestedRegion, source: 'none', link: null, flatrate: [], rent: [], buy: [] });
  }

  try {
    const tmdbId = await resolveTmdbMovieId(apiKey, rawTmdbId, title, year);
    if (!tmdbId) {
      return res.json({ status: 'not_found', region: requestedRegion, source: 'none', link: null, flatrate: [], rent: [], buy: [] });
    }

    const url = `https://api.themoviedb.org/3/movie/${encodeURIComponent(tmdbId)}/watch/providers?api_key=${encodeURIComponent(apiKey)}`;
    const data = await fetchJsonWithRetry(url, 1);
    const results = data?.results || {};

    const regionKey = results[requestedRegion] ? requestedRegion : (results.IN ? 'IN' : (results.US ? 'US' : requestedRegion));
    const entry = results[regionKey] || {};

    const mapProviders = (list) => {
      if (!Array.isArray(list)) return [];
      const seen = new Set();
      return list
        .filter((p) => {
          const id = p?.provider_id;
          if (!id || seen.has(id)) return false;
          seen.add(id);
          return true;
        })
        .sort((a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999))
        .slice(0, 8)
        .map((p) => ({
          id: p.provider_id,
          name: p.provider_name,
          logo: p.logo_path ? `https://image.tmdb.org/t/p/w92${p.logo_path}` : null
        }));
    };

    const payload = {
      region: regionKey,
      source: 'tmdb',
      link: entry.link || null,
      flatrate: mapProviders(entry.flatrate),
      rent: mapProviders(entry.rent),
      buy: mapProviders(entry.buy)
    };

    providersCache.set(cacheKey, payload);
    return res.json({ status: 'ok', ...payload });
  } catch (err) {
    return res.json({ status: 'not_found', region: requestedRegion, source: 'none', link: null, flatrate: [], rent: [], buy: [] });
  }
});

// JSON 404 & Error Handlers for /api/* routes
app.use('/api', (req, res) => {
  return res.status(404).json({ status: 'error', error: `Unknown API route: ${req.method} ${req.originalUrl}` });
});

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ status: 'error', error: 'Invalid JSON request body' });
  }
  console.error('[API ERROR]', err);
  if (res.headersSent) return next(err);
  return res.status(500).json({ status: 'error', error: 'Internal server error' });
});

/**
 * Starts the Express server, automatically advancing to the next port on
 * EADDRINUSE unless PORT was explicitly pinned in the environment.
 */
function startServer(port, attemptsLeft = MAX_PORT_ATTEMPTS) {
  const server = app.listen(port, () => {
    console.log(`\n============================================================`);
    console.log(` CineMatch AI 3D: Spatial Cinema Engine Online`);
    console.log(` URL: http://localhost:${port}`);
    console.log(` Architecture: Pure Node.js + Express (Zero Python Runtime)`);
    console.log(` Visuals: Three.js WebGL (r187) + GSAP 3D Spatial Theatre`);
    console.log(`============================================================\n`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && !EXPLICIT_PORT && attemptsLeft > 0) {
      const nextPort = port + 1;
      console.warn(`[WARN] Port ${port} is already in use; switching to port ${nextPort}...`);
      startServer(nextPort, attemptsLeft - 1);
      return;
    }
    console.error(`[ERROR] Failed to start server on port ${port}: ${err.message}`);
    process.exit(1);
  });
}

startServer(DEFAULT_PORT);
