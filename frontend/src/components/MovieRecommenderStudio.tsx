import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  Search,
  Sliders,
  Film,
  Brain,
  Globe,
  Clapperboard,
  Layers,
  ArrowRight,
  Bookmark,
  Star,
  CheckCircle2,
  Flame,
  Info,
  Clock,
  Calendar,
  Tag,
  Play,
  ArrowLeft
} from 'lucide-react';
import { Movie } from '../types';
import { MOVIES } from '../catalog_store/catalog';
import { findSimilarMovies, searchMovies, VISIT_SHUFFLED_MOVIES } from '../engine/recommendationEngine';
import MoviePoster from './MoviePoster';
import { audioSynthesizer } from '../utils/audioSynthesizer';

interface MovieRecommenderStudioProps {
  onSelectMovie: (movie: Movie) => void;
  onBack: () => void;
  watchlist: Movie[];
  onToggleWatchlist: (movie: Movie) => void;
}

export default function MovieRecommenderStudio({
  onSelectMovie,
  onBack,
  watchlist,
  onToggleWatchlist
}: MovieRecommenderStudioProps) {
  // Currently chosen seed film to generate sector recommendations for
  const [selectedMovieId, setSelectedMovieId] = useState<string>(() => VISIT_SHUFFLED_MOVIES[0]?.id || 'agent-sai-srinivasa-athreya');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);

  // Interactive Neural Hybrid Alpha slider (0.0 = Collab, 1.0 = Content)
  const [alpha, setAlpha] = useState<number>(0.65);
  const [showAdvancedTuning, setShowAdvancedTuning] = useState<boolean>(false);

  // Currently selected film object
  const currentMovie = useMemo(() => {
    return MOVIES.find(m => m.id === selectedMovieId) || MOVIES[0];
  }, [selectedMovieId]);

  // Filtered search list for the picker (ranked by title match)
  const filteredSearchMovies = useMemo(() => {
    if (!searchQuery.trim()) return VISIT_SHUFFLED_MOVIES.slice(0, 8);
    return searchMovies(searchQuery, 10);
  }, [searchQuery]);

  // =========================================================================
  // SECTOR 1: Content & Plot DNA Sector (Shared themes + genres + mood)
  // =========================================================================
  const contentSectorMovies = useMemo(() => {
    return findSimilarMovies(currentMovie, 'All', 6, 1.0).map(m => {
      const candidate = MOVIES.find(x => x.id === m.id) || m;
      const sharedThemes = candidate.themes.filter(t => currentMovie.themes.includes(t));
      return {
        ...candidate,
        similarityScore: m.matchPercentage ?? 92,
        sectorTag: sharedThemes.length > 0 ? `#${sharedThemes[0]}` : '#PlotMatch',
        sectorNote: `Shared narrative DNA: ${sharedThemes.slice(0, 2).join(' & ') || candidate.genres.join(', ')}`
      };
    });
  }, [currentMovie]);

  // Quick Pick preset buttons
  const quickPickFilms = [
    { id: 'agent-sai-srinivasa-athreya', title: 'Agent Sai' },
    { id: 'bommarillu', title: 'Bommarillu' },
    { id: 'inception', title: 'Inception' },
    { id: 'kahaani', title: 'Kahaani' },
    { id: 'drishyam-malayalam', title: 'Drishyam' },
    { id: 'vikram', title: 'Vikram' },
    { id: 'interstellar', title: 'Interstellar' }
  ];

  return (
    <div className="w-full bg-[#FAFAFC] text-slate-900 min-h-screen py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* ================================================================= */}
        {/* HEADER: Recommendation Studio                                     */}
        {/* ================================================================= */}
        <div className="text-left mb-8">
          <div className="mb-4">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 text-xs font-bold transition shadow-2xs cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Catalog</span>
            </button>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 border border-orange-200 text-[#E75A3C] text-[10px] font-bold uppercase tracking-wider mb-2.5">
            <Sparkles className="w-3.5 h-3.5 fill-[#E75A3C]" />
            <span>AI Recommendation Studio</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight font-display">
            Recommend a <span className="text-[#E75A3C]">Movie</span> by Specific Sectors
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-3xl leading-relaxed">
            Select any film to explore tailored recommendation sectors: from deep plot narrative DNA and cinephile collaborative taste, to visionary auteur style and cross-language cinema.
          </p>
        </div>

        {/* ================================================================= */}
        {/* SELECTION BAR & QUICK CHIPS                                       */}
        {/* ================================================================= */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-sm mb-8 text-left space-y-5">

          {/* Top Row: Searchable Picker + Surprise AI Pick */}
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                1. Choose or Search Any Film to Recommend For ({MOVIES.length} Films):
              </label>

              <div className="relative">
                <div
                  onClick={() => setIsSearchOpen(true)}
                  className="flex items-center gap-3 w-full bg-[#F1F3F5] hover:bg-[#E9ECEF] rounded-xl px-4 py-3 border border-slate-200 text-sm cursor-pointer transition-colors shadow-inner"
                >
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="font-bold text-slate-900 truncate">
                    {currentMovie.title} ({currentMovie.year})
                  </span>
                  <span className="ml-auto text-xs px-2.5 py-0.5 rounded-full bg-white text-[#E75A3C] font-semibold border border-slate-200 shrink-0">
                    {currentMovie.language}
                  </span>
                </div>

                {/* Dropdown popup */}
                {isSearchOpen && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl border border-slate-200 shadow-2xl z-40 p-3 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="relative mb-2">
                      <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        autoFocus
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        placeholder="Type movie name, director, or genre..."
                        className="w-full bg-[#F8F9FA] border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#E75A3C]"
                      />
                    </div>

                    <div className="max-h-60 overflow-y-auto space-y-1">
                      {filteredSearchMovies.map(movie => (
                        <div
                          key={movie.id}
                          onClick={() => {
                            audioSynthesizer.playSelectSound();
                            setSelectedMovieId(movie.id);
                            setIsSearchOpen(false);
                            setSearchQuery('');
                          }}
                          className={`flex items-center justify-between p-2 rounded-lg cursor-pointer text-xs transition ${movie.id === currentMovie.id
                              ? 'bg-orange-50 text-[#E75A3C] font-bold'
                              : 'hover:bg-slate-100 text-slate-800'
                            }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span className="font-semibold truncate">{movie.title}</span>
                            <span className="text-[11px] text-slate-400">({movie.year})</span>
                          </div>
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 shrink-0">
                            {movie.language}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-2 pt-2 border-t border-slate-100 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setIsSearchOpen(false)}
                        className="text-xs text-slate-500 hover:text-slate-800 font-semibold px-2 py-1"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-Width Selected Film DNA & AI Insights Card */}
          <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200/90 dark:border-white/10 bg-white/95 dark:bg-slate-950/90 shadow-sm">
            {(currentMovie.backdrop || currentMovie.poster) && (
              <>
                <img
                  key={currentMovie.id}
                  src={currentMovie.backdrop || currentMovie.poster}
                  alt=""
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (currentMovie.poster && img.src !== currentMovie.poster) {
                      img.src = currentMovie.poster;
                    } else {
                      img.style.display = 'none';
                    }
                  }}
                  className="absolute inset-0 w-full h-full object-cover object-center opacity-25 dark:opacity-30 pointer-events-none blur-[1.5px] scale-105 transition-opacity duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-white/90 via-white/75 to-white/55 dark:from-slate-950/90 dark:via-slate-950/75 dark:to-slate-950/55 pointer-events-none" />
              </>
            )}

            <div className="relative z-10 p-5 sm:p-6 flex flex-col md:flex-row gap-5 sm:gap-6 items-start">
              {/* Large Clickable Poster */}
              <div
                onClick={() => {
                  audioSynthesizer.playSelectSound();
                  onSelectMovie(currentMovie);
                }}
                className="relative w-32 sm:w-40 aspect-[2/3] rounded-2xl overflow-hidden shrink-0 cursor-pointer group border border-slate-200 dark:border-white/15 shadow-lg bg-slate-950"
                title="Open full movie page & trailer"
              >
                <MoviePoster
                  movie={currentMovie}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <span className="text-xs font-bold text-white px-3 py-1.5 rounded-full bg-black/75 border border-white/20 flex items-center gap-1">
                    <Play className="w-3 h-3 fill-white" />
                    <span>Open Film</span>
                  </span>
                </div>
              </div>

              {/* Full Attributes, AI Signals & Actions */}
              <div className="flex-1 min-w-0 space-y-3.5 w-full">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#E75A3C] font-mono">
                        Active Reference Film • AI Vector Profile
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-[10px] font-extrabold border border-emerald-200 dark:border-emerald-800/60">
                        4 Sectors Ready
                      </span>
                    </div>
                    <h3
                      onClick={() => {
                        audioSynthesizer.playSelectSound();
                        onSelectMovie(currentMovie);
                      }}
                      className="font-brand font-extrabold text-2xl sm:text-3xl tracking-tight text-slate-900 dark:text-white hover:text-[#E75A3C] transition-colors cursor-pointer mt-1"
                    >
                      {currentMovie.title}
                    </h3>
                  </div>

                  {/* Rating + Votes Card */}
                  <div className="text-right shrink-0 bg-white/95 dark:bg-slate-900/90 px-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-white/10 shadow-2xs">
                    <div className="flex items-center justify-end gap-1.5 text-lg font-extrabold text-slate-900 dark:text-white font-brand">
                      <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                      <span>{currentMovie.rating ?? 8.0}</span>
                      <span className="text-xs text-slate-400 font-normal">/10</span>
                    </div>
                    {currentMovie.voteCount && (
                      <div className="text-[10px] text-slate-400 font-editorial">
                        {currentMovie.voteCount} audience votes
                      </div>
                    )}
                  </div>
                </div>

                {/* 4 Core Attribute Tiles */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-editorial">
                  <div className="bg-white/90 dark:bg-slate-900/80 px-3 py-2 rounded-xl border border-slate-200/70 dark:border-white/10">
                    <div className="text-[10px] uppercase font-mono text-slate-400 flex items-center gap-1">
                      <Clapperboard className="w-3 h-3 text-[#E75A3C]" />
                      <span>Director</span>
                    </div>
                    <div className="font-bold text-slate-800 dark:text-slate-100 truncate mt-0.5" title={currentMovie.director}>
                      {currentMovie.director || 'N/A'}
                    </div>
                  </div>
                  <div className="bg-white/90 dark:bg-slate-900/80 px-3 py-2 rounded-xl border border-slate-200/70 dark:border-white/10">
                    <div className="text-[10px] uppercase font-mono text-slate-400 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-[#00D1B2]" />
                      <span>Release Year</span>
                    </div>
                    <div className="font-bold text-slate-800 dark:text-slate-100 font-mono mt-0.5">
                      {currentMovie.year}
                    </div>
                  </div>
                  <div className="bg-white/90 dark:bg-slate-900/80 px-3 py-2 rounded-xl border border-slate-200/70 dark:border-white/10">
                    <div className="text-[10px] uppercase font-mono text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-purple-500" />
                      <span>Runtime</span>
                    </div>
                    <div className="font-bold text-slate-800 dark:text-slate-100 font-mono mt-0.5">
                      {currentMovie.runtime || '2h 05m'}
                    </div>
                  </div>
                  <div className="bg-white/90 dark:bg-slate-900/80 px-3 py-2 rounded-xl border border-slate-200/70 dark:border-white/10">
                    <div className="text-[10px] uppercase font-mono text-slate-400 flex items-center gap-1">
                      <Globe className="w-3 h-3 text-blue-500" />
                      <span>Language</span>
                    </div>
                    <div className="font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                      {currentMovie.language}
                    </div>
                  </div>
                </div>

                {/* Genres, Moods & Narrative Themes */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {currentMovie.genres?.map(g => (
                    <span key={g} className="px-2.5 py-1 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-bold">
                      {g}
                    </span>
                  ))}
                  {currentMovie.mood?.map(m => (
                    <span key={m} className="px-2.5 py-1 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#E75A3C] border border-orange-200/80 dark:border-orange-800/60 text-[11px] font-bold">
                      ✦ {m}
                    </span>
                  ))}
                  {currentMovie.themes?.slice(0, 6).map(t => (
                    <span key={t} className="px-2.5 py-1 rounded-md bg-white/90 dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 text-[10px] font-mono text-slate-600 dark:text-slate-300">
                      #{t}
                    </span>
                  ))}
                </div>

                {/* Full Synopsis */}
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-editorial leading-relaxed">
                  {currentMovie.overview}
                </p>

                {/* Quick Actions */}
                <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-end gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        audioSynthesizer.playBookmarkSound();
                        onToggleWatchlist(currentMovie);
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${watchlist.some(w => w.id === currentMovie.id)
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                          : 'bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-white/10'
                        }`}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${watchlist.some(w => w.id === currentMovie.id) ? 'fill-current' : ''}`} />
                      <span>{watchlist.some(w => w.id === currentMovie.id) ? 'Saved' : 'Save'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        audioSynthesizer.playSelectSound();
                        onSelectMovie(currentMovie);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#E75A3C] hover:bg-[#D44E32] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>Trailer & Details</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Pick Chips */}
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-2 flex-wrap justify-between">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-slate-400 font-semibold mr-1">Quick Select:</span>
              {quickPickFilms.map(chip => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    audioSynthesizer.playSelectSound();
                    setSelectedMovieId(chip.id);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer border ${chip.id === currentMovie.id
                      ? 'bg-[#E75A3C] text-white border-[#E75A3C] shadow-xs'
                      : 'bg-[#F1F3F5] hover:bg-[#E9ECEF] text-slate-700 border-slate-200'
                    }`}
                >
                  {chip.title}
                </button>
              ))}
            </div>

            {/* Optional Collapsible Algorithm Tuning */}
            <button
              type="button"
              onClick={() => setShowAdvancedTuning(!showAdvancedTuning)}
              className="text-xs font-semibold text-slate-500 hover:text-[#E75A3C] flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Sliders className="w-3 h-3 text-[#E75A3C]" />
              <span>{showAdvancedTuning ? 'Hide Controls' : 'Algorithm Tuning'}</span>
            </button>
          </div>

          {/* Collapsible Advanced Tuning Panel */}
          {showAdvancedTuning && (
            <div className="mt-3.5 pt-3.5 border-t border-slate-100 bg-[#F8F9FA] p-3.5 rounded-xl border border-slate-200/80 animate-in fade-in duration-150">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-bold text-slate-700 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-[#E75A3C]" />
                  <span>Hybrid Balance Weight (α):</span>
                </span>
                <span className="font-extrabold text-[#E75A3C] font-mono">
                  {(alpha * 100).toFixed(0)}% Content-Based / {((1 - alpha) * 100).toFixed(0)}% Collaborative Filtering
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={alpha}
                onChange={e => setAlpha(parseFloat(e.target.value))}
                className="w-full accent-[#E75A3C] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-medium mt-1">
                <span>0.0 (Pure Audience Collaborative Taste)</span>
                <span>0.5 (Balanced Hybrid)</span>
                <span>1.0 (Pure Narrative Plot DNA)</span>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}

