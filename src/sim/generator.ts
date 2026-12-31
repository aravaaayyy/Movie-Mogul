import { Genre, Person, ScriptCard, SeriesFormat, SocialNetwork, StreamingPlatform, TalentRole } from './types';
import { CRORE, LAKH, clamp } from './format';
import { recalculatePlatformValuation } from './economy';

const FIRST_NAMES_F = [
  'Aanya', 'Alisha', 'Amara', 'Anika', 'Avani', 'Bhavna', 'Charvi', 'Damini',
  'Esha', 'Gauri', 'Hema', 'Ira', 'Jhanvi', 'Kavya', 'Kriti', 'Lavanya',
  'Mahika', 'Mitali', 'Nandini', 'Natasha', 'Palak', 'Radhika', 'Reeva', 'Roshni',
  'Saanvi', 'Sakshi', 'Shalini', 'Simran', 'Sonali', 'Tanvi', 'Trisha', 'Vaani',
  'Veda', 'Vidya', 'Yashika', 'Zara', 'Camila', 'Claire', 'Hana', 'Maya',
];

const FIRST_NAMES_M = [
  'Aaryan', 'Abhay', 'Aditya', 'Akash', 'Aman', 'Angad', 'Aryan', 'Ashwin',
  'Chirag', 'Daksh', 'Darshan', 'Dev', 'Dhruv', 'Gautam', 'Harsh', 'Hridhaan',
  'Jai', 'Karthik', 'Krish', 'Lakshya', 'Madhav', 'Manav', 'Mihir', 'Nakul',
  'Nikhil', 'Parth', 'Pranav', 'Raghav', 'Reyansh', 'Rishabh', 'Samar', 'Sarthak',
  'Shaurya', 'Shivaay', 'Tanmay', 'Varun', 'Veer', 'Vihaan', 'Vivaan', 'Zain',
];

const FIRST_NAMES_NB = [
  'Ari', 'Devon', 'Kiran', 'Noor', 'Rani', 'Robin', 'Sage', 'Sam', 'Surya', 'Tej',
];

const LAST_NAMES = [
  'Acharya', 'Agarwal', 'Bhatt', 'Chauhan', 'Choudhary', 'Desai', 'Dutta', 'Garg',
  'Ghoshal', 'Goswami', 'Gupta', 'Jain', 'Joshi', 'Kapoor', 'Khanna', 'Khatri',
  'Kulkarni', 'Malhotra', 'Mehta', 'Menon', 'Mishra', 'Mukherjee', 'Nair', 'Nanda',
  'Pandey', 'Patel', 'Pathak', 'Pillai', 'Rajan', 'Rao', 'Rathore', 'Roy',
  'Saini', 'Sarkar', 'Saxena', 'Seth', 'Sharma', 'Shetty', 'Shukla', 'Singh',
  'Sinha', 'Sood', 'Tiwari', 'Trivedi', 'Varma', 'Vora', 'D’Costa', 'Fernandes',
];

const STUDIO_PREFIXES = [
  'Golden', 'Silver', 'Crimson', 'Monsoon', 'Marquee', 'Amber', 'Velvet', 'Sapphire',
  'Northstar', 'Harbour', 'Sunburst', 'Prism', 'Emerald', 'Obsidian', 'Mirage', 'Aurora',
  'Crestline', 'Starlight', 'Indigo', 'Copper', 'Sovereign', 'Cinder', 'Cinnamon', 'Solstice',
];

const STUDIO_SUFFIXES = [
  'Pictures', 'Films', 'Studios', 'Cinema', 'Productions', 'Reels', 'House',
  'Entertainment', 'Frame', 'Talkies', 'Works', 'Collective', 'Vision', 'Motion',
];

const AGENCY_NAMES = [
  'Meridian Talent', 'Indie Guild', 'Apex Artists', 'Crown Talent',
  'Monarch Mgmt', 'Titan Global', 'Spark Social', 'Marquee Representation',
  'FirstTake Artists', 'Horizon Casting',
];

const JOURNALIST_FIRST = ['Ananya', 'Rohan', 'Divya', 'Farhan', 'Smita', 'Vikrant', 'Nisha', 'Ritesh', 'Komal', 'Arjun'];
const JOURNALIST_LAST = ['Bose', 'Sengupta', 'Malhotra', 'Menon', 'Bhardwaj', 'Deshpande', 'Chaudhary', 'Kamat', 'Gill', 'Sarin'];
const OUTLETS = ['Cinema Chronicle', 'Screen Daily Wire', 'ReelRush Desk', 'TradeWire India', 'Box Office Journal', 'Studio Bulletin'];

