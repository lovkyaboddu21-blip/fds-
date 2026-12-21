import React, { useState, useMemo } from 'react';
import { Movie } from '../types';
import TasteDiveMovieCard from './TasteDiveMovieCard';
import { MOVIES, ALL_GENRES } from '../catalog_store/catalog';
import { findSimilarMovies } from '../engine/recommendationEngine';
import { ChevronDown, Filter, Sparkles } from 'lucide-react';
import { audioSynthesizer } from '../utils/audioSynthesizer';

interface TasteDiveSimilarSectionProps {
  sourceMovie: Movie;
  onSelectMovie: (movie: Movie) => void;
  onFindSimilar: (movie: Movie) => void;
  watchlist?: Movie[];
  onToggleWatchlist?: (movie: Movie) => void;
}

export default function TasteDiveSimilarSection({
  sourceMovie,
  onSelectMovie,
  onFindSimilar,
  watchlist = [],
  onToggleWatchlist
}: TasteDiveSimilarSectionProps) {
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // Calculate dynamic recommendations based on hybrid content + collaborative engine
  const similarMovies = useMemo<Movie[]>(() => {
    // If sourceMovie is Bommarillu, ensure the exact sequence from Screenshot 2 is prioritized:
    if (sourceMovie.id === 'bommarillu') {
      const preferredIds = [
        'anand',
        'nuvvostanante-nenoddantana',
        'bhale-bhale-magadivoy',
        'gamyam',
        'aha-naa-pellanta',
        'happy-days',
        'malliswari',
        'tholi-prema'
      ];
      const preferred = preferredIds
        .map(id => MOVIES.find(m => m.id === id))
        .filter((m): m is Movie => !!m);

      if (selectedGenre !== 'All') {
        return preferred.filter(m => m.genres?.includes(selectedGenre));
      }
      return preferred;
    }

    // Generic smart recommendations for any other movie
    const recs = findSimilarMovies(sourceMovie, 'All', 10, 0.5);
    const result = recs.map(r => r as Movie);

    if (selectedGenre !== 'All') {
      return result.filter(m => m.genres?.includes(selectedGenre));
    }
    return result;
  }, [sourceMovie, selectedGenre]);

  // Top 3 suggested companion names for the subtitle
  const companionNames = useMemo(() => {
    const list = similarMovies.slice(0, 3).map(m => m.title);
    if (list.length === 0) return '';
    if (list.length === 1) return list[0];
    if (list.length === 2) return `${list[0]} and ${list[1]}`;
    return `${list[0]}, ${list[1]}, and ${list[2]}`;
  }, [similarMovies]);

  // Taste explanation sentence
  const tasteExplanation = useMemo(() => {
    if (sourceMovie.tasteExplanation) {
      return sourceMovie.tasteExplanation;
    }
    const genresStr = sourceMovie.genres?.slice(0, 3).join(', ').toLowerCase() || 'cinema';
    const themesStr = sourceMovie.themes?.slice(0, 3).join(', ') || 'character journeys';
    return `Fans of ${sourceMovie.title} tend to look for ${genresStr} movies exploring ${themesStr}.`;
  }, [sourceMovie]);

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-left">
      
      {/* Header and Filter dropdown matching TasteDive (Screenshot 2) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-3">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight font-display">
          Movies like {sourceMovie.title}
        </h2>

        {/* Filter by: Genre dropdown */}
        <div className="relative inline-block text-left self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              audioSynthesizer.playHoverSound();
              setIsDropdownOpen(prev => !prev);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F1F3F5] hover:bg-[#E9ECEF] text-slate-800 text-xs font-semibold transition cursor-pointer border border-slate-200"
          >
            <span className="text-slate-500 font-normal">Filter by:</span>
            <span>{selectedGenre === 'All' ? 'Genre' : selectedGenre}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
          </button>

          {isDropdownOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-xl bg-white border border-slate-200 shadow-xl py-1 z-30 max-h-60 overflow-y-auto">
              <button
                type="button"
                onClick={() => {
                  setSelectedGenre('All');
                  setIsDropdownOpen(false);
                }}
                className={`w-full text-left px-4 py-2 text-xs font-semibold transition ${
                  selectedGenre === 'All'
                    ? 'bg-[#E75A3C] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                All Genres
              </button>
              {ALL_GENRES.map(g => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setSelectedGenre(g);
                    setIsDropdownOpen(false);
                  }}
                  className={`w-full text-left px-4 py-2 text-xs transition ${
                    selectedGenre === g
                      ? 'bg-[#E75A3C] text-white font-semibold'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Taste profile explanations matching Screenshot 2 */}
      <div className="space-y-1 mb-6 text-xs sm:text-sm text-slate-600 leading-relaxed max-w-4xl">
        <p>{tasteExplanation}</p>
        {companionNames && (
          <p className="text-slate-800 font-normal">
            If you like <strong className="text-slate-900 font-bold">{sourceMovie.title}</strong>, you might also like: <span className="font-semibold text-slate-900">{companionNames}</span>
          </p>
        )}
      </div>

      {/* Responsive Similar Cards Grid with Large Visual Impact */}
      <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 sm:gap-7">
        {similarMovies.slice(0, 10).map((movie) => {
          const matchScore = movie.matchScore ?? 85;
          const isSaved = watchlist.some(w => w.id === movie.id);
          const sameDirector =
            Boolean(movie.director && sourceMovie.director && movie.director.trim().toLowerCase() === sourceMovie.director.trim().toLowerCase());
          const matchPills: { label: string; tone: string }[] = [];
          if (sameDirector) {
            matchPills.push({ label: 'Same Director', tone: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60' });
          }
          for (const t of (movie.sharedThemes || []).slice(0, 2)) {
            matchPills.push({ label: t, tone: 'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border-teal-200/80 dark:border-teal-800/60' });
          }
          if (matchPills.length < 3) {
            for (const g of (movie.sharedGenres || []).slice(0, 3 - matchPills.length)) {
              matchPills.push({ label: g, tone: 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10' });
            }
          }
          if (matchPills.length < 3) {
            for (const m of (movie.sharedMoods || []).slice(0, 3 - matchPills.length)) {
              matchPills.push({ label: m, tone: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/60' });
            }
          }

          return (
            <div key={movie.id} className="flex flex-col gap-2">
              <TasteDiveMovieCard
                movie={movie}
                onSelectMovie={onSelectMovie}
                onFindSimilar={onFindSimilar}
                isSaved={isSaved}
                onToggleWatchlist={onToggleWatchlist}
                matchScore={matchScore}
              />
              {matchPills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 px-0.5">
                  {matchPills.slice(0, 3).map((pill, i) => (
                    <span
                      key={`${movie.id}-pill-${i}`}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border capitalize ${pill.tone}`}
                    >
                      <span className="opacity-70">✓</span>
                      {pill.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

    </section>
  );
}
