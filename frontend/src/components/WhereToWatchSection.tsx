import React, { useEffect, useState } from 'react';
import { Tv, ExternalLink, ArrowUpRight } from 'lucide-react';
import { Movie } from '../types';
import {
  resolveWatchProviders,
  WatchProviderItem,
  WatchProvidersResult
} from '../utils/watchProvidersLookup';

interface WhereToWatchSectionProps {
  movie: Movie;
  compact?: boolean;
}

/**
 * Collapses duplicate tier/channel variants from JustWatch/TMDB into a single
 * clean canonical platform name (e.g. "Amazon Prime Video with Ads" -> "Prime Video").
 */
function getCanonicalPlatform(rawName: string): { key: string; displayName: string } {
  const n = rawName.toLowerCase().trim();

  if (n.includes('mx player')) return { key: 'mxplayer', displayName: 'MX Player' };
  if (n.includes('sonyliv') || n.includes('sony liv')) return { key: 'sonyliv', displayName: 'SonyLIV' };
  if (n.includes('zee5')) return { key: 'zee5', displayName: 'ZEE5' };
  if (n.includes('jiohotstar') || n.includes('hotstar')) return { key: 'jiohotstar', displayName: 'JioHotstar' };
  if (n.includes('prime video') || n === 'amazon video' || n === 'amazon') {
    return { key: 'prime', displayName: 'Prime Video' };
  }
  if (n.includes('netflix')) return { key: 'netflix', displayName: 'Netflix' };
  if (n.includes('apple tv')) return { key: 'appletv', displayName: 'Apple TV+' };
  if (n.includes('jiocinema') || n.includes('jio cinema')) return { key: 'jiocinema', displayName: 'JioCinema' };
  if (n.includes('aha')) return { key: 'aha', displayName: 'Aha' };
  if (n.includes('sun nxt')) return { key: 'sunnxt', displayName: 'Sun NXT' };
  if (n.includes('vi movies')) return { key: 'vi', displayName: 'Vi Movies & TV' };
  if (n.includes('lionsgate')) return { key: 'lionsgate', displayName: 'Lionsgate Play' };
  if (n.includes('youtube')) return { key: 'youtube', displayName: 'YouTube' };
  if (n.includes('google play')) return { key: 'googleplay', displayName: 'Google Play' };
  if (n.includes('manorama')) return { key: 'manorama', displayName: 'ManoramaMAX' };

  return { key: n, displayName: rawName.trim() };
}

const MAJOR_PLATFORMS = [
  'netflix',
  'prime',
  'jiohotstar',
  'sonyliv',
  'zee5',
  'aha',
  'appletv',
  'jiocinema'
];

function getPlatformRank(key: string): number {
  const idx = MAJOR_PLATFORMS.indexOf(key);
  return idx !== -1 ? idx : MAJOR_PLATFORMS.length + 1;
}

function dedupeProviders(
  items: WatchProviderItem[],
  alreadyShown: Set<string>
): (WatchProviderItem & { displayName: string; canonicalKey: string })[] {
  const result: (WatchProviderItem & { displayName: string; canonicalKey: string })[] = [];
  for (const item of items) {
    const { key, displayName } = getCanonicalPlatform(item.name);
    if (alreadyShown.has(key)) continue;
    alreadyShown.add(key);
    result.push({ ...item, displayName, canonicalKey: key });
  }
  // Always sort major OTTs (Netflix, Prime Video, JioHotstar, SonyLIV, ZEE5, Aha) first
  result.sort((a, b) => getPlatformRank(a.canonicalKey) - getPlatformRank(b.canonicalKey));

  // If any major platform is available, show only major platforms; otherwise fall back to others
  const majorOnly = result.filter((p) => MAJOR_PLATFORMS.includes(p.canonicalKey));
  return majorOnly.length > 0 ? majorOnly : result;
}