const TITLE_ADJECTIVES: Record<Genre, string[]> = {
  Action: ['Iron', 'Red', 'Savage', 'Rogue', 'Broken', 'Final', 'Black', 'Rapid', 'Wild', 'Steel'],
  Comedy: ['Accidental', 'Chaotic', 'Awkward', 'Borrowed', 'Desperate', 'Lucky', 'Part-Time', 'Reluctant', 'Sunday', 'Double'],
  Drama: ['Quiet', 'Fading', 'Distant', 'Borrowed', 'Paper', 'Still', 'October', 'Silver', 'Hollow', 'Tender'],
  Horror: ['Hollow', 'Thirteenth', 'Silent', 'Withered', 'Midnight', 'Sunken', 'Pale', 'Forgotten', 'Red', 'Unseen'],
  Romance: ['Monsoon', 'Summer', 'Warm', 'Golden', 'Unfinished', 'Second', 'Late', 'Secret', 'Coastal', 'April'],
  Thriller: ['Blind', 'Narrow', 'Cold', 'Missing', 'Vanishing', 'Night', 'Glass', 'Double', 'Last', 'Shadow'],
  'Science Fiction': ['Orbital', 'Solar', 'Quantum', 'Deep', 'Synthetic', 'Zero', 'Parallel', 'Astral', 'Neon', 'Cobalt'],
  Fantasy: ['Gilded', 'Ashen', 'Shattered', 'Ancient', 'Wandering', 'Ember', 'Starlit', 'Crownless', 'Ivory', 'Silver'],
  Historical: ['Imperial', 'Last', 'Forgotten', 'Saffron', 'Bronze', 'Rebel', 'Winter', 'Grand', 'Sovereign', 'Painted'],
  Crime: ['Brass', 'Velvet', 'Dirty', 'Underground', 'Smoke', 'Shadow', 'Golden', 'Marked', 'Old', 'Night'],
  Family: ['Sunny', 'Happy', 'Little', 'Grand', 'Weekend', 'Homebound', 'Busy', 'Bright', 'Chai', 'Big'],
};

const TITLE_NOUNS: Record<Genre, string[]> = {
  Action: ['Meridian', 'Protocol', 'Harbour', 'Convoy', 'Horizon', 'Breach', 'Strike', 'Crossing', 'Run', 'Outpost'],
  Comedy: ['Flatmates', 'Wedding', 'Cousins', 'Intern', 'Roommate', 'Tour', 'Startup', 'Reunion', 'Neighbour', 'Club'],
  Drama: ['Postcards', 'Tide', 'Bridge', 'Window', 'Echo', 'Harbour', 'Seasons', 'Hours', 'Letters', 'Courtyard'],
  Horror: ['Corridor', 'Reel', 'Attic', 'Ward', 'Lantern', 'Basement', 'Mirror', 'Stairwell', 'Signal', 'Room'],
  Romance: ['Letters', 'Cafe', 'Train', 'Terrace', 'Sky', 'Dusk', 'Playlist', 'Promise', 'Shoreline', 'Song'],
  Thriller: ['Alibi', 'Frequency', 'Witness', 'Exit', 'Passenger', 'Loop', 'Ledger', 'Detour', 'Ferry', 'Cipher'],
  'Science Fiction': ['Relay', 'Drift', 'Meridian', 'Ring', 'Horizon', 'Ark', 'Vector', 'Beacon', 'Pulse', 'Station'],
  Fantasy: ['Citadel', 'Oath', 'Throne', 'Orchard', 'Scroll', 'Compass', 'Tide', 'Crown', 'Lantern', 'Gate'],
  Historical: ['Bazaar', 'Court', 'Telegraph', 'Fortress', 'Expedition', 'Letters', 'Rail', 'Dynasty', 'Monsoon', 'Harbour'],
  Crime: ['Syndicate', 'Ledger', 'Alley', 'Auction', 'Heist', 'Badge', 'Dock', 'Crown', 'Safehouse', 'Ransom'],
  Family: ['Courtyard', 'Bakery', 'Vacation', 'Tiffin', 'Kitchen', 'Club', 'House', 'Scooter', 'Festival', 'Street'],
};

const SERIES_SUFFIXES = ['Chronicles', 'Files', 'Diaries', 'District', 'Bureau', 'House', 'Line', 'Sessions', 'Project', 'Tapes'];

