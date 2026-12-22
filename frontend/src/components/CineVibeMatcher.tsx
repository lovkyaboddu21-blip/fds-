import React, { useState, useMemo, useEffect } from 'react';
import { 
  Sparkles, 
  Flame, 
  Brain, 
  Heart, 
  Laugh, 
  Moon, 
  Crown, 
  Sliders, 
  Star, 
  Bookmark, 
  Eye, 
  Check, 
  Filter,
  Film,
  ArrowLeft
} from 'lucide-react';
import { Movie } from '../types';
import { MOVIES } from '../catalog_store/catalog';
import { VISIT_SHUFFLED_MOVIES } from '../engine/recommendationEngine';
import MoviePoster from './MoviePoster';
import { audioSynthesizer } from '../utils/audioSynthesizer';

interface CineVibeMatcherProps {
  onSelectMovie: (movie: Movie) => void;
  onOpenDetails: (movie: Movie) => void;
  onBack: () => void;
  watchlist: Movie[];
  onToggleWatchlist: (movie: Movie) => void;
}

interface VibeProfile {
  id: string;
  name: string;
  tagline: string;
  emoji: string;
  primary: string[];
  secondary: string[];
  keywords: string[];
}

const VIBE_PROFILES: VibeProfile[] = [
  {
    id: 'adrenaline',
    name: 'Action Movies',
    tagline: 'Fast-paced fights, chases & thrilling moments',
    emoji: '🚀',
    primary: ['Action', 'Thriller'],
    secondary: ['Adventure'],
    keywords: ['action', 'chase', 'fight', 'heist', 'hunt', 'hero', 'battle', 'war', 'spy', 'weapon', 'danger']
  },
  {
    id: 'mindbending',
    name: 'Sci-Fi & Mystery',
    tagline: 'Smart twists, mysteries & future stories',
    emoji: '🧠',
    primary: ['Sci-Fi', 'Mystery'],
    secondary: ['Thriller'],
    keywords: ['sci-fi', 'space', 'twist', 'mystery', 'investigation', 'future', 'time', 'secret', 'puzzle', 'reality', 'mind']
  },
  {
    id: 'emotional',
    name: 'Drama & Romance',
    tagline: 'Emotional stories, love & family bonds',
    emoji: '🎭',
    primary: ['Drama', 'Romance'],
    secondary: [],
    keywords: ['drama', 'romance', 'love', 'emotional', 'family', 'heart', 'relationship', 'tragedy', 'poignant', 'couple']
  },
  {
    id: 'purefun',
    name: 'Comedy Movies',
    tagline: 'Fun, lighthearted & feel-good movies',
    emoji: '😂',
    primary: ['Comedy'],
    secondary: ['Adventure', 'Animation'],
    keywords: ['funny', 'laugh', 'humor', 'friendship', 'wholesome', 'comedy', 'humorous', 'entertaining', 'rom-com', 'fun']
  },
  {
    id: 'gritty',
    name: 'Crime & Thriller',
    tagline: 'Crime stories, police cases & suspense',
    emoji: '🕯️',
    primary: ['Crime'],
    secondary: ['Thriller', 'Mystery'],
    keywords: ['crime', 'gangster', 'underworld', 'mafia', 'cop', 'police', 'revenge', 'dark', 'gritty', 'murder', 'serial']
  },
  {
    id: 'mythic',
    name: 'Fantasy & History',
    tagline: 'Epic stories, kingdoms & historical tales',
    emoji: '👑',
    primary: ['Fantasy', 'History'],
    secondary: ['Action', 'Adventure', 'Drama'],
    keywords: ['mythology', 'kingdom', 'warrior', 'period', 'epic', 'legend', 'ancient', 'empire', 'historical', 'gods']
  }
];