function ProviderBadge({
  provider,
  displayName,
  fallbackLink
}: {
  provider: WatchProviderItem;
  displayName: string;
  fallbackLink?: string | null;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const href = provider.url || fallbackLink || undefined;

  const badgeInner = (
    <>
      {provider.logo && !imgFailed ? (
        <img
          src={provider.logo}
          alt={displayName}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-7 h-7 rounded-lg object-cover shrink-0 shadow-xs"
        />
      ) : (
        <div
          className="w-7 h-7 rounded-lg text-white text-[10px] font-black flex items-center justify-center shrink-0"
          style={{ backgroundColor: provider.color || '#00A38B' }}
        >
          {provider.short || <Tv className="w-3.5 h-3.5" />}
        </div>
      )}
      <span className="text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
        {displayName}
      </span>
      {href && (
        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#00D1B2] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
      )}
    </>
  );

  const baseClass =
    'group inline-flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-white/10 shadow-xs hover:shadow-md hover:border-[#00D1B2]/70 hover:-translate-y-0.5 transition-all duration-200';

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={baseClass}
        title={`Watch on ${displayName}`}
      >
        {badgeInner}
      </a>
    );
  }

  return (
    <div className={baseClass} title={displayName}>
      {badgeInner}
    </div>
  );
}

function ProviderGroup({
  label,
  items,
  fallbackLink
}: {
  label: string;
  items: (WatchProviderItem & { displayName: string; canonicalKey: string })[];
  fallbackLink?: string | null;
}) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
        {label}
      </div>
      <div className="flex flex-wrap gap-2.5">
        {items.map((provider) => (
          <ProviderBadge
            key={`${label}-${provider.canonicalKey}`}
            provider={provider}
            displayName={provider.displayName}
            fallbackLink={fallbackLink}
          />
        ))}
      </div>
    </div>
  );
}

export default function WhereToWatchSection({ movie, compact = false }: WhereToWatchSectionProps) {
  const [providers, setProviders] = useState<WatchProvidersResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setProviders(null);

    resolveWatchProviders(movie, 'IN')
      .then((res) => {
        if (active) {
          setProviders(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [movie.id, movie.tmdbId, movie.title, movie.year]);

  if (loading) {
    return (
      <div className={compact ? 'space-y-2' : 'space-y-3'}>
        <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <Tv className="w-3.5 h-3.5 text-[#00D1B2]" />
          Where to Watch (IN)
        </h4>
        <div className="flex gap-2.5">
          <div className="h-10 w-32 rounded-xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
          <div className="h-10 w-28 rounded-xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
        </div>
      </div>
    );
  }

  // Deduplicate canonical brands across Stream -> Rent -> Buy
  const seenBrands = new Set<string>();
  const streamItems = dedupeProviders(providers?.flatrate || [], seenBrands);
  const rentItems = dedupeProviders(providers?.rent || [], seenBrands);
  const buyItems = dedupeProviders(providers?.buy || [], seenBrands);

  const hasListed = streamItems.length > 0 || rentItems.length > 0 || buyItems.length > 0;

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <Tv className="w-3.5 h-3.5 text-[#00D1B2]" />
          Where to Watch ({providers?.region || 'IN'})
        </h4>
        {providers?.link && (
          <a
            href={providers.link}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-semibold text-[#00A38B] dark:text-[#00D1B2] hover:underline inline-flex items-center gap-1 shrink-0"
          >
            More info
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      {hasListed ? (
        <div className="space-y-3">
          <ProviderGroup label="Stream" items={streamItems} fallbackLink={providers?.link} />
          <ProviderGroup label="Rent" items={rentItems} fallbackLink={providers?.link} />
          <ProviderGroup label="Buy" items={buyItems} fallbackLink={providers?.link} />
        </div>
      ) : (
        <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400">
          <Tv className="w-4 h-4 text-slate-400 shrink-0" />
          <span>Not currently streaming on OTT in {providers?.region || 'IN'}</span>
        </div>
      )}
    </div>
  );
}