const MOVIE_LOGLINES: Record<Genre, string[]> = {
  Action: [
    'A disavowed harbour pilot crosses three borders in 36 hours to recover a stolen satellite key.',
    'An ex-bodyguard escorts a whistleblower through a locked-down metro city before dawn.',
    'Two rival stunt drivers must team up to dismantle a cartel operating inside an international rally.',
  ],
  Comedy: [
    'Four broke aspiring artists accidentally lease an apartment secretly wired for a live reality show.',
    'A strict wedding planner discovers both families have hired the same eccentric band on the same night.',
    'A timid accountant swaps phones with a famous influencer right before the biggest pitch of his life.',
  ],
  Drama: [
    'Two estranged siblings reunite over one rainy weekend to sell their grandfather’s fading single-screen cinema.',
    'A veteran orchestra conductor faces a career-ending diagnosis while mentoring a defiant prodigy.',
    'Three generations share one crumbling coastal home during the week a highway threatens to erase it.',
  ],
  Horror: [
    'A night-shift restoration crew uncovers an unfinished 1978 reel whose scenes begin unfolding in the theatre.',
    'A caretaker stranded at a hill-station sanitarium starts hearing tomorrow’s announcements on the intercom.',
    'Four college friends document a silent village where every mirror lags three seconds behind reality.',
  ],
  Romance: [
    'A cartographer and a lighthouse archivist fall in love through notes tucked inside out-of-print travel books.',
    'Two rival food critics keep bumping into each other at midnight street stalls while anonymously sabotaging one another.',
    'After missing the last ferry home, two strangers spend twelve honest hours mapping out the lives they almost lived.',
  ],
  Thriller: [
    'An insomniac sound engineer accidentally records a conspiracy inside the final midnight local train.',
    'A forensic accountant uncovers her own signature on a shell-company transfer dated six days in the future.',
    'A small-town pharmacist realises every missing person in the valley filled the same blank prescription.',
  ],
  'Science Fiction': [
    'When Earth’s orbital relay goes dark, a rookie navigator races a solar storm to reconnect humanity.',
    'A memory-repair technician finds a childhood afternoon deleted from every resident in Sector Four.',
    'Two engineers stationed on a deep-ocean dome detect a distress broadcast originating from their own future.',
  ],
  Fantasy: [
    'A mapmaker’s apprentice steals a lantern that reveals forgotten bridges floating above the monsoon clouds.',
    'When the river kingdom’s oath-bell cracks, a disgraced blacksmith must reforge it before the eclipse.',
    'An exiled herbalist strikes a bargain with a talking crow to rescue her brother from the glass citadel.',
  ],
  Historical: [
    'In 1929 Bombay, a bold telegraph clerk intercepts a coded message that sparks an underground press movement.',
    'A royal miniature painter secretly records the fall of an empire inside the borders of ceremonial scrolls.',
    'Two engineers race against monsoon floods to complete the last stone viaduct connecting the coast.',
  ],
  Crime: [
    'Inside a glittering auction house, a retired forger mentors a detective hunting the city’s sharpest syndicate.',
    'A night-cab driver finds a velvet ledger in his back seat listing every dirty deal in the harbour.',
    'When a beloved jeweller vanishes, his three competing heirs realise the vault was emptied six months ago.',
  ],
  Family: [
    'A retired baker reopens his neighbourhood shop with his tech-obsessed granddaughter to save the street festival.',
    'Three unruly cousins convert an old yellow scooter into a mobile library over one unforgettable summer.',
    'When a sudden storm cancels their luxury trip, an over-scheduled family discovers joy in a chaotic hometown reunion.',
  ],
};

const SERIES_LOGLINES: Record<Genre, string[]> = {
  Action: [
    'Each week an elite maritime rescue unit uncovers deeper links between offshore raids and a covert agency.',
    'A former courier builds an unlikely crew to run impossible extractions across neon border towns.',
  ],
  Comedy: [
    'Inside a hopelessly underfunded local newsroom, interns chase outrageous scoops while dodging their neurotic editor.',
    'Three generations of chaotic landlords clash over the tenants of a century-old apartment block.',
  ],
  Drama: [
    'Over one turbulent decade, rival theatre troupes fight for artistic survival inside a changing metropolis.',
    'Follow the intertwined lives of doctors, cooks, and night commuters inside a bustling port hospital.',
  ],
  Horror: [
    'An anthology of urban investigators tracks cursed broadcasts airing every Friday at 3:17 AM.',
    'A coastal boarding school hides a submerged cellar whose whispers return every monsoon season.',
  ],
  Romance: [
    'An ensemble of friends navigating late-night cafes, awkward first dates, and second chances across four seasons.',
    'Two podcasters debating modern love slowly realise they are falling for each other on air.',
  ],
  Thriller: [
    'An investigative journalist unravels a missing ferry signal that implicates politicians, cops, and her own brother.',
    'Every episode reveals a new witness testimony contradicting the same locked-room disappearance.',
  ],
  'Science Fiction': [
    'Colonists aboard a drifting research ring compete for oxygen, secrets, and control of the return beacon.',
    'A rogue archivist collects banned AI diaries that predict real-world collapses before they happen.',
  ],
  Fantasy: [
    'Four houses guard the monsoon gates as an ancient ember awakens beneath the sunken capital.',
    'A travelling troupe of illusionists discovers their stage tricks actually rewrite kingdom politics.',
  ],
  Historical: [
    'Chronicling the fierce rivalry between pioneering film studios and street musicians in 1940s cinema.',
    'Spies, merchants, and courtesans shape the fate of a bustling spice port across three dramatic seasons.',
  ],
  Crime: [
    'A sharp rookie prosecutor builds a multi-season case against a glittering shipping dynasty.',
    'Detectives inside the night precinct track a string of theatrical heists inspired by classic cinema.',
  ],
  Family: [
    'A warm-hearted saga following a sprawling bakery family juggling love, rivalry, and secret recipes.',
    'Four siblings inherit a chaotic holiday homestay and must keep guests smiling through every mishap.',
  ],
};

const EPISODE_TITLE_WORDS_A = [
  'Quiet', 'Broken', 'Red', 'First', 'Last', 'Hidden', 'Open', 'Cold', 'Warm', 'Silver',
  'Glass', 'Deep', 'Wrong', 'Thin', 'Dark', 'Bright', 'Fading', 'Sharp', 'Lost', 'Amber',
];

