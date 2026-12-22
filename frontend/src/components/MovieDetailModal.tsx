import React, { useState, useEffect } from 'react';
import { X, Sparkles, Bookmark, Check, Calendar, Clock, Film, Star, Share2, Play, ExternalLink } from 'lucide-react';
import { CastMember, Movie } from '../types';
import MoviePoster from './MoviePoster';
import CastSection from './CastSection';
import WhereToWatchSection from './WhereToWatchSection';
import { audioSynthesizer } from '../utils/audioSynthesizer';
import { resolveTrailerYoutubeId } from '../utils/trailerLookup';
import { resolveMovieCredits } from '../utils/creditsLookup';

interface MovieDetailModalProps {
  movie: Movie | null;
  onClose: () => void;
  isSaved: boolean;
  onToggleWatchlist: (movie: Movie) => void;
  onFindSimilar: (movie: Movie) => void;
}

export default function MovieDetailModal({
  movie,
  onClose,
  isSaved,
  onToggleWatchlist,
  onFindSimilar
}: MovieDetailModalProps) {
  const [isPlayingTrailer, setIsPlayingTrailer] = useState(false);
  const [resolvedYoutubeId, setResolvedYoutubeId] = useState<string | null>(movie?.trailerYoutubeId || null);
  const [resolvedCast, setResolvedCast] = useState<CastMember[]>(movie?.cast || []);

  // Reset trailer & credits state when movie changes
  useEffect(() => {
    setIsPlayingTrailer(false);
    setResolvedYoutubeId(movie?.trailerYoutubeId || null);
    setResolvedCast(movie?.cast || []);
    if (!movie) return;

    let active = true;
    if (!movie.trailerYoutubeId) {
      resolveTrailerYoutubeId(movie).then(id => {
        if (active && id) setResolvedYoutubeId(id);
      });
    }
    if (!movie.cast || movie.cast.length === 0) {
      resolveMovieCredits(movie).then(({ cast }) => {
        if (active && cast.length > 0) setResolvedCast(cast);
      });
    }
    return () => { active = false; };
  }, [movie?.id]);

  // ESC to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (movie) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [movie, onClose]);

  if (!movie) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-md animate-fadeIn overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Details for ${movie.title}`}
    >
      <div 
        className="relative w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl text-left my-auto text-slate-900 dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Backdrop Header with Gradient Fade */}
        <div className="relative w-full h-56 sm:h-72 bg-slate-900 overflow-hidden">
          <img
            src={movie.backdrop || movie.poster}
            alt={movie.title}
            className="w-full h-full object-cover object-center filter brightness-90"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          
          {/* Close button */}
          <button
            onClick={() => {
              audioSynthesizer.playHoverSound();
              onClose();
            }}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/80 hover:bg-white text-slate-800 transition cursor-pointer z-10 shadow-md"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Language & Rating badges over backdrop */}
          <div className="absolute top-4 left-4 flex items-center gap-2 z-10">
            <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-[#E75A3C] text-white shadow-md">
              {movie.language}
            </span>
            <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-black/70 text-amber-300 border border-white/20 backdrop-blur-md flex items-center gap-1 shadow-md">
              <Star className="w-3.5 h-3.5 fill-amber-300" />
              {movie.rating ?? 8.4} / 10
            </span>
          </div>

          {/* Title and Quick Trailer Play on backdrop bottom */}
          <div className="absolute bottom-4 left-6 right-6 z-10 text-white flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight drop-shadow-md !text-white">
                {movie.title}
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-mono text-white/90 mt-1">
                <span className="font-bold text-amber-300">{movie.year}</span>
                <span>•</span>
                <span>{movie.runtime}</span>
                <span>•</span>
                <span>Director: <strong className="text-white">{movie.director}</strong></span>
              </div>
            </div>

            {resolvedYoutubeId && !isPlayingTrailer && (
              <button
                type="button"
                onClick={() => setIsPlayingTrailer(true)}
                className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg transition cursor-pointer shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-white text-white" />
                <span>Watch Trailer</span>
              </button>
            )}
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 sm:p-8 space-y-6">
          
          {/* Official Trailer Section */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-red-600" />
                <span>Official HD Trailer</span>
              </h4>
              {movie.trailerUrl && (
                <a
                  href={movie.trailerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-bold text-red-600 hover:text-red-700 dark:text-red-400 flex items-center gap-1"
                >
                  <span>Watch on YouTube ↗</span>
                </a>
              )}
            </div>

            {isPlayingTrailer && resolvedYoutubeId ? (
              <div className="rounded-2xl overflow-hidden bg-black border border-slate-200 dark:border-slate-800 shadow-xl">
                <div className="flex items-center justify-between p-2.5 bg-slate-900 text-white text-xs">
                  <span className="font-bold font-mono truncate">{movie.title} — Official Trailer</span>
                  <div className="flex items-center gap-2">
                    <a
                      href={movie.trailerUrl || `https://www.youtube.com/watch?v=${resolvedYoutubeId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-bold text-red-400 hover:text-red-300 flex items-center gap-1"
                    >
                      <span>Open on YouTube</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setIsPlayingTrailer(false)}
                      className="w-6 h-6 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white cursor-pointer ml-1"
                      title="Close trailer player"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="aspect-video w-full bg-black">
                  <iframe
                    className="w-full h-full"
                    src={`https://www.youtube.com/embed/${resolvedYoutubeId}?autoplay=1&rel=0`}
                    title={`${movie.title} Trailer`}
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                </div>
              </div>
            ) : (
              <div
                onClick={() => setIsPlayingTrailer(true)}
                className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer group shadow-sm hover:shadow-md transition"
              >
                <div className="relative aspect-[21/9] sm:aspect-[24/8] w-full overflow-hidden">
                  <img
                    src={movie.backdrop || (movie.trailerYoutubeId ? `https://img.youtube.com/vi/${movie.trailerYoutubeId}/hqdefault.jpg` : movie.poster)}
                    alt={`${movie.title} trailer preview`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-75"
                  />
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-between px-5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform">
                        <Play className="w-4 h-4 fill-white text-white ml-0.5" />
                      </div>
                      <div>
                        <div className="text-white font-bold text-sm">Click to Play Trailer</div>
                        <div className="text-white/70 text-xs">Official trailer stream in modal</div>
                      </div>
                    </div>
                    <span className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold backdrop-blur-md border border-white/20 flex items-center gap-1.5 transition">
                      ▶ Play Now
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Genres Pills */}
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {movie.genres?.map((g) => (
                <span
                  key={g}
                  className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-700 dark:text-slate-200"
                >
                  {g}
                </span>
              ))}
              {movie.mood?.map((m) => (
                <span
                  key={m}
                  className="px-3 py-1 rounded-full bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-800 text-xs font-mono font-bold text-[#E75A3C]"
                >
                  {m}
                </span>
              ))}
            </div>
          </div>

          {/* Plot Overview */}
          <div>
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Synopsis
            </h4>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
              {movie.overview}
            </p>
          </div>

          {/* Where to Watch (OTT) */}
          <WhereToWatchSection movie={movie} compact />

          {/* Top Billed Cast */}
          {resolvedCast.length > 0 && (
            <CastSection cast={resolvedCast} compact />
          )}

          {/* Thematic DNA Tags */}
          {movie.themes && movie.themes.length > 0 && (
            <div>
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Narrative DNA & Motifs
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {movie.themes.map((t) => (
                  <span
                    key={t}
                    className="px-2.5 py-1 rounded-md bg-[#F1F3F5] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-700 dark:text-slate-300"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Actions Bar */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  audioSynthesizer.playBookmarkSound();
                  onToggleWatchlist(movie);
                }}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-xs ${
                  isSaved
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-700'
                }`}
              >
                {isSaved ? <Check className="w-4 h-4 text-emerald-400" /> : <Bookmark className="w-4 h-4" />}
                <span>{isSaved ? 'Saved to list' : 'Save to list'}</span>
              </button>

              {resolvedYoutubeId && !isPlayingTrailer && (
                <button
                  type="button"
                  onClick={() => setIsPlayingTrailer(true)}
                  className="px-4 py-2.5 rounded-xl bg-red-600/10 hover:bg-red-600/20 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Play className="w-3.5 h-3.5 fill-red-600 text-red-600 dark:fill-red-400 dark:text-red-400" />
                  <span>Play Trailer</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                audioSynthesizer.playSelectSound();
                onFindSimilar(movie);
                onClose();
              }}
              className="px-6 py-2.5 rounded-full bg-[#E75A3C] hover:bg-[#D44E32] text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer shadow-md transition-transform hover:scale-105"
            >
              <Sparkles className="w-4 h-4" />
              <span>View Similar Movies</span>
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
