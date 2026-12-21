export interface StaticOttPlatform {
  id: number;
  name: string;
  color: string;
  short: string;
  url: string;
}

const PLATFORMS: Record<string, StaticOttPlatform> = {
  netflix: {
    id: 8,
    name: 'Netflix',
    color: '#E50914',
    short: 'N',
    url: 'https://www.netflix.com/search?q='
  },
  prime: {
    id: 119,
    name: 'Prime Video',
    color: '#00A8E1',
    short: 'P',
    url: 'https://www.primevideo.com/search/ref=atv_nb_sr?phrase='
  },
  hotstar: {
    id: 122,
    name: 'JioHotstar',
    color: '#1F80E0',
    short: 'J',
    url: 'https://www.hotstar.com/in/explore?search_query='
  },
  sonyliv: {
    id: 237,
    name: 'SonyLIV',
    color: '#F5A623',
    short: 'S',
    url: 'https://www.sonyliv.com/search?search='
  },
  zee5: {
    id: 232,
    name: 'ZEE5',
    color: '#8230C6',
    short: 'Z5',
    url: 'https://www.zee5.com/search?q='
  },
  aha: {
    id: 532,
    name: 'Aha',
    color: '#FF6B00',
    short: 'A',
    url: 'https://www.aha.video/search?q='
  },
  apple: {
    id: 2,
    name: 'Apple TV+',
    color: '#111827',
    short: 'TV',
    url: 'https://tv.apple.com/in/search?term='
  }
};

/**
 * Curated offline OTT streaming availability (India) used when the live TMDB
 * API is unreachable or blocked on the user's network.
 */