const EPISODE_TITLE_WORDS_B = [
  'Signal', 'Pact', 'Crossroads', 'Afterglow', 'Fracture', 'Shift', 'Walls', 'Echoes',
  'Trail', 'Turnaround', 'Ledger', 'Window', 'Harbour', 'Detour', 'Alibi', 'Bridge',
  'Lantern', 'Reel', 'Door', 'Return',
];

const LANGUAGES = ['Hindi', 'Hindi / English', 'English / Hindi', 'Pan-India', 'Tamil / Hindi', 'Bengali / Hindi'];
const TARGET_AUDIENCES: ScriptCard['targetAudience'][] = ['General', 'Youth', 'Adult', 'Family', 'Prestige'];

function pick<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function genId(prefix: string, rng: () => number): string {
  return `${prefix}-${Math.floor(rng() * 1e9).toString(36)}`;
}

export function randomPersonName(gender?: 'F' | 'M' | 'NB', rng: () => number = Math.random): string {
  const g = gender ?? pick(['F', 'M', 'NB'] as const, rng);
  const firstPool = g === 'F' ? FIRST_NAMES_F : g === 'M' ? FIRST_NAMES_M : FIRST_NAMES_NB;
  return `${pick(firstPool, rng)} ${pick(LAST_NAMES, rng)}`;
}

export function randomStudioName(rng: () => number = Math.random): string {
  return `${pick(STUDIO_PREFIXES, rng)} ${pick(STUDIO_SUFFIXES, rng)}`;
}

export function randomJournalist(rng: () => number = Math.random): { name: string; outlet: string } {
  return {
    name: `${pick(JOURNALIST_FIRST, rng)} ${pick(JOURNALIST_LAST, rng)}`,
    outlet: pick(OUTLETS, rng),
  };
}

export function randomMovieTitle(genre: Genre, rng: () => number = Math.random): string {
  const adj = pick(TITLE_ADJECTIVES[genre], rng);
  const noun = pick(TITLE_NOUNS[genre], rng);
  const pattern = rng();
  if (pattern < 0.72) return `${adj} ${noun}`;
  if (pattern < 0.88) return `The ${adj} ${noun}`;
  return `${noun} of ${pick(['Dawn', 'Glass', 'Ash', 'Rain', 'Gold', 'Midnight', 'Sector 9', 'Brass'], rng)}`;
}

export function randomSeriesTitle(genre: Genre, format?: SeriesFormat, rng: () => number = Math.random): string {
  const adj = pick(TITLE_ADJECTIVES[genre], rng);
  const noun = pick(TITLE_NOUNS[genre], rng);
  if (format === 'Documentary Series') return `Inside the ${adj} ${noun}`;
  if (format === 'Reality Show') return `${adj} ${pick(['House', 'Stage', 'Arena', 'Showdown', 'Spotlight'], rng)}`;
  const pattern = rng();
  if (pattern < 0.55) return `${adj} ${noun}`;
  if (pattern < 0.8) return `${noun} ${pick(SERIES_SUFFIXES, rng)}`;
  return `The ${noun} ${pick(SERIES_SUFFIXES, rng)}`;
}

export function randomEpisodeTitle(
  epNumber: number,
  _genre: Genre,
  isFinale: boolean,
  season: number,
  rng: () => number = Math.random,
): string {
  if (isFinale) return `Season ${season} Finale`;
  return `Chapter ${epNumber}: ${pick(EPISODE_TITLE_WORDS_A, rng)} ${pick(EPISODE_TITLE_WORDS_B, rng)}`;
}

export function randomLogline(genre: Genre, isSeries: boolean, rng: () => number = Math.random): string {
  const pool = isSeries ? SERIES_LOGLINES[genre] : MOVIE_LOGLINES[genre];
  return pick(pool, rng);
}

export interface GenerateScriptOptions {
  genre?: Genre;
  medium?: 'Movie' | 'Series';
  scale?: 'indie' | 'mid' | 'blockbuster';
  rng?: () => number;
}

const ALL_GENRES_POOL: Genre[] = [
  'Action', 'Comedy', 'Drama', 'Horror', 'Romance', 'Thriller',
  'Science Fiction', 'Fantasy', 'Historical', 'Crime', 'Family',
];

