import React, { useState, useEffect } from 'react';
import { CastMember, Movie } from '../types';
import TasteDiveReactionButtons from './TasteDiveReactionButtons';
import TasteDiveSimilarSection from './TasteDiveSimilarSection';
import TasteDiveCrossCategoryMusic from './TasteDiveCrossCategoryMusic';
import CastSection from './CastSection';
import WhereToWatchSection from './WhereToWatchSection';
import { Link2, Bookmark, ChevronDown, Play, X, Star, Heart, ArrowLeft } from 'lucide-react';
import MoviePoster from './MoviePoster';
import { audioSynthesizer } from '../utils/audioSynthesizer';
import { resolveTrailerYoutubeId } from '../utils/trailerLookup';
import { resolveMovieCredits } from '../utils/creditsLookup';
import { getMovieReactionCounts } from '../utils/reactionCounts';

interface TasteDiveMovieDetailPageProps {
  movie: Movie;
  onBack: () => void;
  onGoHome?: () => void;
  onGoMovies?: () => void;
  previousMovieTitle?: string;
  onSelectMovie: (movie: Movie) => void;
  onOpenDetails: (movie: Movie) => void;
  watchlist: Movie[];
  onToggleWatchlist: (movie: Movie) => void;
}

export default function TasteDiveMovieDetailPage({
  movie,
  onBack,
  onGoHome,
  onGoMovies,
  previousMovieTitle,
  onSelectMovie,
  onOpenDetails,
  watchlist,
  onToggleWatchlist
}: TasteDiveMovieDetailPageProps) {
  const [isTrailerOpen, setIsTrailerOpen] = useState(false);
  const [isInlineTrailerPlaying, setIsInlineTrailerPlaying] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [resolvedYoutubeId, setResolvedYoutubeId] = useState<string | null>(movie.trailerYoutubeId || null);
  const [resolvedCast, setResolvedCast] = useState<CastMember[]>(movie.cast || []);
  const [resolvedDirector, setResolvedDirector] = useState<string>(movie.director || '');
  const [isLiked, setIsLiked] = useState<boolean>(() => {
    try {
      return localStorage.getItem(`cinemind_reaction_${movie.id}`) === 'like';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const syncLike = () => {
      try {
        setIsLiked(localStorage.getItem(`cinemind_reaction_${movie.id}`) === 'like');
      } catch {
        setIsLiked(false);
      }
    };
    syncLike();
    window.addEventListener('cinemind-reaction-updated', syncLike);
    return () => window.removeEventListener('cinemind-reaction-updated', syncLike);
  }, [movie.id]);

  const handleToggleHeroLike = () => {
    audioSynthesizer.playHoverSound();
    const nextLiked = !isLiked;
    try {
      if (nextLiked) {
        localStorage.setItem(`cinemind_reaction_${movie.id}`, 'like');
      } else if (localStorage.getItem(`cinemind_reaction_${movie.id}`) === 'like') {
        localStorage.removeItem(`cinemind_reaction_${movie.id}`);
      }
    } catch {}
    setIsLiked(nextLiked);
    window.dispatchEvent(new CustomEvent('cinemind-reaction-updated', { detail: { itemId: movie.id } }));
  };

  // Show sticky glass mini-header once scrolled past the hero banner
  useEffect(() => {
    const onScroll = () => setShowStickyBar(window.scrollY > 360);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close trailer modal on Escape
  useEffect(() => {
    if (!isTrailerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsTrailerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTrailerOpen]);

  // Always start at top of page & resolve trailer ID and credits when viewing a movie
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setIsInlineTrailerPlaying(false);
    setIsTrailerOpen(false);
    setResolvedYoutubeId(movie.trailerYoutubeId || null);
    setResolvedCast(movie.cast || []);
    setResolvedDirector(movie.director || '');

    let active = true;
    if (!movie.trailerYoutubeId) {
      resolveTrailerYoutubeId(movie).then(id => {
        if (active && id) setResolvedYoutubeId(id);
      });
    }
    if (!movie.cast || movie.cast.length === 0) {
      resolveMovieCredits(movie).then(({ cast, director }) => {
        if (!active) return;
        if (cast.length > 0) setResolvedCast(cast);
        if (director && (!movie.director || movie.director === 'TMDB Curated' || movie.director === 'TMDB Live' || movie.director === 'Featured Release')) {
          setResolvedDirector(director);
        }
      });
    }
    return () => { active = false; };
  }, [movie.id]);

  const activeYoutubeId = movie.trailerYoutubeId || resolvedYoutubeId;
  const activeTrailerUrl = movie.trailerUrl || (activeYoutubeId ? `https://www.youtube.com/watch?v=${activeYoutubeId}` : `https://www.youtube.com/results?search_query=${encodeURIComponent(movie.title + ' official trailer ' + movie.year)}`);

  const isSaved = watchlist.some(m => m.id === movie.id);
  const reactionCounts = getMovieReactionCounts(movie);
  const accent = movie.colorAccent || '#E75A3C';

  const imdbScore = movie.rating
    ? (movie.rating > 5 ? movie.rating.toFixed(1) : (movie.rating * 2).toFixed(1))
    : '8.2';

  return (
    <div className="w-full bg-white text-slate-900 min-h-screen text-left">

      {/* Sticky Glass Mini-Header (fades in after scrolling past hero) */}
      <div
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 backdrop-blur-xl bg-white/85 dark:bg-slate-950/85 border-b border-slate-200/80 dark:border-white/10 shadow-sm ${
          showStickyBar
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : '-translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-800 dark:text-white transition shrink-0 cursor-pointer"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate leading-tight">
                {movie.title} <span className="font-normal text-slate-400">({movie.year})</span>
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                <span>{imdbScore}/10</span>
                <span className="opacity-50">•</span>
                <span>{movie.language}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsTrailerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span className="hidden sm:inline">Trailer</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleWatchlist(movie)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                isSaved
                  ? 'bg-[#00D1B2]/15 border-[#00D1B2]/50 text-[#00A38B] dark:text-[#00D1B2]'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:border-[#00D1B2]/60'
              }`}
              title={isSaved ? 'Saved in Watchlist' : 'Save to Watchlist'}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
              <span className="hidden sm:inline">{isSaved ? 'Saved' : 'Watchlist'}</span>
            </button>
          </div>
        </div>
      </div>
      
      {/* ========================================================================= */}
      {/* 1. VIBRANT MOVIE-TINTED FROSTED-BACKDROP HERO BANNER                      */}
      {/* ========================================================================= */}
      <div
        style={{
          background: `linear-gradient(125deg, ${accent}24 0%, #f8fafc 45%, ${accent}1a 100%)`
        }}
        className="relative w-full overflow-hidden border-b border-slate-200/80 dark:border-white/10"
      >
        {/* Full-Bleed Movie Backdrop with Movie-Color Frosted Gradient */}
        {(movie.backdrop || movie.poster) && (
          <>
            <img
              key={movie.id}
              src={movie.backdrop || movie.poster}
              alt=""
              onError={(e) => {
                const img = e.currentTarget;
                if (movie.poster && img.src !== movie.poster) img.src = movie.poster;
                else img.style.display = 'none';
              }}
              className="absolute inset-0 w-full h-full object-cover object-center opacity-55 dark:opacity-45 pointer-events-none scale-105"
            />
            <div
              style={{
                background: `linear-gradient(95deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.78) 42%, ${accent}26 75%, rgba(255,255,255,0.35) 100%)`
              }}
              className="absolute inset-0 pointer-events-none dark:hidden"
            />
            <div className="hidden dark:block absolute inset-0 bg-gradient-to-r from-[#06151f]/95 via-[#0a212e]/85 to-[#071822]/65 pointer-events-none" />
          </>
        )}

        {/* Ambient Movie-Accent Glow Orbs */}
        <div
          aria-hidden="true"
          style={{ background: `radial-gradient(circle at 18% 25%, ${accent}38, transparent 55%)` }}
          className="absolute inset-0 pointer-events-none"
        />
        <div
          aria-hidden="true"
          style={{ background: `radial-gradient(circle at 88% 80%, ${accent}42, transparent 50%)` }}
          className="absolute inset-0 pointer-events-none"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 relative z-10">
          {/* Breadcrumb + Back */}
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-white/75 font-sans mb-6">
            <button
              type="button"
              onClick={onBack}
              title={previousMovieTitle ? `Back to ${previousMovieTitle}` : 'Go back to previous view'}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 text-slate-800 dark:text-white border border-slate-200 dark:border-white/15 font-bold transition shadow-2xs cursor-pointer max-w-[180px]"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{previousMovieTitle ? `Back: ${previousMovieTitle}` : 'Back'}</span>
            </button>
            <button
              type="button"
              onClick={onGoHome || onBack}
              className="hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
            >
              Home
            </button>
            <span>›</span>
            <button
              type="button"
              onClick={onGoMovies || onBack}
              className="hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
            >
              Movies
            </button>
            <span>›</span>
            <span className="font-semibold text-slate-900 dark:text-white truncate">{movie.title}</span>
          </div>

          <div className="flex flex-col md:flex-row gap-7 lg:gap-9 items-start">
            {/* Left: Crisp Poster */}
            <div className="w-44 sm:w-52 md:w-56 aspect-[2/3] rounded-2xl overflow-hidden shrink-0 shadow-[0_20px_50px_rgba(15,23,42,0.22)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.8)] border border-white/80 dark:border-white/15 bg-slate-900 mx-auto md:mx-0">
              <MoviePoster movie={movie} className="w-full h-full object-cover" />
            </div>

            {/* Right: Title, Score Ring, Actions, Mood Tagline, Director */}
            <div className="flex-1 min-w-0 space-y-5 w-full text-left">
              <div>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight font-brand">
                  {movie.title}{' '}
                  <span className="font-normal text-slate-500 dark:text-white/65">({movie.year})</span>
                </h1>

                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-white/85 font-editorial">
                  <span className="px-2 py-0.5 rounded border border-slate-400/70 dark:border-white/40 text-slate-800 dark:text-white text-[11px] font-mono font-bold uppercase tracking-wider">
                    {movie.language}
                  </span>
                  <span className="text-slate-400">•</span>
                  <span>{movie.genres?.join(', ')}</span>
                  <span className="text-slate-400">•</span>
                  <span className="font-mono">{movie.runtime || '2h 05m'}</span>
                </div>
              </div>

              {/* Circular User Score Ring + Circular Action Buttons + Play Trailer */}
              {(() => {
                const scorePct = Math.round(((movie.rating ?? 8.0) > 5 ? (movie.rating ?? 8.0) * 10 : (movie.rating ?? 4.0) * 20));
                const radius = 22;
                const circ = 2 * Math.PI * radius;
                const offset = circ - (scorePct / 100) * circ;
                const ringColor = scorePct >= 75 ? '#21d07a' : scorePct >= 55 ? '#d2d531' : '#db2360';

                return (
                  <div className="flex flex-wrap items-center gap-4 sm:gap-5">
                    <div className="flex items-center gap-2.5">
                      <div className="relative w-14 h-14 rounded-full bg-slate-900 flex items-center justify-center shadow-lg">
                        <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
                          <circle cx="28" cy="28" r={radius} stroke="#204529" strokeWidth="4" fill="none" />
                          <circle
                            cx="28"
                            cy="28"
                            r={radius}
                            stroke={ringColor}
                            strokeWidth="4"
                            strokeLinecap="round"
                            fill="none"
                            strokeDasharray={circ}
                            strokeDashoffset={offset}
                          />
                        </svg>
                        <span className="absolute text-sm font-black font-mono text-white">
                          {scorePct}<span className="text-[9px] align-top">%</span>
                        </span>
                      </div>
                      <div className="text-xs font-bold leading-tight text-slate-900 dark:text-white">
                        User<br />Score
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleToggleHeroLike}
                        title={isLiked ? 'Unlike Film' : 'Like Film'}
                        className={`w-11 h-11 rounded-full flex items-center justify-center transition shadow-md border cursor-pointer ${
                          isLiked
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white/95 dark:bg-[#032541] hover:bg-slate-100 dark:hover:bg-[#05355c] text-slate-800 dark:text-white border-slate-200 dark:border-white/10'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isLiked ? 'fill-white' : ''}`} />
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleWatchlist(movie)}
                        title={isSaved ? 'Remove from Watchlist' : 'Bookmark Film'}
                        className={`w-11 h-11 rounded-full flex items-center justify-center transition shadow-md border cursor-pointer ${
                          isSaved
                            ? 'bg-[#00D1B2] text-slate-950 border-[#00D1B2]'
                            : 'bg-white/95 dark:bg-[#032541] hover:bg-slate-100 dark:hover:bg-[#05355c] text-slate-800 dark:text-white border-slate-200 dark:border-white/10'
                        }`}
                      >
                        <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsTrailerOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs sm:text-sm font-bold transition shadow-md cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Play Trailer</span>
                    </button>
                  </div>
                );
              })()}

              {/* Italic Mood Tagline */}
              <div className="italic text-sm sm:text-base text-slate-600 dark:text-white/75 font-editorial">
                {movie.mood?.join(' • ') || 'Curated Cinema'}
                {movie.themes?.length ? ` — ${movie.themes.slice(0, 3).join(', ')}` : ''}
              </div>

              {/* Quick Credits Row */}
              <div className="pt-1 flex flex-wrap gap-x-8 gap-y-2 text-sm">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{resolvedDirector || 'Feature Director'}</div>
                  <div className="text-xs text-slate-500 dark:text-white/65">Director</div>
                </div>
                {movie.voteCount && (
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white font-mono">{movie.voteCount}</div>
                    <div className="text-xs text-slate-500 dark:text-white/65">Audience Votes</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. REACTION AND ACTION BAR (Screenshot 1: Like/Meh/Dislike, Save, Similar)*/}
      {/* ========================================================================= */}
      <div className="border-b border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          
          {/* Left: 3-Reaction pill card */}
          <div className="flex items-center">
            <TasteDiveReactionButtons
              key={movie.id}
              itemId={movie.id}
              initialLikes={reactionCounts.likes}
              initialMeh={reactionCounts.meh}
              initialDislike={reactionCounts.dislike}
              showCounts={true}
            />
          </div>

          {/* Center: Save to list & Rate & Review */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => onToggleWatchlist(movie)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border cursor-pointer ${
                isSaved 
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-sm' 
                  : 'bg-slate-100/90 dark:bg-slate-900 hover:bg-slate-200/80 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-white/10'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
              <span>{isSaved ? 'Saved to list ✓' : 'Save to list'}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-60" />
            </button>

            <button
              type="button"
              onClick={() => onOpenDetails(movie)}
              className="px-4 py-2.5 rounded-xl bg-slate-100/90 dark:bg-slate-900 hover:bg-slate-200/80 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-white/10 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              title="View full movie details"
            >
              <span>Movie Details</span>
            </button>
          </div>

          {/* Right: Big Blue CTA "View similar movies" */}
          <div>
            <button
              type="button"
              onClick={() => {
                audioSynthesizer.playSelectSound();
                const el = document.getElementById('movies-like-section');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="bg-gradient-to-r from-[#0084FF] to-indigo-600 hover:from-[#0073E6] hover:to-indigo-700 text-white font-bold text-xs sm:text-sm px-6 py-2.5 rounded-xl flex items-center gap-2 shadow-[0_6px_20px_rgba(0,132,255,0.28)] transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <Link2 className="w-4 h-4" />
              <span>View similar movies</span>
            </button>
          </div>

        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. DETAILS SPLIT ROW (Screenshots 1 & 2: Synopsis, IMDb, Trailer, Cast)   */}
      {/* ========================================================================= */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          
          {/* Left Column (60%): Full Synopsis & Themes */}
          <div className="lg:col-span-7 space-y-5 text-left">
            <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
              Editorial Synopsis
            </h3>
            <p className="text-base sm:text-lg text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
              {movie.overview}
            </p>

            {/* Narrative themes */}
            {movie.themes && movie.themes.length > 0 && (
              <div className="pt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono text-slate-400 dark:text-slate-500 font-semibold mr-1">Themes:</span>
                {movie.themes.map(theme => (
                  <span key={theme} className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300 text-xs font-mono">
                    #{theme}
                  </span>
                ))}
              </div>
            )}

            {/* Where to Watch (OTT) */}
            <div className="pt-4">
              <WhereToWatchSection movie={movie} />
            </div>
          </div>

          {/* Right Column (40%): TMDB Rating & Trailer */}
          <div className="lg:col-span-5 space-y-6 text-left">
            
            {/* TMDB Rating Card (actual dataset source) */}
            <div className="inline-flex items-center gap-4 px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/10 shadow-2xs">
              <div className="px-2.5 py-1 rounded-md bg-[#01B4E4] text-slate-950 text-xs font-black tracking-wider font-mono">
                TMDB
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                {imdbScore}<span className="text-sm text-slate-400 font-normal">/10</span>
              </div>
              {movie.voteCount && (
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {movie.voteCount} votes
                </span>
              )}
            </div>

            {/* Trailer Card (Screenshot 2) with Inline & Modal Playback */}
            <div className="rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md">
              {isInlineTrailerPlaying && activeYoutubeId ? (
                <div className="relative aspect-video w-full bg-black">
                  <iframe
                    className="w-full h-full"
                    src={`https://www.youtube.com/embed/${activeYoutubeId}?autoplay=1&rel=0`}
                    title={`${movie.title} Trailer`}
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                  <div className="absolute top-2 right-2 flex items-center gap-1.5 z-10">
                    <button
                      type="button"
                      onClick={() => setIsTrailerOpen(true)}
                      className="px-2.5 py-1 rounded-md bg-black/75 hover:bg-black text-white text-[10px] font-bold backdrop-blur-md border border-white/20 transition cursor-pointer"
                      title="Expand to Fullscreen Modal"
                    >
                      Expand ⛶
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsInlineTrailerPlaying(false)}
                      className="w-6 h-6 rounded-md bg-black/75 hover:bg-black text-white text-xs font-bold flex items-center justify-center backdrop-blur-md border border-white/20 transition cursor-pointer"
                      title="Close Video"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ) : (
                <div 
                  onClick={() => {
                    if (activeYoutubeId) setIsInlineTrailerPlaying(true);
                    else setIsTrailerOpen(true);
                  }}
                  className="relative aspect-video w-full cursor-pointer group bg-slate-800"
                >
                  <img 
                    src={movie.backdrop || (activeYoutubeId ? `https://img.youtube.com/vi/${activeYoutubeId}/hqdefault.jpg` : movie.poster)} 
                    alt={`${movie.title} trailer`} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90"
                  />
                  <div className="absolute inset-0 bg-black/35 flex flex-col items-center justify-center gap-2">
                    <span className="px-4 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-2 shadow-xl group-hover:scale-108 transition-all">
                      <Play className="w-4 h-4 fill-white text-white" />
                      <span>Play Trailer</span>
                    </span>
                    <span className="text-[10px] font-medium text-white/80">Click to play inline or open</span>
                  </div>
                </div>
              )}

              <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
                <div className="flex items-center gap-2 truncate">
                  <span className="w-4 h-3 bg-red-600 rounded-xs flex items-center justify-center text-[7px] text-white font-bold">▶</span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate">YouTube {movie.title} Official Trailer ({movie.year})</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-2">
                  <button
                    type="button"
                    onClick={() => setIsTrailerOpen(true)}
                    className="text-[11px] font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    Modal ⛶
                  </button>
                  <a 
                    href={activeTrailerUrl} 
                    target="_blank" 
                    rel="noreferrer" 
                    onClick={e => e.stopPropagation()}
                    className="text-[11px] font-bold text-red-600 hover:text-red-700 dark:text-red-400 whitespace-nowrap flex items-center gap-0.5"
                  >
                    <span>Watch on YouTube ↗</span>
                  </a>
                </div>
              </div>
            </div>

          </div>

        </div>

        {/* Full-Width Top Billed Cast Gallery */}
        {resolvedCast.length > 0 && (
          <div className="mt-10 pt-8 border-t border-slate-200/80 dark:border-white/10">
            <CastSection cast={resolvedCast} />
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 4. SIMILAR MOVIES SECTION (Screenshot 3: "Movies like [Title]")           */}
      {/* ========================================================================= */}
      <div id="movies-like-section" className="border-t border-slate-200/80 pt-6">
        <TasteDiveSimilarSection
          sourceMovie={movie}
          onSelectMovie={onSelectMovie}
          onFindSimilar={onSelectMovie}
          watchlist={watchlist}
          onToggleWatchlist={onToggleWatchlist}
        />
      </div>

      {/* ========================================================================= */}
      {/* 5. CROSS-CATEGORY SUGGESTIONS -> MUSIC                                    */}
      {/* ========================================================================= */}
      <div id="tastedive-music-section" className="mt-4">
        <TasteDiveCrossCategoryMusic
          sourceMovie={movie}
        />
      </div>

      {/* Trailer Modal Overlay */}
      {isTrailerOpen && (
        <div 
          onClick={() => setIsTrailerOpen(false)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div 
            onClick={e => e.stopPropagation()}
            className="relative w-full max-w-4xl bg-black rounded-3xl overflow-hidden shadow-2xl border border-white/15"
          >
            <div className="flex items-center justify-between p-3.5 bg-slate-900 text-white border-b border-white/10">
              <div className="flex items-center gap-2 truncate">
                <span className="w-5 h-4 bg-red-600 rounded-xs flex items-center justify-center text-[8px] text-white font-bold">▶</span>
                <span className="text-xs sm:text-sm font-bold font-mono truncate">{movie.title} — Official HD Trailer</span>
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-2">
                <a
                  href={activeTrailerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
                >
                  <span>Watch on YouTube ↗</span>
                </a>
                <button 
                  type="button"
                  aria-label="Close trailer"
                  onClick={() => setIsTrailerOpen(false)}
                  className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white cursor-pointer ml-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="aspect-video w-full bg-slate-950 flex items-center justify-center">
              {activeYoutubeId ? (
                <iframe
                  className="w-full h-full"
                  src={`https://www.youtube.com/embed/${activeYoutubeId}?autoplay=1&rel=0`}
                  title={`${movie.title} Trailer`}
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <div className="text-center p-8 text-white">
                  <p className="text-sm">Add your TMDB API key in <code className="px-1.5 py-0.5 bg-white/10 rounded">backend/.env</code> to stream inline, or watch directly on YouTube.</p>
                  <a
                    href={activeTrailerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold"
                  >
                    Watch on YouTube ↗
                  </a>
                </div>
              )}
            </div>

            <div className="p-3 bg-slate-950 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
              <span>Official YouTube Player</span>
              <a
                href={activeTrailerUrl}
                target="_blank"
                rel="noreferrer"
                className="text-red-400 hover:text-red-300 font-bold underline"
              >
                If restricted by studio, click to open on YouTube ↗
              </a>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