const TITLE_OTT_MAP: Record<string, string[]> = {
  // Telugu
  'rrr': ['netflix', 'hotstar', 'zee5'],
  'baahubali: the beginning': ['hotstar', 'netflix'],
  'bahubali: the beginning': ['hotstar', 'netflix'],
  'baahubali 2: the conclusion': ['hotstar', 'netflix'],
  'bahubali 2: the conclusion': ['hotstar', 'netflix'],
  'kalki 2898 ad': ['prime', 'netflix'],
  'pushpa: the rise': ['prime'],
  'salaar': ['netflix', 'hotstar'],
  'salaar: part 1 - ceasefire': ['netflix', 'hotstar'],
  'hi nanna': ['netflix'],
  'sita ramam': ['prime', 'hotstar'],
  'jersey': ['zee5'],
  'eega': ['hotstar', 'prime'],
  'arjun reddy': ['prime'],
  'rangasthalam': ['prime'],
  'magadheera': ['aha'],
  'devara': ['netflix'],
  'guntur kaaram': ['netflix'],
  'hanu-man': ['zee5', 'hotstar'],
  'dasara': ['netflix'],
  'ante sundaraniki': ['netflix'],
  'major': ['netflix'],
  'agent sai srinivasa athreya': ['prime'],
  'mahanati': ['prime'],
  'c/o kancharapalem': ['netflix'],
  'mathu vadalara': ['prime'],
  'goodachari': ['prime'],
  'evaru': ['prime'],
  'drushyam': ['hotstar'],
  'bommarillu': ['aha'],
  'anand': ['prime'],
  'nuvvostanante nenoddantana': ['hotstar'],
  'bhale bhale magadivoy': ['aha', 'hotstar'],
  'gamyam': ['aha'],
  'aha naa pellanta': ['aha'],
  'happy days': ['aha'],
  'malliswari': ['hotstar'],
  'tholi prema': ['prime', 'aha'],
  'kantara': ['prime'],
  'k.g.f: chapter 2': ['prime'],
  'mayabazar': ['aha'],
  'shiva': ['prime'],
  'pokiri': ['hotstar'],
  // Hindi
  '3 idiots': ['prime'],
  'dangal': ['prime'],
  'andhadhun': ['netflix'],
  'drishyam': ['hotstar'],
  'jawan': ['netflix'],
  'pathaan': ['prime'],
  'animal': ['netflix'],
  '12th fail': ['hotstar'],
  'tumbbad': ['prime'],
  'gully boy': ['prime'],
  'zindagi na milegi dobara': ['netflix'],
  'lagaan': ['netflix'],
  'swades': ['netflix'],
  'taare zameen par': ['netflix'],
  'queen': ['netflix'],
  'stree': ['hotstar'],
  'stree 2': ['prime'],
  'lapataa ladies': ['netflix'],
  'chhichhore': ['hotstar'],
  'kahaani': ['prime'],
  'talaash: the answer lies within': ['netflix'],
  'badla': ['netflix'],
  'gangs of wasseypur': ['prime'],
  'article 15': ['netflix'],
  'sholay': ['prime'],
  'dilwale dulhania le jayenge': ['prime'],
  // Malayalam
  'manjummel boys': ['hotstar'],
  'avesham': ['prime'],
  'aavesham': ['prime'],
  'premam': ['hotstar'],
  'bramayugam': ['sonyliv'],
  'drishyam 2': ['prime'],
  'kumbalangi nights': ['prime'],
  'bangalore days': ['hotstar'],
  'minnal murali': ['netflix'],
  'jallikattu': ['prime'],
  '2018': ['sonyliv'],
  'lucifer': ['prime'],
  'hridayam': ['hotstar'],
  'mukundan unni associates': ['hotstar'],
  'aadujeevitham': ['netflix'],
  'the goat life': ['netflix'],
  'anjaam pathiraa': ['aha'],
  'iratta': ['netflix'],
  'memories': ['hotstar'],
  'kishkindha kaandam': ['hotstar'],
  'nayattu': ['netflix'],
  // Tamil
  'vikram': ['hotstar'],
  'leo': ['netflix'],
  'jailer': ['prime'],
  'kaithi': ['hotstar', 'sonyliv'],
  'soorarai pottru': ['prime'],
  'jai bhim': ['prime'],
  'maharaja': ['netflix'],
  '96': ['prime'],
  'vada chennai': ['hotstar'],
  'asuran': ['prime'],
  'ratsasan': ['hotstar'],
  'super deluxe': ['netflix'],
  'ponniyin selvan': ['prime'],
  'master': ['prime'],
  'vikram vedha': ['hotstar', 'zee5'],
  'thani oruvan': ['hotstar'],
  'nayakan': ['prime'],
  // English
  'inception': ['prime', 'netflix'],
  'interstellar': ['prime', 'netflix'],
  'the dark knight': ['prime', 'netflix'],
  'oppenheimer': ['hotstar', 'prime'],
  'dune': ['prime', 'netflix'],
  'dune: part two': ['prime', 'netflix'],
  'avengers: endgame': ['hotstar'],
  'spider-man: into the spider-verse': ['netflix'],
  'spider-man: across the spider-verse': ['netflix'],
  'parasite': ['sonyliv', 'prime'],
  'the shawshank redemption': ['prime'],
  'pulp fiction': ['prime'],
  'fight club': ['prime'],
  'the matrix': ['prime', 'netflix'],
  'joker': ['prime'],
  'top gun: maverick': ['prime', 'netflix'],
  'john wick': ['prime'],
  'everything everywhere all at once': ['sonyliv', 'prime'],
  'whiplash': ['prime'],
  'blade runner 2049': ['prime', 'netflix'],
  'forrest gump': ['prime', 'netflix'],
  'the godfather': ['prime'],
  'harry potter and the sorcerer\'s stone': ['hotstar', 'prime'],
  'harry potter and the philosopher\'s stone': ['hotstar', 'prime'],
  'harry potter and the chamber of secrets': ['hotstar', 'prime'],
  'harry potter and the prisoner of azkaban': ['hotstar', 'prime'],
  'harry potter and the goblet of fire': ['hotstar', 'prime'],
  'harry potter and the half-blood prince': ['hotstar', 'prime']
};

function normalizeTitle(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Returns exact curated OTT platforms (India) when a movie is in TITLE_OTT_MAP.
 * Never guesses or assigns random platforms so users are never sent to the wrong OTT.
 */
export function getFallbackOttProviders(
  title: string
): { platforms: StaticOttPlatform[]; exact: boolean } {
  const key = normalizeTitle(title);
  const exactKeys = TITLE_OTT_MAP[key];
  if (exactKeys && exactKeys.length > 0) {
    return {
      platforms: exactKeys.map((k) => PLATFORMS[k]).filter(Boolean),
      exact: true
    };
  }
  return { platforms: [], exact: false };
}