export function generateDynamicScript(
  writers: Person[],
  opts?: GenerateScriptOptions,
): ScriptCard {
  const rng = opts?.rng ?? Math.random;
  const medium = opts?.medium ?? (rng() < 0.62 ? 'Movie' : 'Series');
  const genre = opts?.genre ?? pick(ALL_GENRES_POOL, rng);
  const scaleRoll = rng();
  const scale = opts?.scale ?? (scaleRoll < 0.52 ? 'indie' : scaleRoll < 0.84 ? 'mid' : 'blockbuster');

  const writer = writers.length ? pick(writers, rng) : undefined;
  const qualityBase =
    scale === 'blockbuster' ? 74 : scale === 'mid' ? 68 : 62;
  const writerBonus = writer ? Math.round((writer.ability - 65) * 0.25) : 0;

  const storyQuality = clamp(Math.round(qualityBase + writerBonus + (rng() - 0.35) * 24), 48, 94);
  const originality = clamp(Math.round(62 + (rng() - 0.3) * 34), 44, 95);
  const commercialAppeal = clamp(Math.round((scale === 'blockbuster' ? 76 : 62) + (rng() - 0.35) * 28), 46, 94);
  const emotionalDepth = clamp(Math.round((genre === 'Drama' || genre === 'Romance' ? 74 : 58) + (rng() - 0.35) * 28), 40, 92);
  const audienceSuitability = clamp(Math.round(68 + (rng() - 0.3) * 26), 50, 94);
  const productionDifficulty = clamp(
    Math.round(
      (genre === 'Science Fiction' || genre === 'Fantasy' || genre === 'Action' ? 62 : 34) +
        (scale === 'blockbuster' ? 20 : scale === 'mid' ? 8 : -4) +
        (rng() - 0.5) * 16,
    ),
    20,
    94,
  );

  const suggestedBudget =
    medium === 'Series'
      ? scale === 'blockbuster'
        ? Math.round((12 + rng() * 14) * LAKH)
        : scale === 'mid'
        ? Math.round((3.5 + rng() * 5.5) * LAKH)
        : Math.round((0.65 + rng() * 1.1) * LAKH)
      : scale === 'blockbuster'
      ? Math.round((1.5 + rng() * 3.0) * CRORE)
      : scale === 'mid'
      ? Math.round((35 + rng() * 55) * LAKH)
      : Math.round((0.9 + rng() * 1.4) * LAKH);

  const cost = Math.max(
    18000,
    Math.round(suggestedBudget * (medium === 'Series' ? 0.24 : 0.19) * (0.85 + rng() * 0.35)),
  );

  const runtime =
    medium === 'Series'
      ? Math.round(32 + rng() * 26)
      : Math.round(96 + rng() * 56);

  return {
    id: genId('scr', rng),
    title: medium === 'Series' ? randomSeriesTitle(genre, undefined, rng) : randomMovieTitle(genre, rng),
    genre,
    logline: randomLogline(genre, medium === 'Series', rng),
    writerId: writer?.id ?? 'w-riya',
    language: pick(LANGUAGES, rng),
    runtime,
    targetAudience: pick(TARGET_AUDIENCES, rng),
    storyQuality,
    originality,
    commercialAppeal,
    emotionalDepth,
    audienceSuitability,
    productionDifficulty,
    cost,
    suggestedBudget,
    entryType: 'Original',
    medium,
  };
}

export function generateDynamicScripts(
  writers: Person[],
  count: number,
  medium: 'Movie' | 'Series' | 'Mix' = 'Mix',
  rng: () => number = Math.random,
): ScriptCard[] {
  const out: ScriptCard[] = [];
  const usedTitles = new Set<string>();
  const usedGenres = new Set<Genre>();
  const usedLoglines = new Set<string>();
  for (let i = 0; i < count; i++) {
    const m = medium === 'Mix' ? (i % 2 === 0 ? 'Movie' : 'Series') : medium;
    // First couple of generated scripts stay indie-affordable so new players always have rich choices
    const scale: 'indie' | 'mid' | 'blockbuster' | undefined =
      i < Math.ceil(count * 0.5) ? 'indie' : i === count - 1 ? 'blockbuster' : 'mid';
    const availableGenres = ALL_GENRES_POOL.filter((g) => !usedGenres.has(g));
    const genrePool = availableGenres.length > 0 ? availableGenres : ALL_GENRES_POOL;
    let card = generateDynamicScript(writers, { medium: m, scale, genre: pick(genrePool, rng), rng });
    let tries = 0;
    while ((usedTitles.has(card.title) || usedLoglines.has(card.logline)) && tries < 8) {
      card = generateDynamicScript(writers, { medium: m, scale, genre: pick(genrePool, rng), rng });
      tries++;
    }
    usedTitles.add(card.title);
    usedGenres.add(card.genre);
    usedLoglines.add(card.logline);
    out.push(card);
  }
  return out;
}

const PERSONALITIES: Person['personality'][] = [
  'Warm', 'Perfectionist', 'Method', 'Charismatic', 'Pragmatic', 'Volatile',
];

const BIOS_BY_ROLE: Record<TalentRole, string[]> = {
  Actor: [
    'Breakout stage performer earning buzz on indie festival circuits.',
    'Magnetic screen presence with a loyal online following.',
    'Dedicated chameleon trained in classical drama and comedy.',
  ],
  Director: [
    'Visually daring young filmmaker turning heads with taut pacing.',
    'Former editor bringing razor-sharp rhythm to character stories.',
    'Rising genre storyteller comfortable on nimble shoots.',
  ],
  Writer: [
    'Sharp dialogue specialist known for witty urban ensembles.',
    'High-concept thriller plotter prized by streaming executives.',
    'Emotionally rich dramatist breaking out from short-form theatre.',
  ],
  Composer: [
    'Fresh electronic-acoustic talent blending ambient tension with melody.',
    'Classical arranger scoring crisp modern soundscapes.',
  ],
  Cinematographer: [
    'Low-light naturalist who gives indie budgets a big-screen sheen.',
    'Dynamic handheld specialist built for propulsive storytelling.',
  ],
};