export default function CineVibeMatcher({
  onSelectMovie,
  onOpenDetails,
  onBack,
  watchlist,
  onToggleWatchlist
}: CineVibeMatcherProps) {
  const [selectedVibeId, setSelectedVibeId] = useState<string>('purefun');
  const [pacing, setPacing] = useState<'any' | 'fast' | 'slow'>('any');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState<number>(24);

  useEffect(() => {
    setVisibleCount(24);
  }, [selectedVibeId, pacing, selectedLanguage]);

  const activeVibe = VIBE_PROFILES.find(v => v.id === selectedVibeId) || VIBE_PROFILES[3];

  // Compute matched movies dynamically from the per-visit shuffled catalog
  const matchingMovies = useMemo(() => {
    return VISIT_SHUFFLED_MOVIES
      .map(movie => {
        // Language filter check first
        if (selectedLanguage !== 'all' && movie.language.toLowerCase() !== selectedLanguage.toLowerCase()) {
          return null;
        }

        let score = 0;
        const reasons: string[] = [];

        // 1. Primary genre match (+70 pts)
        const primaryMatches = (movie.genres || []).filter(g =>
          activeVibe.primary.some(p => p.toLowerCase() === g.toLowerCase())
        );
        if (primaryMatches.length > 0) {
          score += 70;
          reasons.push(primaryMatches.join(', '));
        }

        // 2. Secondary genre match (+25 pts)
        const secondaryMatches = (movie.genres || []).filter(g =>
          activeVibe.secondary.some(s => s.toLowerCase() === g.toLowerCase())
        );
        if (secondaryMatches.length > 0) {
          score += 25;
          if (primaryMatches.length === 0) reasons.push(secondaryMatches.join(', '));
        }

        // 3. Keyword scan in overview + themes (+15 pts per keyword)
        const textToSearch = `${movie.overview || ''} ${(movie.themes || []).join(' ')} ${(movie.mood || []).join(' ')}`.toLowerCase();
        let keywordHits = 0;
        for (const kw of activeVibe.keywords) {
          if (textToSearch.includes(kw)) {
            keywordHits++;
            score += 15;
            if (keywordHits >= 2) break; // cap at 30 pts
          }
        }

        // If no primary genre, no secondary genre, and no keyword hits, skip movie
        if (score === 0) return null;

        // 4. Pacing modifier
        const runtimeMins = parseInt(movie.runtime) || 135;
        if (pacing === 'fast' && runtimeMins < 145) score += 15;
        if (pacing === 'slow' && runtimeMins >= 145) score += 15;

        // 5. Rating quality addition
        score += Math.round((movie.rating || 7.5) * 4);

        // Normalize match percentage between 75% and 99%
        const matchPercent = Math.min(99, Math.max(75, Math.round(score / 1.3)));

        return {
          movie,
          matchPercent,
          reason: reasons.length > 0 ? reasons.join(' & ') : `${activeVibe.name} Alignment`
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => b.matchPercent - a.matchPercent);
  }, [activeVibe, pacing, selectedLanguage]);

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-in fade-in duration-200">
      
      {/* Top Banner */}
      <div className="mb-8 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="mb-4">
          <button
            type="button"
            onClick={() => {
              audioSynthesizer.playHoverSound();
              onBack();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 text-xs font-bold transition shadow-2xs cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Catalog</span>
          </button>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-400 text-xs font-bold mb-3">
          <Sparkles className="w-3.5 h-3.5" />
          <span>AI CineVibe • Intuitive Mood Matching Engine</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
          What Are You In The Mood For?
        </h1>
        <p className="text-slate-600 dark:text-slate-400 text-sm mt-1 max-w-2xl">
          Pick your emotional wavelength and pacing preference. Our neural vector mapping scans the {MOVIES.length.toLocaleString()} master film archive to deliver tailored cinematic journeys.
        </p>
      </div>

      {/* Vibe Selection Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4 mb-8">
        {VIBE_PROFILES.map((vibe) => {
          const isSelected = vibe.id === selectedVibeId;
          return (
            <button
              key={vibe.id}
              type="button"
              onClick={() => {
                audioSynthesizer.playSelectSound();
                setSelectedVibeId(vibe.id);
              }}
              className={`p-4 sm:p-5 rounded-2xl text-left transition-all duration-300 cursor-pointer border relative overflow-hidden group ${
                isSelected
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-[0_8px_30px_rgba(0,209,178,0.25)] ring-2 ring-[#00D1B2] scale-[1.03]'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-md hover:-translate-y-1'
              }`}
            >
              <div className="text-3xl mb-2.5 transform group-hover:scale-115 transition-transform duration-300 ease-out">{vibe.emoji}</div>
              <div className={`font-black text-sm tracking-tight leading-snug font-display ${
                isSelected ? 'text-white dark:text-slate-900' : 'text-slate-900 dark:text-white'
              }`}>{vibe.name}</div>
              <div className={`text-[10px] mt-1.5 line-clamp-2 leading-relaxed ${
                isSelected ? 'text-slate-300 dark:text-slate-600 font-medium' : 'text-slate-400 dark:text-slate-500'
              }`}>
                {vibe.tagline}
              </div>

              {isSelected && (
                <div className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-[#00D1B2] shadow-[0_0_8px_#00D1B2] animate-pulse" />
              )}
            </button>
          );
        })}
      </div>

      {/* Pacing & Language Micro-Filters */}
      <div className="bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 mb-8 flex flex-wrap items-center justify-between gap-4">
        
        {/* Pacing Filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-purple-600" />
            <span>Pacing:</span>
          </span>
          <div className="inline-flex rounded-xl bg-white dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700 text-xs font-bold">
            {[
              { id: 'any', label: 'Any Pacing' },
              { id: 'fast', label: 'Fast & Relentless (<145m)' },
              { id: 'slow', label: 'Slow-Burn & Deep (145m+)' }
            ].map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  audioSynthesizer.playHoverSound();
                  setPacing(p.id as any);
                }}
                className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                  pacing === p.id 
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-2xs' 
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Language Filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5 text-orange-500" />
            <span>Language:</span>
          </span>
          <div className="inline-flex rounded-xl bg-white dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700 text-xs font-bold">
            {['all', 'Telugu', 'Hindi', 'Tamil', 'Malayalam', 'English'].map(lang => (
              <button
                key={lang}
                type="button"
                onClick={() => {
                  audioSynthesizer.playHoverSound();
                  setSelectedLanguage(lang);
                }}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer capitalize ${
                  selectedLanguage === lang 
                    ? 'bg-[#E75A3C] text-white shadow-2xs' 
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

      </div>

      {/* Recommended Films Grid */}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <span>{activeVibe.emoji}</span>
            <span>Matched {activeVibe.name} Recommendations</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Showing top curated matches with high vibe resonance score
          </p>
        </div>
        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full">
          {matchingMovies.length} Films Ready
        </span>
      </div>

      {matchingMovies.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8">
          <div className="text-4xl mb-3">🎬</div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">No films matching this language and pacing filter</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Try switching to &quot;All&quot; languages or &quot;Any Pacing&quot;</p>
          <button
            type="button"
            onClick={() => {
              setSelectedLanguage('all');
              setPacing('any');
            }}
            className="mt-4 px-4 py-2 rounded-xl bg-[#E75A3C] text-white text-xs font-bold cursor-pointer hover:bg-[#D44A2D] transition"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-5">
          {matchingMovies.slice(0, visibleCount).map(({ movie, matchPercent, reason }) => {
            const isSaved = watchlist.some(w => w.id === movie.id);

            return (
              <div 
                key={movie.id}
                className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col"
              >
                {/* Poster container */}
                <div 
                  className="relative aspect-[2/3] overflow-hidden bg-slate-950 cursor-pointer"
                  onClick={() => {
                    audioSynthesizer.playSelectSound();
                    onSelectMovie(movie);
                  }}
                >
                  <MoviePoster 
                    movie={movie} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                  />

                  {/* Vibe Match Badge */}
                  <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-md border border-white/20 text-white font-black text-[11px] flex items-center gap-1 shadow-md">
                    <Sparkles className="w-3 h-3 text-[#00D1B2]" />
                    <span>{matchPercent}% Vibe Match</span>
                  </div>

                  {/* Watchlist Quick Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      audioSynthesizer.playSelectSound();
                      onToggleWatchlist(movie);
                    }}
                    className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer backdrop-blur-md shadow-md ${
                      isSaved
                        ? 'bg-[#E75A3C] text-white border border-[#E75A3C]'
                        : 'bg-black/60 text-white hover:bg-black/90 border border-white/20'
                    }`}
                    title={isSaved ? 'Remove from Watchlist' : 'Add to Watchlist'}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-white' : ''}`} />
                  </button>

                  {/* Hover overlay button */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                    <span className="px-4 py-2 rounded-xl bg-white text-slate-900 font-bold text-xs shadow-lg flex items-center gap-1.5 transform translate-y-2 group-hover:translate-y-0 transition-transform">
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Journey</span>
                    </span>
                  </div>
                </div>

                {/* Card Footer Content */}
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold mb-1">
                      <span className="text-[#E75A3C] font-semibold">{movie.language}</span>
                      <span>{movie.year} • {movie.runtime}</span>
                    </div>
                    
                    <h3 
                      onClick={() => onSelectMovie(movie)}
                      className="font-black text-sm text-slate-900 dark:text-white line-clamp-1 group-hover:text-[#E75A3C] transition-colors cursor-pointer"
                    >
                      {movie.title}
                    </h3>

                    <div className="flex items-center gap-1 mt-1 text-xs font-bold text-amber-500">
                      <Star className="w-3.5 h-3.5 fill-amber-500" />
                      <span>{movie.rating ? (movie.rating > 5 ? (movie.rating/2).toFixed(1) : movie.rating.toFixed(1)) : '4.5'} / 5</span>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-500 dark:text-slate-400 font-medium line-clamp-1">
                    <strong>Vibe Link: </strong>{reason}
                  </div>
                </div>

              </div>
            );
          })}
        </div>

        {visibleCount < matchingMovies.length && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={() => setVisibleCount(prev => prev + 24)}
              className="px-7 py-3 rounded-full bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-extrabold tracking-wide shadow-md transition-all hover:scale-105 cursor-pointer"
            >
              Load More Matches ({Math.min(visibleCount, matchingMovies.length)} of {matchingMovies.length})
            </button>
          </div>
        )}
        </>
      )}

    </div>
  );
}
