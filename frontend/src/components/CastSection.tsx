import React, { useState, useEffect } from 'react';
import { CastMember } from '../types';

interface CastPortraitCardProps {
  actor: CastMember;
  compact?: boolean;
}

const wikiAvatarCache = new Map<string, string | null>();

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getAvatarGradient(name: string): string {
  const gradients = [
    'from-teal-500/80 via-cyan-600/80 to-slate-900',
    'from-orange-500/80 via-rose-600/80 to-slate-900',
    'from-indigo-500/80 via-blue-600/80 to-slate-900',
    'from-emerald-500/80 via-teal-700/80 to-slate-900',
    'from-violet-500/80 via-purple-700/80 to-slate-900',
    'from-amber-500/80 via-orange-600/80 to-slate-900'
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return gradients[hash % gradients.length];
}

function normalizePersonName(name: string): string {
  return name
    .replace(/\s*\([^)]*\)\s*/g, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

async function fetchWikipediaPortrait(name: string): Promise<string | null> {
  const key = normalizePersonName(name);
  if (!key) return null;
  if (wikiAvatarCache.has(key)) return wikiAvatarCache.get(key) ?? null;

  try {
    // Only match exact Wikipedia titles (never fuzzy search, which can return the wrong actor)
    const titlesToTry = [
      name.trim(),
      `${name.trim()} (actor)`,
      `${name.trim()} (actress)`
    ].map(encodeURIComponent).join('|');

    const url = `https://en.wikipedia.org/w/api.php?action=query&titles=${titlesToTry}&prop=pageimages&piprop=thumbnail&pithumbsize=400&redirects=1&format=json&origin=*`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) {
      wikiAvatarCache.set(key, null);
      return null;
    }
    const data = await res.json();
    const pages = data?.query?.pages;
    if (pages) {
      for (const page of Object.values(pages) as { title?: string; thumbnail?: { source?: string } }[]) {
        if (!page?.title || !page?.thumbnail?.source) continue;
        // Double-check normalized title matches the actor name so redirects never show the wrong person
        if (normalizePersonName(page.title) === key) {
          wikiAvatarCache.set(key, page.thumbnail.source);
          return page.thumbnail.source;
        }
      }
    }
  } catch {
    // Ignore network errors — fall back cleanly to styled monogram card
  }
  wikiAvatarCache.set(key, null);
  return null;
}

function CastPortraitCard({ actor, compact = false }: CastPortraitCardProps) {
  const [imgSrc, setImgSrc] = useState<string | null>(actor.avatar || null);
  const [triedWiki, setTriedWiki] = useState(false);

  useEffect(() => {
    let active = true;
    if (actor.avatar) {
      setImgSrc(actor.avatar);
      setTriedWiki(false);
    } else {
      setImgSrc(null);
      setTriedWiki(true);
      fetchWikipediaPortrait(actor.name).then((url) => {
        if (active && url) setImgSrc(url);
      });
    }
    return () => {
      active = false;
    };
  }, [actor.avatar, actor.name]);

  const handleImageError = () => {
    if (!triedWiki) {
      setTriedWiki(true);
      setImgSrc(null);
      fetchWikipediaPortrait(actor.name).then((url) => {
        if (url) setImgSrc(url);
      });
    } else {
      setImgSrc(null);
    }
  };

  return (
    <div
      className={`rounded-2xl overflow-hidden bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 shadow-xs transition-transform duration-200 hover:-translate-y-0.5 flex flex-col ${
        compact ? 'w-28 sm:w-32 shrink-0' : 'w-full'
      }`}
    >
      <div className="relative aspect-[3/4] w-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex items-center justify-center">
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={actor.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={handleImageError}
            className="w-full h-full object-cover object-top"
          />
        ) : (
          <div
            className={`w-full h-full bg-gradient-to-br ${getAvatarGradient(actor.name)} flex flex-col items-center justify-center p-3 text-center select-none`}
          >
            <div className="w-14 h-14 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center text-lg font-black text-white shadow-lg">
              {getInitials(actor.name)}
            </div>
            <span className="mt-2 text-[10px] font-mono uppercase tracking-wider text-white/75">
              No Photo
            </span>
          </div>
        )}
      </div>

      <div className="p-2.5 sm:p-3 text-left flex-1">
        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
          {actor.name}
        </div>
        {actor.character && (
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2 leading-tight">
            {actor.character}
          </div>
        )}
      </div>
    </div>
  );
}

interface CastSectionProps {
  cast: CastMember[];
  compact?: boolean;
}

/**
 * Displays billed cast members as large 3:4 portrait cards with actor name and character role.
 */
export default function CastSection({ cast, compact = false }: CastSectionProps) {
  if (!cast || cast.length === 0) return null;

  return (
    <div className="text-left">
      <h4
        className={
          compact
            ? 'text-xs font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3'
            : 'text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight font-display mb-4'
        }
      >
        Top Billed Cast
      </h4>

      {compact ? (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {cast.map((actor, idx) => (
            <CastPortraitCard key={`${actor.name}-${idx}`} actor={actor} compact />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
          {cast.map((actor, idx) => (
            <CastPortraitCard key={`${actor.name}-${idx}`} actor={actor} />
          ))}
        </div>
      )}
    </div>
  );
}