export function rollTalentTier(rng: () => number = Math.random): 'Prodigy' | 'Average' | 'Weak' {
  const r = rng();
  if (r < 0.25) return 'Prodigy';
  if (r < 0.70) return 'Average';
  return 'Weak';
}

export function generateActorWithVariance(
  idSeed: number,
  tierOverride?: 'Prodigy' | 'Average' | 'Weak',
  year?: number,
  rng: () => number = Math.random,
): Person {
  const tier = tierOverride ?? rollTalentTier(rng);
  const genderRoll = rng();
  const gender: Person['gender'] = genderRoll < 0.46 ? 'F' : genderRoll < 0.92 ? 'M' : 'NB';
  const name = randomPersonName(gender, rng);
  const age = Math.round(19 + rng() * 17);

  const ability =
    tier === 'Prodigy'
      ? Math.round(86 + rng() * 12)
      : tier === 'Average'
      ? Math.round(50 + rng() * 20)
      : Math.round(22 + rng() * 20);
  const popularity =
    tier === 'Prodigy'
      ? Math.round(28 + rng() * 34)
      : tier === 'Average'
      ? Math.round(16 + rng() * 28)
      : Math.round(8 + rng() * 20);
  const followers =
    tier === 'Prodigy'
      ? Math.round((450 + rng() * 1800) * 1000)
      : tier === 'Average'
      ? Math.round((90 + rng() * 650) * 1000)
      : Math.round((15 + rng() * 180) * 1000);
  const salary = Math.round(
    (
      tier === 'Prodigy'
        ? 95000 + ability * 3200 + popularity * 2400
        : tier === 'Average'
        ? 28000 + ability * 1100 + popularity * 950
        : 12000 + ability * 420 + popularity * 350
    ) / 1000,
  ) * 1000;

  const bio =
    tier === 'Prodigy'
      ? 'Generational newcomer hailed by casting directors as a once-in-a-decade natural.'
      : tier === 'Weak'
      ? 'Raw, untested debutant with affordable rates and plenty left to prove on camera.'
      : pick(BIOS_BY_ROLE.Actor, rng);

  return {
    id: `p-act-${idSeed}-${Math.floor(rng() * 9999)}`,
    name,
    role: 'Actor',
    gender,
    age,
    ability,
    popularity,
    followers,
    reliability:
      tier === 'Prodigy'
        ? Math.round(74 + rng() * 22)
        : tier === 'Average'
        ? Math.round(62 + rng() * 26)
        : Math.round(42 + rng() * 32),
    ego:
      tier === 'Prodigy'
        ? Math.round(32 + rng() * 48)
        : tier === 'Average'
        ? Math.round(20 + rng() * 48)
        : Math.round(18 + rng() * 58),
    reputation:
      tier === 'Prodigy'
        ? Math.round(70 + rng() * 22)
        : tier === 'Average'
        ? Math.round(52 + rng() * 24)
        : Math.round(34 + rng() * 26),
    personality: pick(PERSONALITIES, rng),
    salary,
    relationship: Math.round(4 + rng() * 18),
    availability: 'Available',
    agencyName: pick(AGENCY_NAMES, rng),
    careerFilmIds: [],
    awardWins: 0,
    rivalIds: [],
    friendIds: [],
    portraitSeed: Math.floor(600 + rng() * 9000),
    bio,
    trendDirection: tier === 'Prodigy' ? 'rising' : tier === 'Average' ? 'steady' : 'declining',
    talentTier: tier,
    debutYear: year,
  };
}

export function generateRisingTalent(
  idSeed: number,
  rng: () => number = Math.random,
  year?: number,
): Person {
  const roles: TalentRole[] = ['Actor', 'Actor', 'Actor', 'Director', 'Writer', 'Composer', 'Cinematographer'];
  const role = pick(roles, rng);
  if (role === 'Actor') {
    return generateActorWithVariance(idSeed, undefined, year, rng);
  }
  const tier = rollTalentTier(rng);
  const genderRoll = rng();
  const gender: Person['gender'] = genderRoll < 0.46 ? 'F' : genderRoll < 0.92 ? 'M' : 'NB';
  const name = randomPersonName(gender, rng);
  const age = Math.round(24 + rng() * 20);
  const ability =
    tier === 'Prodigy'
      ? Math.round(85 + rng() * 12)
      : tier === 'Average'
      ? Math.round(50 + rng() * 20)
      : Math.round(25 + rng() * 19);
  const popularity =
    tier === 'Prodigy'
      ? Math.round(28 + rng() * 32)
      : tier === 'Average'
      ? Math.round(14 + rng() * 28)
      : Math.round(8 + rng() * 18);
  const followers = Math.round((40 + rng() * (tier === 'Prodigy' ? 950 : 420)) * 1000);
  const salary = Math.round(
    (
      tier === 'Prodigy'
        ? 85000 + ability * 2800
        : tier === 'Average'
        ? 25000 + ability * 900 + popularity * 750
        : 12000 + ability * 380
    ) / 1000,
  ) * 1000;

  return {
    id: `p-gen-${idSeed}-${Math.floor(rng() * 9999)}`,
    name,
    role,
    gender,
    age,
    ability,
    popularity,
    followers,
    reliability: Math.round((tier === 'Weak' ? 46 : 66) + rng() * 26),
    ego: Math.round(18 + rng() * 52),
    reputation: Math.round((tier === 'Prodigy' ? 68 : tier === 'Average' ? 54 : 36) + rng() * 24),
    personality: pick(PERSONALITIES, rng),
    salary,
    relationship: Math.round(5 + rng() * 18),
    availability: 'Available',
    agencyName: pick(AGENCY_NAMES, rng),
    careerFilmIds: [],
    awardWins: 0,
    rivalIds: [],
    friendIds: [],
    portraitSeed: Math.floor(600 + rng() * 9000),
    bio:
      tier === 'Prodigy'
        ? `Breakout ${role.toLowerCase()} prodigy turning heads across festival circuits.`
        : tier === 'Weak'
        ? `Unproven ${role.toLowerCase()} looking for a first lucky break at indie rates.`
        : pick(BIOS_BY_ROLE[role], rng),
    trendDirection: tier === 'Prodigy' ? 'rising' : tier === 'Average' ? 'steady' : 'declining',
    talentTier: tier,
    debutYear: year,
  };
}

const OTT_PREFIXES = [
  'Nova', 'Katha', 'Velvet', 'Pulsar', 'Zora', 'Vayu', 'Prism', 'Sora',
  'Loom', 'Orion', 'Cinder', 'Aura', 'Binge', 'Mango', 'Kino', 'Vista',
  'Raga', 'Astra', 'Marquee', 'Echo', 'Solis', 'Jugaad', 'Tala', 'Wave',
];

const OTT_SUFFIXES = [
  'Stream', 'Flix', 'Play', 'Reel', 'TV', 'Plus', 'Vault', 'Screen',
  'Hub', 'Max', 'Stage', 'Now', 'Cine', 'Box',
];

const OTT_TAGLINES = [
  'Bold regional originals built for mobile binge nights.',
  'Ad-supported indie cinema meets creator-led mini-series.',
  'Next-gen thriller & sci-fi hub aiming at urban youth.',
  'Prestige arthouse curation and live festival premieres.',
  'Fast-growing family & comedy slate for global diasporas.',
  'High-tempo drama originals competing head-on with legacy apps.',
];

const OTT_ACCENTS = [
  '#E5A93C', '#5B9BD5', '#52B788', '#D96B52', '#A78BFA', '#F472B6', '#38BDF8', '#F59E0B',
];

export function generateRandomOttPlatform(
  idSeed: number,
  existingNames: Set<string>,
  year: number,
  rng: () => number = Math.random,
): StreamingPlatform {
  let name = `${pick(OTT_PREFIXES, rng)}${pick(OTT_SUFFIXES, rng)}`;
  let attempts = 0;
  while (existingNames.has(name) && attempts < 14) {
    name = `${pick(OTT_PREFIXES, rng)}${pick(OTT_SUFFIXES, rng)}`;
    attempts++;
  }
  if (existingNames.has(name)) {
    name = `${name} ${Math.floor(1 + rng() * 9)}`;
  }

  const tierRoll = rng();
  const tier: StreamingPlatform['tier'] = tierRoll < 0.55 ? 'Niche' : tierRoll < 0.9 ? 'Challenger' : 'Major';
  const subscribers =
    tier === 'Major'
      ? Number((8 + rng() * 14).toFixed(2))
      : tier === 'Challenger'
      ? Number((3.2 + rng() * 6.5).toFixed(2))
      : Number((1.1 + rng() * 2.9).toFixed(2));
  const monthlyPrice =
    tier === 'Major' ? 149 + Math.round(rng() * 60) : tier === 'Challenger' ? 99 + Math.round(rng() * 50) : 59 + Math.round(rng() * 40);
  const growthRate = Number((tier === 'Niche' ? 12 + rng() * 16 : 8 + rng() * 12).toFixed(1));
  const annualRevenue = Math.round(subscribers * 1_000_000 * monthlyPrice * 12);
  const operatingExpenses = Math.round(annualRevenue * (0.45 + rng() * 0.25));
  const originalsBudget = Math.round(annualRevenue * (0.28 + rng() * 0.18));
  const ceoName = randomPersonName(undefined, rng);

  const base: StreamingPlatform = {
    id: `ott-dyn-${idSeed}-${Math.floor(rng() * 9999)}`,
    name,
    tagline: pick(OTT_TAGLINES, rng),
    tier,
    subscribers,
    monthlyPrice,
    churnRate: Number((2.8 + rng() * 2.2).toFixed(1)),
    annualRevenue,
    operatingExpenses,
    annualProfit: annualRevenue - operatingExpenses - originalsBudget,
    cashReserves: Math.round((15 + rng() * 90) * CRORE),
    debt: Math.round((5 + rng() * 45) * CRORE),
    contentLibraryValue: Math.round((25 + rng() * 140) * CRORE),
    exclusiveIpCount: Math.round(3 + rng() * 14),
    brandReputation: Math.round(44 + rng() * 28),
    internationalPresence: Math.round(18 + rng() * 46),
    growthRate,
    enterpriseValue: 0,
    equityValue: 0,
    marketShare: 0,
    playerStakePct: 0,
    ownedByPlayer: false,
    status: growthRate >= 16 ? 'Thriving' : 'Stable',
    originalsBudget,
    owner: {
      name: ceoName,
      personality: pick(['Visionary', 'Shark', 'Cautious', 'Opportunist'], rng),
      willingnessToSell: Math.round(32 + rng() * 48),
      attachment: Math.round(28 + rng() * 45),
      negotiatingStyle: pick(['Firm', 'Flexible', 'Aggressive', 'Patient'], rng),
      minMultiple: Number((1.05 + rng() * 0.35).toFixed(2)),
      preferredStructure: pick(['Cash', 'Mixed', 'Earnout'], rng),
    },
    ceoName,
    acquiredHistory: [],
    accentColor: pick(OTT_ACCENTS, rng),
    launchedYear: year,
  };

  return recalculatePlatformValuation(base);
}

const INFLUENCER_PLATFORMS: SocialNetwork[] = [
  'ReelRush', 'InstaWorld', 'TubeStar', 'Chirper', 'FanSpace',
];

const INFLUENCER_NICHES: NonNullable<Person['niche']>[] = [
  'Comedy Skits', 'Travel Vlogs', 'Dance & Music', 'Tech & Sci-Fi', 'Fashion & Drama', 'Action Stunts',
];

const INFLUENCER_BIOS: Record<NonNullable<Person['niche']>, string[]> = {
  'Comedy Skits': ['Viral sketch creator famous for deadpan timing and relatable ensembles.', 'High-energy parody comic racking up millions of weekly ReelRush shares.'],
  'Travel Vlogs': ['Charismatic visual storyteller turning remote highways into mini documentaries.', 'Adventure host with effortless on-camera warmth and international reach.'],
  'Dance & Music': ['Choreographer and indie vocalist drawing packed fan meetups across metros.', 'Magnetic stage mover ready to bring kinetic presence to musical cinema.'],
  'Tech & Sci-Fi': ['Gadget reviewer and speculative-fiction essayist loved by youth audiences.', 'Sharp presenter dissecting worldbuilding, VFX, and futuristic cinema.'],
  'Fashion & Drama': ['Editorial style icon pivoting from glamorous reels into dramatic leads.', 'Expressive portrait creator earning casting buzz for screen intensity.'],
  'Action Stunts': ['Parkour and combat-choreography creator filming one-take action reels.', 'Fearless daredevil bringing practical stunt credibility to the set.'],
};

export function generateInfluencerCandidate(
  idSeed: number,
  rng: () => number = Math.random,
): Person {
  const genderRoll = rng();
  const gender: Person['gender'] = genderRoll < 0.48 ? 'F' : genderRoll < 0.94 ? 'M' : 'NB';
  const name = randomPersonName(gender, rng);
  const platform = pick(INFLUENCER_PLATFORMS, rng);
  const niche = pick(INFLUENCER_NICHES, rng);
  const followers = Math.round((400 + rng() * 8100) * 1000); // 400K to 8.5M
  const popularity = clamp(Math.round(35 + (followers / 8500000) * 43 + (rng() - 0.5) * 10), 35, 78);
  const ability = Math.round(38 + rng() * 26); // 38-64 raw starting acting skill
  const salary = Math.round((28000 + popularity * 1150 + rng() * 25000) / 1000) * 1000;
  const scoutFee = Math.round((35000 + (followers / 8500000) * 145000) / 1000) * 1000;

  return {
    id: `inf-${idSeed}-${Math.floor(rng() * 9999)}`,
    name,
    role: 'Actor',
    gender,
    age: Math.round(19 + rng() * 11),
    ability,
    popularity,
    followers,
    reliability: Math.round(62 + rng() * 28),
    ego: Math.round(28 + rng() * 48),
    reputation: Math.round(52 + rng() * 28),
    personality: pick(['Charismatic', 'Warm', 'Volatile', 'Pragmatic'], rng),
    salary,
    relationship: Math.round(8 + rng() * 16),
    availability: 'Available',
    agencyName: `${platform} Creator Desk`,
    careerFilmIds: [],
    awardWins: 0,
    rivalIds: [],
    friendIds: [],
    portraitSeed: Math.floor(1200 + rng() * 8800),
    bio: pick(INFLUENCER_BIOS[niche], rng),
    trendDirection: 'rising',
    isInfluencer: true,
    influencerPlatform: platform,
    actingTrained: false,
    scoutFee,
    niche,
  };
}

export function generateInfluencerPool(
  count = 6,
  rng: () => number = Math.random,
): Person[] {
  const out: Person[] = [];
  const usedNames = new Set<string>();
  for (let i = 0; i < count; i++) {
    let cand = generateInfluencerCandidate(Date.now() % 100000 + i * 17, rng);
    let tries = 0;
    while (usedNames.has(cand.name) && tries < 6) {
      cand = generateInfluencerCandidate(Date.now() % 100000 + i * 17 + tries, rng);
      tries++;
    }
    usedNames.add(cand.name);
    out.push(cand);
  }
  return out;
}

