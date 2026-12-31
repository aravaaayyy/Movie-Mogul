import {
  AcquisitionNegotiation,
  AcquisitionType,
  AwardCeremony,
  AwardNomination,
  DistributionStrategy,
  Episode,
  GameState,
  Genre,
  Movie,
  OttDeal,
  PressConference,
  PressQuestion,
  ProjectCollaboration,
  ResponseTone,
  RivalStudio,
  ScriptCard,
  Series,
  SeriesFormat,
  SocialNetwork,
} from './types';
import { CRORE, LAKH, clamp, formatINR, formatWeekLabel } from './format';
import {
  computeMovieBoxOffice,
  computeSeriesSeasonReport,
  evaluateAcquisitionOffer,
  generateOttOffers,
  generateSeriesOttOffers,
  recalculatePlatformValuation,
  recalculateStudioValuation,
} from './economy';
import {
  generateActorWithVariance,
  generateDynamicScripts,
  generateInfluencerPool,
  generateRandomOttPlatform,
  generateRisingTalent,
  randomEpisodeTitle,
  randomJournalist,
  randomMovieTitle,
  randomPersonName,
} from './generator';
import {
  AiIndustryPulseResult,
  AiPressQuestionInput,
  AiReviewResult,
  AiScriptPitch,
} from './aiClient';
import { ALL_GENRES } from './seed';

function recalculateMarketShares(platforms: GameState['platforms']): GameState['platforms'] {
  const totalSubs = platforms
    .filter((p) => p.status !== 'Collapsed' && p.status !== 'Merged')
    .reduce((s, p) => s + Math.max(0, p.subscribers), 0);
  return platforms.map((p) => {
    if (p.status === 'Collapsed' || p.status === 'Merged' || totalSubs <= 0) {
      return { ...p, marketShare: 0 };
    }
    return { ...p, marketShare: Number(((p.subscribers / totalSubs) * 100).toFixed(1)) };
  });
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function addNotification(
  state: GameState,
  title: string,
  message: string,
  tone: 'gold' | 'green' | 'red' | 'neutral' = 'neutral',
): GameState {
  return {
    ...state,
    notifications: [
      {
        id: uid('notif'),
        title,
        message,
        tone,
        weekLabel: formatWeekLabel(state.week, state.year),
        read: false,
      },
      ...state.notifications,
    ].slice(0, 24),
  };
}

function addNews(
  state: GameState,
  category: GameState['news'][number]['category'],
  headline: string,
  summary: string,
  impactNote?: string,
): GameState {
  return {
    ...state,
    news: [
      {
        id: uid('news'),
        week: state.week,
        year: state.year,
        category,
        headline,
        summary,
        impactNote,
      },
      ...state.news,
    ].slice(0, 30),
  };
}

function pickPosterArt(genre: Genre): Movie['posterArt'] {
  if (genre === 'Action' || genre === 'Crime' || genre === 'Thriller' || genre === 'Horror') return 'action';
  if (genre === 'Science Fiction' || genre === 'Fantasy') return 'scifi';
  if (genre === 'Drama' || genre === 'Romance' || genre === 'Historical') return 'drama';
  return 'classic';
}

export function buildRivalCollaboration(rival: RivalStudio, projectGenre: Genre): ProjectCollaboration {
  const genreMatch = rival.specialty === projectGenre;
  const costSharePct = clamp(Math.round(35 + (rival.reputation / 100) * 10), 35, 45);
  const revenueSharePct = clamp(Math.round(24 + (costSharePct - 35) * 0.9), 24, 34);
  const qualityBonus = clamp(Math.round(4 + (rival.reputation / 100) * 4 + (genreMatch ? 2 : 0)), 4, 10);
  const hypeBonus = clamp(Math.round(8 + (rival.reputation / 100) * 6 + (genreMatch ? 2 : 0)), 8, 16);
  return {
    partnerId: rival.id,
    partnerName: rival.name,
    partnerKind: 'Rival Studio',
    costSharePct,
    revenueSharePct,
    qualityBonus,
    hypeBonus,
  };
}

export interface CreateMovieInput {
  title: string;
  scriptId: string;
  genre: Genre;
  logline: string;
  language: string;
  runtime: number;
  targetAudience: Movie['targetAudience'];
  writerId: string;
  directorId: string;
  leadActorIds: string[];
  supportingActorIds: string[];
  cinematographerId: string;
  composerId: string;
  productionBudget: number;
  marketingBudget: number;
  distribution: DistributionStrategy;
  franchiseId?: string;
  entryType?: Movie['entryType'];
  collaboration?: ProjectCollaboration;
}

export function startNewMovie(state: GameState, input: CreateMovieInput): { state: GameState; error?: string } {
  const activeCount = state.movies.filter((m) => m.stage !== 'Released').length;
  if (activeCount >= state.studio.maxConcurrentProjects) {
    return {
      state,
      error: `Studio capacity reached (${activeCount}/${state.studio.maxConcurrentProjects} active projects). Upgrade your Production Office or Soundstage.`,
    };
  }
  const script = state.scripts.find((s) => s.id === input.scriptId);
  const castIds = [
    input.directorId,
    ...input.leadActorIds,
    ...input.supportingActorIds,
    input.cinematographerId,
    input.composerId,
  ].filter(Boolean);

  const castCost = castIds.reduce((sum, id) => {
    const p = state.people.find((person) => person.id === id);
    if (!p) return sum;
    // Exclusive signed talent waives per-film base fee by 55%
    const fee = p.exclusiveContract ? Math.round(p.salary * 0.45) : p.salary;
    return sum + fee;
  }, 0);

  const scriptFee = input.entryType === 'Sequel' || input.entryType === 'Spin-Off' ? Math.round((script?.cost ?? 40000) * 1.4) : script?.cost ?? 0;
  const partnerFundingPct = input.collaboration ? input.collaboration.costSharePct / 100 : 0;
  const effectiveBudgetOutlay = Math.round((input.productionBudget + input.marketingBudget) * (1 - partnerFundingPct));
  const totalUpfront = effectiveBudgetOutlay + castCost + scriptFee;

  if (totalUpfront > state.studio.cash) {
    return {
      state,
      error: `Insufficient studio capital. Need ${formatINR(totalUpfront)}, have ${formatINR(state.studio.cash)}. Borrow a loan or pick more affordable talent/budgets.`,
    };
  }

  const totalWeeks =
    input.productionBudget >= 10 * CRORE
      ? 10
      : input.productionBudget >= CRORE
      ? 8
      : input.productionBudget >= 10 * LAKH
      ? 6
      : 4;

  const isFinale = input.entryType === 'Finale';
  const movie: Movie = {
    id: uid('mov'),
    title: input.title.trim() || script?.title || 'Untitled Project',
    genre: input.genre,
    logline: input.logline.trim() || script?.logline || 'An original theatrical production.',
    language: input.language,
    runtime: input.runtime,
    targetAudience: input.targetAudience,
    scriptId: input.scriptId,
    writerId: input.writerId,
    directorId: input.directorId,
    leadActorIds: input.leadActorIds,
    supportingActorIds: input.supportingActorIds,
    cinematographerId: input.cinematographerId,
    composerId: input.composerId,
    scriptQuality: isFinale ? 100 : script?.storyQuality ?? 66,
    originality: isFinale ? 100 : script?.originality ?? 65,
    commercialAppeal: isFinale ? 100 : script?.commercialAppeal ?? 68,
    emotionalDepth: isFinale ? 100 : script?.emotionalDepth ?? 64,
    productionDifficulty: script?.productionDifficulty ?? 40,
    productionBudget: input.productionBudget,
    marketingBudget: input.marketingBudget,
    castCost: castCost + scriptFee,
    totalWeeks,
    weeksElapsed: 0,
    stage: 'Pre-Production',
    distribution: input.distribution,
    hype: clamp(
      (isFinale ? 92 : 18) +
        Math.round((input.marketingBudget / Math.max(input.productionBudget, LAKH)) * 22) +
        Math.round(state.player.fame * 0.25) +
        (input.collaboration?.hypeBonus ?? 0),
      10,
      100,
    ),
    productionBoost: 0,
    posterArt: pickPosterArt(input.genre),
    franchiseId: input.franchiseId,
    entryType: input.entryType ?? 'Original',
    collaboration: input.collaboration,
    ownedByPlayer: true,
    studioName: state.studio.name,
    ottSold: false,
  };

  let next: GameState = {
    ...state,
    studio: {
      ...state.studio,
      cash: state.studio.cash - totalUpfront,
    },
    people: state.people.map((p) =>
      castIds.includes(p.id)
        ? { ...p, availability: 'Busy', relationship: clamp(p.relationship + 4, -100, 100) }
        : p,
    ),
    movies: [movie, ...state.movies],
    player: {
      ...state.player,
      leadership: clamp(state.player.leadership + 1, 1, 100),
      creativity: clamp(state.player.creativity + 1, 1, 100),
    },
  };

  next = addNews(
    next,
    'Box Office',
    `${state.studio.name} greenlights "${movie.title}"`,
    `The ${movie.genre.toLowerCase()} production enters pre-production with a total commitment of ${formatINR(totalUpfront)}.`,
  );
  next = addNotification(next, 'Production Greenlit', `"${movie.title}" started pre-production (${totalWeeks} weeks).`, 'gold');
  return { state: next };
}

export function resolveProductionDecision(state: GameState, movieId: string, optionId: string): GameState {
  const movie = state.movies.find((m) => m.id === movieId);
  if (!movie || !movie.pendingDecision) return state;
  const opt = movie.pendingDecision.options.find((o) => o.id === optionId);
  if (!opt) return state;
  const actualCost = Math.min(opt.cost, state.studio.cash);
  const canAfford = state.studio.cash >= opt.cost;
  const effQuality = canAfford ? opt.qualityDelta : Math.min(0, opt.qualityDelta);
  const effBuzz = canAfford ? opt.buzzDelta : 0;

  return addNotification(
    {
      ...state,
      studio: {
        ...state.studio,
        cash: state.studio.cash - (canAfford ? actualCost : 0),
      },
      movies: state.movies.map((m) =>
        m.id === movieId
          ? {
              ...m,
              productionBudget: m.productionBudget + (canAfford ? actualCost : 0),
              productionBoost: m.productionBoost + effQuality,
              hype: clamp(m.hype + effBuzz, 5, 100),
              pendingDecision: undefined,
            }
          : m,
      ),
    },
    'Production Decision Made',
    `"${movie.title}": ${opt.label}${!canAfford ? ' (trimmed due to low cash)' : ''}.`,
    effQuality >= 0 ? 'green' : 'neutral',
  );
}

export function releaseMovie(state: GameState, movieId: string, randomFactor?: number): GameState {
  const movie = state.movies.find((m) => m.id === movieId);
  if (!movie || movie.stage === 'Released') return state;

  const director = state.people.find((p) => p.id === movie.directorId);
  const leads = movie.leadActorIds.map((id) => state.people.find((p) => p.id === id)).filter(Boolean) as typeof state.people;
  const supporting = movie.supportingActorIds.map((id) => state.people.find((p) => p.id === id)).filter(Boolean) as typeof state.people;
  const cinematographer = state.people.find((p) => p.id === movie.cinematographerId);
  const composer = state.people.find((p) => p.id === movie.composerId);
  const genreTrend = state.genreTrends.find((g) => g.genre === movie.genre);
  const franchise = movie.franchiseId ? state.franchises.find((f) => f.id === movie.franchiseId) : undefined;

  const report = computeMovieBoxOffice({
    movie,
    director,
    leads,
    supporting,
    cinematographer,
    composer,
    player: state.player,
    studio: state.studio,
    genreTrend,
    franchiseBonus: franchise ? franchise.audienceLoyalty * 0.45 : 0,
    franchiseFatigue: franchise ? franchise.fatigue : 0,
    randomFactor,
  });

  const ottOffers = generateOttOffers({ ...movie, report }, state.platforms, state.player.negotiation);

  const fameGain =
    report.verdict === 'Blockbuster'
      ? 14
      : report.verdict === 'Hit'
      ? 8
      : report.verdict === 'Average'
      ? 3
      : 1;
  const repGain =
    report.verdict === 'Blockbuster'
      ? 12
      : report.verdict === 'Hit'
      ? 6
      : report.verdict === 'Average'
      ? 2
      : report.verdict === 'Underperformer'
      ? -3
      : -7;
  const followerGain =
    report.verdict === 'Blockbuster'
      ? 420000
      : report.verdict === 'Hit'
      ? 110000
      : report.verdict === 'Average'
      ? 22000
      : 4500;

  const castIds = new Set([
    movie.directorId,
    movie.writerId,
    movie.cinematographerId,
    movie.composerId,
    ...movie.leadActorIds,
    ...movie.supportingActorIds,
  ]);

  const updatedPeople = state.people.map((p) => {
    if (!castIds.has(p.id)) return p;
    const popDelta =
      report.verdict === 'Blockbuster'
        ? 10
        : report.verdict === 'Hit'
        ? 5
        : report.verdict === 'Average'
        ? 1
        : -3;
    const salaryMult = report.verdict === 'Blockbuster' ? 1.38 : report.verdict === 'Hit' ? 1.16 : 1.0;
    return {
      ...p,
      availability: 'Available' as const,
      popularity: clamp(p.popularity + popDelta, 5, 100),
      followers: Math.round(p.followers + (report.verdict === 'Blockbuster' ? 280000 : 45000)),
      ability: clamp(p.ability + (report.criticsRating >= 75 ? 2 : 1), 20, 100),
      salary: Math.round(p.salary * salaryMult),
      careerFilmIds: [...p.careerFilmIds, movie.id],
      trendDirection: popDelta >= 5 ? ('rising' as const) : popDelta < 0 ? ('declining' as const) : p.trendDirection,
    };
  });

  // Auto-create or update franchise eligibility
  let updatedFranchises = state.franchises;
  if (movie.franchiseId) {
    const isFinale = movie.entryType === 'Finale';
    updatedFranchises = state.franchises.map((f) =>
      f.id === movie.franchiseId
        ? {
            ...f,
            movieIds: f.movieIds.includes(movie.id) ? f.movieIds : [...f.movieIds, movie.id],
            audienceLoyalty: clamp(f.audienceLoyalty + (isFinale ? 20 : report.verdict === 'Blockbuster' ? 14 : report.verdict === 'Hit' ? 8 : -10), 10, 100),
            fatigue: isFinale ? 0 : clamp(f.fatigue + (report.audienceRating >= 7.5 ? 8 : 20), 0, 100),
            cumulativeGross: f.cumulativeGross + report.worldwideBoxOffice,
            ipValue: Math.round(f.ipValue + report.worldwideBoxOffice * (isFinale ? 0.65 : 0.45)),
            concluded: isFinale ? true : f.concluded,
            finaleProjectId: isFinale ? movie.id : f.finaleProjectId,
          }
        : f,
    );
  }

  const partnerShare = report.partnerSharePaid ?? 0;
  const nextStudioCash = state.studio.cash + Math.max(0, report.producerRevenue - partnerShare - report.taxPaid);
  const updatedMovies = state.movies.map((m) =>
    m.id === movieId
      ? {
          ...m,
          stage: 'Released' as const,
          releaseWeek: state.week,
          releaseYear: state.year,
          report,
          ottOffers,
        }
      : m,
  );

  let next: GameState = {
    ...state,
    people: updatedPeople,
    movies: updatedMovies,
    franchises: updatedFranchises,
    player: {
      ...state.player,
      fame: clamp(state.player.fame + fameGain, 1, 100),
      reputation: clamp(state.player.reputation + repGain, 1, 100),
      socialFollowers: state.player.socialFollowers + followerGain,
      verified: state.player.socialFollowers + followerGain >= 50000 || state.player.fame >= 20,
      publicSentiment: clamp(state.player.publicSentiment + (repGain > 0 ? 6 : -6), 10, 100),
      negotiation: clamp(state.player.negotiation + 1, 1, 100),
    },
    studio: {
      ...state.studio,
      cash: nextStudioCash,
      reputation: clamp(state.studio.reputation + repGain, 1, 100),
      taxesPaidTotal: state.studio.taxesPaidTotal + report.taxPaid,
      lifetimeRevenue: state.studio.lifetimeRevenue + report.producerRevenue,
      lifetimeProfit: state.studio.lifetimeProfit + report.netProfit,
      valuation: 0,
    },
    ledger: [
      ...state.ledger,
      {
        week: state.week,
        year: state.year,
        studioCash: nextStudioCash,
        personalCash: state.player.personalCash,
        debt: state.studio.debt,
        revenue: report.producerRevenue,
        expenses: report.productionExpenses + report.marketingExpenses + report.taxPaid,
        netProfit: report.netProfit,
        label: `Release: ${movie.title}`,
      },
    ].slice(-60),
    history: [
      {
        id: uid('hist'),
        year: state.year,
        week: state.week,
        type: 'Movie',
        title: `${movie.title} (${report.verdict})`,
        summary: `Worldwide gross ${formatINR(report.worldwideBoxOffice)} · Critics ${report.criticsRating}/100 · Net ${formatINR(report.netProfit, { signed: true })}`,
        value: report.worldwideBoxOffice,
      },
      ...state.history,
    ],
    socialPosts: [
      {
        id: uid('soc'),
        network: 'Chirper' as const,
        authorName: 'Box Office Pulse',
        authorHandle: '@boxofficepulse',
        isPlayer: false,
        content: `"${movie.title}" opens to ${formatINR(report.openingWeekend)} weekend! Audience score ${report.audienceRating}/10 · Critics ${report.criticsRating}/100 — officially tagged ${report.verdict}.`,
        category: (report.verdict === 'Blockbuster' || report.verdict === 'Hit' ? 'Fan Buzz' : 'Rumor') as 'Fan Buzz' | 'Rumor',
        likes: report.verdict === 'Blockbuster' ? 320000 : 48000,
        comments: report.verdict === 'Blockbuster' ? 18500 : 3200,
        shares: report.verdict === 'Blockbuster' ? 42000 : 5400,
        sentiment: (repGain >= 0 ? 'Positive' : 'Negative') as 'Positive' | 'Negative',
        viral: report.verdict === 'Blockbuster',
        weekLabel: formatWeekLabel(state.week, state.year),
        movieId: movie.id,
      },
      ...state.socialPosts,
    ].slice(0, 40),
  };

  next.studio.valuation = recalculateStudioValuation(next.studio, next.movies, next.platforms);

  next = addNews(
    next,
    'Box Office',
    `"${movie.title}" declared ${report.verdict}!`,
    `${state.studio.name}'s ${movie.genre.toLowerCase()} collected ${formatINR(report.worldwideBoxOffice)} worldwide with ${report.criticsRating}/100 critics score.`,
    ottOffers.length ? `${ottOffers.length} streaming platforms bidding for OTT rights.` : undefined,
  );

  next = addNotification(
    next,
    `${movie.title} Released — ${report.verdict}`,
    `Worldwide gross: ${formatINR(report.worldwideBoxOffice)} · Net profit: ${formatINR(report.netProfit, { signed: true })}. Check Streaming offers!`,
    report.netProfit >= 0 ? 'green' : 'red',
  );

  return next;
}

export function acceptOttDeal(state: GameState, movieId: string, dealId: string): GameState {
  const movie = state.movies.find((m) => m.id === movieId);
  if (!movie || movie.ottSold || !movie.ottOffers) return state;
  const deal: OttDeal | undefined = movie.ottOffers.find((d) => d.id === dealId);
  if (!deal) return state;

  const afterTax = Math.round(deal.licenseFee * (1 - state.taxRatePct / 100));
  const tax = deal.licenseFee - afterTax;

  const nextPlatforms = state.platforms.map((p) => {
    if (p.id !== deal.platformId) return p;
    const subBoost = movie.report && movie.report.criticsRating >= 72 ? 0.35 : 0.12;
    return recalculatePlatformValuation({
      ...p,
      subscribers: Number((p.subscribers + subBoost).toFixed(2)),
      exclusiveIpCount: p.exclusiveIpCount + (deal.exclusive ? 1 : 0),
      contentLibraryValue: p.contentLibraryValue + deal.licenseFee * 2,
    });
  });

  const nextMovies = state.movies.map((m) =>
    m.id === movieId
      ? {
          ...m,
          ottSold: true,
          selectedOttDeal: { ...deal, accepted: true },
          report: m.report
            ? {
                ...m.report,
                ottLicensingRevenue: deal.licenseFee,
                taxPaid: m.report.taxPaid + tax,
                netProfit: m.report.netProfit + afterTax,
              }
            : undefined,
        }
      : m,
  );

  const nextStudioCash = state.studio.cash + afterTax;
  let next: GameState = {
    ...state,
    platforms: nextPlatforms,
    movies: nextMovies,
    studio: {
      ...state.studio,
      cash: nextStudioCash,
      taxesPaidTotal: state.studio.taxesPaidTotal + tax,
      lifetimeRevenue: state.studio.lifetimeRevenue + deal.licenseFee,
      lifetimeProfit: state.studio.lifetimeProfit + afterTax,
      valuation: 0,
    },
    ledger: [
      ...state.ledger,
      {
        week: state.week,
        year: state.year,
        studioCash: nextStudioCash,
        personalCash: state.player.personalCash,
        debt: state.studio.debt,
        revenue: deal.licenseFee,
        expenses: tax,
        netProfit: afterTax,
        label: `OTT Rights: ${movie.title} (${deal.platformName})`,
      },
    ].slice(-60),
  };
  next.studio.valuation = recalculateStudioValuation(next.studio, next.movies, next.platforms);
  next = addNews(
    next,
    'Streaming',
    `${deal.platformName} acquires "${movie.title}" rights for ${formatINR(deal.licenseFee)}`,
    `${deal.exclusive ? 'Exclusive' : 'Non-exclusive'} ${deal.territory.toLowerCase()} license for ${deal.exclusivityMonths} months.`,
  );
  next = addNotification(next, 'OTT Deal Closed', `${deal.platformName} paid ${formatINR(afterTax)} net for "${movie.title}".`, 'green');
  return next;
}

export function createFranchiseFromMovie(state: GameState, movieId: string, franchiseName: string): GameState {
  const movie = state.movies.find((m) => m.id === movieId);
  if (!movie || !movie.report) return state;
  const fId = uid('fran');
  const franchise = {
    id: fId,
    name: franchiseName.trim() || `${movie.title} Universe`,
    genre: movie.genre,
    movieIds: [movie.id],
    seriesIds: [],
    audienceLoyalty: clamp(Math.round(movie.report.criticsRating * 0.8 + 10), 25, 95),
    fatigue: 5,
    cumulativeGross: movie.report.worldwideBoxOffice,
    ipValue: Math.round(movie.report.worldwideBoxOffice * 0.55),
  };

  const sequelScript: ScriptCard = {
    id: uid('scr'),
    title: `${movie.title} II`,
    genre: movie.genre,
    logline: `The high-stakes continuation expanding the world of ${movie.title}.`,
    writerId: movie.writerId,
    language: movie.language,
    runtime: movie.runtime + 8,
    targetAudience: movie.targetAudience,
    storyQuality: clamp(movie.scriptQuality + 3, 55, 92),
    originality: clamp(movie.originality - 6, 40, 88),
    commercialAppeal: clamp(movie.commercialAppeal + 9, 55, 96),
    emotionalDepth: movie.emotionalDepth,
    audienceSuitability: 84,
    productionDifficulty: clamp(movie.productionDifficulty + 10, 30, 95),
    cost: Math.round(movie.productionBudget * 0.14),
    suggestedBudget: Math.round(movie.productionBudget * 1.45),
    franchiseId: fId,
    entryType: 'Sequel',
  };

  return addNotification(
    {
      ...state,
      franchises: [franchise, ...state.franchises],
      scripts: [sequelScript, ...state.scripts],
      movies: state.movies.map((m) => (m.id === movieId ? { ...m, franchiseId: fId } : m)),
    },
    'Franchise Established',
    `"${franchise.name}" launched! Sequel script "${sequelScript.title}" is now ready in Productions.`,
    'gold',
  );
}

export function refreshScriptMarket(
  state: GameState,
  medium: 'Movie' | 'Series' | 'All' = 'All',
): GameState {
  const writers = state.people.filter((p) => p.role === 'Writer' && p.availability !== 'Retired');
  const franchiseScripts = state.scripts.filter((s) => Boolean(s.franchiseId));
  const movieScripts = state.scripts.filter((s) => !s.franchiseId && (s.medium ?? 'Movie') === 'Movie');
  const seriesScripts = state.scripts.filter((s) => !s.franchiseId && s.medium === 'Series');

  const nextMovies =
    medium === 'Movie' || medium === 'All'
      ? generateDynamicScripts(writers, 6, 'Movie')
      : movieScripts;
  const nextSeries =
    medium === 'Series' || medium === 'All'
      ? generateDynamicScripts(writers, 6, 'Series')
      : seriesScripts;

  const label = medium === 'All' ? 'movie & series' : medium.toLowerCase();
  return addNotification(
    {
      ...state,
      scripts: [...franchiseScripts, ...nextMovies, ...nextSeries],
    },
    'Fresh Pitches Arrived',
    `Agents delivered new dynamic ${label} scripts to the writers’ room.`,
    'gold',
  );
}

export function createFranchiseFromSeries(state: GameState, seriesId: string, franchiseName: string): GameState {
  const series = state.series.find((s) => s.id === seriesId);
  if (!series || !series.report) return state;
  const fId = uid('fran');
  const franchise = {
    id: fId,
    name: franchiseName.trim() || `${series.title} Universe`,
    genre: series.genre,
    movieIds: [],
    seriesIds: [series.id],
    audienceLoyalty: clamp(Math.round(series.report.criticsRating * 0.78 + 12), 25, 95),
    fatigue: 4,
    cumulativeGross: series.report.platformRevenue + series.report.ottLicensingRevenue,
    ipValue: Math.round((series.report.platformRevenue + series.report.ottLicensingRevenue) * 0.65),
  };

  const spinOffScript: ScriptCard = {
    id: uid('scr'),
    title: `${series.title}: Next Chapter`,
    genre: series.genre,
    logline: `A spin-off series expanding the hit world of ${series.title} with fresh leads and higher stakes.`,
    writerId: series.writerId ?? series.showrunnerId,
    language: series.language ?? 'Hindi / English',
    runtime: series.episodeRuntime,
    targetAudience: series.targetAudience ?? 'General',
    storyQuality: clamp((series.scriptQuality ?? 72) + 4, 58, 94),
    originality: clamp((series.originality ?? 70) - 4, 45, 90),
    commercialAppeal: clamp((series.commercialAppeal ?? 74) + 8, 55, 96),
    emotionalDepth: series.emotionalDepth ?? 68,
    audienceSuitability: 84,
    productionDifficulty: clamp((series.productionDifficulty ?? 40) + 6, 25, 95),
    cost: Math.max(22000, Math.round(series.budgetPerEpisode * 0.25)),
    suggestedBudget: Math.round(series.budgetPerEpisode * 1.25),
    franchiseId: fId,
    entryType: 'Spin-Off',
    medium: 'Series',
  };

  return addNotification(
    {
      ...state,
      franchises: [franchise, ...state.franchises],
      scripts: [spinOffScript, ...state.scripts],
      series: state.series.map((s) => (s.id === seriesId ? { ...s, franchiseId: fId } : s)),
    },
    'Series Franchise Launched',
    `"${franchise.name}" created! Spin-off script "${spinOffScript.title}" is now ready in TV & Series.`,
    'gold',
  );
}

export interface CreateSeriesInput {
  title: string;
  format: SeriesFormat;
  genre: Genre;
  logline: string;
  showrunnerId: string;
  directorId: string;
  castIds: string[];
  platformId: string;
  releaseStrategy: Series['releaseStrategy'];
  episodesPerSeason: number;
  episodeRuntime: number;
  budgetPerEpisode: number;
  // Movie-parity optional fields
  scriptId?: string;
  writerId?: string;
  language?: string;
  targetAudience?: Series['targetAudience'];
  leadActorIds?: string[];
  supportingActorIds?: string[];
  cinematographerId?: string;
  composerId?: string;
  marketingBudget?: number;
  franchiseId?: string;
  entryType?: Series['entryType'];
  collaboration?: ProjectCollaboration;
  startImmediately?: boolean;
}

export function startNewSeries(state: GameState, input: CreateSeriesInput): { state: GameState; error?: string } {
  const platform = state.platforms.find((p) => p.id === input.platformId && p.status !== 'Collapsed' && p.status !== 'Merged');
  if (!platform) return { state, error: 'Select an active streaming platform or broadcaster.' };

  const script = input.scriptId ? state.scripts.find((s) => s.id === input.scriptId) : undefined;
  const leadIds = input.leadActorIds?.length ? input.leadActorIds : input.castIds;
  const supportingIds = input.supportingActorIds ?? [];
  const allCastIds = Array.from(
    new Set([
      ...leadIds,
      ...supportingIds,
    ].filter(Boolean)),
  );
  const crewIds = Array.from(
    new Set([
      input.directorId,
      input.showrunnerId,
      input.cinematographerId ?? '',
      input.composerId ?? '',
      ...allCastIds,
    ].filter(Boolean)),
  );

  // Only charge per-project talent fees when movie-parity script/crew mode is used;
  // legacy callers (without scriptId/marketingBudget/crew) keep simple pilot upfront cost.
  const hasFullCrew = Boolean(
    input.scriptId || input.cinematographerId || input.composerId || (input.marketingBudget ?? 0) > 0,
  );
  const castCost = hasFullCrew
    ? crewIds.reduce((sum, id) => {
        const p = state.people.find((person) => person.id === id);
        if (!p) return sum;
        // Exclusive contract saves 55% of project fee, matching movies
        return sum + (p.exclusiveContract ? Math.round(p.salary * 0.45) : p.salary);
      }, 0)
    : 0;
  const scriptFee = script
    ? input.entryType === 'Sequel' || input.entryType === 'Spin-Off'
      ? Math.round(script.cost * 1.35)
      : script.cost
    : 0;
  const marketingBudget = input.marketingBudget ?? 0;
  const pilotUpfront = Math.round(input.budgetPerEpisode * 2);
  const partnerFundingPct = input.collaboration ? input.collaboration.costSharePct / 100 : 0;
  const effectiveBudgetOutlay = Math.round((pilotUpfront + marketingBudget) * (1 - partnerFundingPct));
  const totalUpfront = effectiveBudgetOutlay + castCost + scriptFee;

  if (totalUpfront > state.studio.cash) {
    return {
      state,
      error: `Insufficient studio capital. Need ${formatINR(totalUpfront)}, have ${formatINR(state.studio.cash)}.`,
    };
  }

  const totalWeeks = input.startImmediately
    ? 0
    : hasFullCrew
    ? input.budgetPerEpisode >= 10 * LAKH
      ? 4
      : input.budgetPerEpisode >= 3 * LAKH
      ? 3
      : 2
    : 0;

  const isFinale = input.entryType === 'Finale';
  const series: Series = {
    id: uid('ser'),
    title: input.title.trim() || script?.title || 'Untitled Series',
    format: input.format,
    genre: input.genre,
    logline: input.logline.trim() || script?.logline || 'An ambitious serialized story.',
    showrunnerId: input.showrunnerId,
    directorId: input.directorId,
    castIds: allCastIds,
    platformId: platform.id,
    platformName: platform.name,
    releaseStrategy: input.releaseStrategy,
    episodeRuntime: input.episodeRuntime,
    episodesPerSeason: input.episodesPerSeason,
    budgetPerEpisode: input.budgetPerEpisode,
    currentSeason: 1,
    status: 'Airing',
    episodes: [],
    totalRevenue: 0,
    totalCost: Math.round(pilotUpfront * (1 - partnerFundingPct)) + castCost + scriptFee,
    hype: clamp(
      (isFinale ? 94 : 26) +
        Math.round((marketingBudget / Math.max(pilotUpfront, LAKH)) * 24) +
        Math.round(state.player.fame * 0.3) +
        (input.collaboration?.hypeBonus ?? 0),
      20,
      100,
    ),
    avgRating: 0,
    createdWeek: state.totalWeeksPlayed,
    franchiseId: input.franchiseId ?? script?.franchiseId,
    hasCliffhangerFinale: false,
    spinOffCount: 0,
    // Movie-parity metadata
    scriptId: input.scriptId,
    writerId: input.writerId ?? input.showrunnerId,
    language: input.language ?? script?.language ?? 'Hindi / English',
    targetAudience: input.targetAudience ?? script?.targetAudience ?? 'General',
    leadActorIds: leadIds,
    supportingActorIds: supportingIds,
    cinematographerId: input.cinematographerId,
    composerId: input.composerId,
    scriptQuality: isFinale ? 100 : script?.storyQuality ?? 68,
    originality: isFinale ? 100 : script?.originality ?? 66,
    commercialAppeal: isFinale ? 100 : script?.commercialAppeal ?? 70,
    emotionalDepth: isFinale ? 100 : script?.emotionalDepth ?? 64,
    productionDifficulty: script?.productionDifficulty ?? 40,
    marketingBudget,
    castCost: castCost + scriptFee,
    totalWeeks,
    weeksElapsed: 0,
    stage: totalWeeks > 0 ? 'Pre-Production' : 'Released',
    productionBoost: 0,
    posterArt: pickPosterArt(input.genre),
    entryType: input.entryType ?? script?.entryType ?? 'Original',
    collaboration: input.collaboration,
    ownedByPlayer: true,
    studioName: state.studio.name,
    ottSold: false,
  };

  let next: GameState = {
    ...state,
    studio: {
      ...state.studio,
      cash: state.studio.cash - totalUpfront,
    },
    people: state.people.map((p) =>
      crewIds.includes(p.id)
        ? { ...p, availability: 'Busy', relationship: clamp(p.relationship + 4, -100, 100) }
        : p,
    ),
    series: [series, ...state.series],
    player: {
      ...state.player,
      leadership: clamp(state.player.leadership + 1, 1, 100),
      creativity: clamp(state.player.creativity + 1, 1, 100),
    },
  };

  next = addNews(
    next,
    'Streaming',
    `${platform.name} orders "${series.title}" (${series.format})`,
    `Season 1 greenlit for ${series.episodesPerSeason} episodes (${formatINR(totalUpfront)} commitment) on ${series.releaseStrategy.toLowerCase()} rollout.`,
  );
  next = addNotification(
    next,
    'Series Commissioned',
    totalWeeks > 0
      ? `"${series.title}" entered pre-production (${totalWeeks} wk prep before premiere on ${platform.name}).`
      : `"${series.title}" premieres immediately on ${platform.name}.`,
    'gold',
  );
  return { state: next };
}

export function resolveSeriesDecision(state: GameState, seriesId: string, optionId: string): GameState {
  const series = state.series.find((s) => s.id === seriesId);
  if (!series || !series.pendingDecision) return state;
  const opt = series.pendingDecision.options.find((o) => o.id === optionId);
  if (!opt) return state;
  const actualCost = Math.min(opt.cost, state.studio.cash);
  const canAfford = state.studio.cash >= opt.cost;
  const effQuality = canAfford ? opt.qualityDelta : Math.min(0, opt.qualityDelta);
  const effBuzz = canAfford ? opt.buzzDelta : 0;

  return addNotification(
    {
      ...state,
      studio: {
        ...state.studio,
        cash: state.studio.cash - (canAfford ? actualCost : 0),
      },
      series: state.series.map((s) =>
        s.id === seriesId
          ? {
              ...s,
              totalCost: s.totalCost + (canAfford ? actualCost : 0),
              productionBoost: (s.productionBoost ?? 0) + effQuality,
              hype: clamp(s.hype + effBuzz, 5, 100),
              pendingDecision: undefined,
            }
          : s,
      ),
    },
    'Showrunner Decision Made',
    `"${series.title}": ${opt.label}${!canAfford ? ' (trimmed due to low cash)' : ''}.`,
    effQuality >= 0 ? 'green' : 'neutral',
  );
}

function generateEpisode(series: Series, state: GameState, epNumber: number): Episode {
  const showrunner = state.people.find((p) => p.id === (series.writerId ?? series.showrunnerId));
  const director = state.people.find((p) => p.id === series.directorId);
  const dp = state.people.find((p) => p.id === series.cinematographerId);
  const composer = state.people.find((p) => p.id === series.composerId);
  const cast = series.castIds.map((id) => state.people.find((p) => p.id === id)).filter(Boolean);
  const castAvg = cast.length ? cast.reduce((s, p) => s + (p?.ability ?? 55), 0) / cast.length : 55;
  const craftAvg = ((dp?.ability ?? 58) + (composer?.ability ?? 58)) / 2;
  const facilityBonus = state.studio.upgrades.reduce((s, u) => s + u.qualityBonus * u.level, 0);
  const isFinale = epNumber === series.episodesPerSeason;
  const baseQuality =
    (series.scriptQuality ?? 66) * 0.25 +
    (showrunner?.ability ?? 60) * 0.22 +
    (director?.ability ?? 60) * 0.14 +
    castAvg * 0.24 +
    craftAvg * 0.08 +
    state.player.creativity * 0.08 +
    (series.productionBoost ?? 0) * 0.8 +
    facilityBonus * 0.4 +
    (Math.random() - 0.35) * 14;
  const rating = Number(clamp(baseQuality / 10 + (isFinale ? 0.45 : 0), 4.0, 9.7).toFixed(1));
  const criticalScore = Math.round(clamp(rating * 10 + (Math.random() - 0.5) * 10, 38, 96));
  const prevRetention = series.episodes.length ? series.episodes[series.episodes.length - 1].retentionPct : 92;
  const retentionPct = Math.round(clamp(prevRetention + (rating >= 7.6 ? 2 : rating >= 6.4 ? -2 : -6), 34, 98));
  const platformReach = (state.platforms.find((p) => p.id === series.platformId)?.subscribers ?? 10) * 0.085;
  const strategyMult = series.releaseStrategy === 'Binge Drop' ? 1.12 : series.releaseStrategy === 'Split Season' ? 1.04 : 1.0;
  const viewership = Number(
    Math.max(0.28, platformReach * (retentionPct / 100) * (series.hype / 48) * strategyMult * (0.9 + Math.random() * 0.3)).toFixed(2),
  );
  const reactions =
    rating >= 8.2
      ? ['Fans flooding Chirper with fan theories.', 'Top trending clip on ReelRush overnight.']
      : rating >= 6.8
      ? ['Steady praise for lead chemistry and pacing.', 'Strong mid-week binge completion.']
      : ['Viewers split on subplot pacing.', 'Mixed chatter across FanSpace threads.'];

  return {
    number: epNumber,
    title: randomEpisodeTitle(epNumber, series.genre, isFinale, series.currentSeason),
    season: series.currentSeason,
    rating,
    viewership,
    retentionPct,
    criticalScore,
    socialReaction: reactions[Math.floor(Math.random() * reactions.length)],
    cliffhanger: isFinale,
    guestStarName: Math.random() < 0.25 ? randomPersonName() : undefined,
  };
}

export function finalizeSeriesSeasonReport(state: GameState, seriesId: string, randomFactor?: number): GameState {
  const series = state.series.find((s) => s.id === seriesId);
  if (!series) return state;

  const director = state.people.find((p) => p.id === series.directorId);
  const showrunner = state.people.find((p) => p.id === (series.writerId ?? series.showrunnerId));
  const leadIds = series.leadActorIds?.length ? series.leadActorIds : series.castIds;
  const leads = leadIds.map((id) => state.people.find((p) => p.id === id)).filter(Boolean) as typeof state.people;
  const genreTrend = state.genreTrends.find((g) => g.genre === series.genre);
  const franchise = series.franchiseId ? state.franchises.find((f) => f.id === series.franchiseId) : undefined;

  const report = computeSeriesSeasonReport({
    series,
    director,
    showrunner,
    leads,
    player: state.player,
    studio: state.studio,
    genreTrend,
    franchiseBonus: franchise ? franchise.audienceLoyalty * 0.45 : 0,
    franchiseFatigue: franchise ? franchise.fatigue : 0,
    randomFactor,
  });

  const ottOffers = generateSeriesOttOffers({ ...series, report }, state.platforms, state.player.negotiation);

  const fameGain =
    report.verdict === 'Blockbuster' ? 11 : report.verdict === 'Hit' ? 6 : report.verdict === 'Average' ? 3 : 1;
  const repGain =
    report.verdict === 'Blockbuster' ? 10 : report.verdict === 'Hit' ? 5 : report.verdict === 'Average' ? 2 : report.verdict === 'Underperformer' ? -2 : -5;
  const followerGain =
    report.verdict === 'Blockbuster' ? 280000 : report.verdict === 'Hit' ? 85000 : report.verdict === 'Average' ? 18000 : 3500;

  const crewSet = new Set([
    series.showrunnerId,
    series.writerId ?? '',
    series.directorId,
    series.cinematographerId ?? '',
    series.composerId ?? '',
    ...series.castIds,
  ].filter(Boolean));

  const updatedPeople = state.people.map((p) => {
    if (!crewSet.has(p.id)) return p;
    const popDelta = report.verdict === 'Blockbuster' ? 8 : report.verdict === 'Hit' ? 4 : report.verdict === 'Average' ? 1 : -2;
    const salaryMult = report.verdict === 'Blockbuster' ? 1.28 : report.verdict === 'Hit' ? 1.12 : 1.0;
    return {
      ...p,
      availability: 'Available' as const,
      popularity: clamp(p.popularity + popDelta, 5, 100),
      followers: Math.round(p.followers + (report.verdict === 'Blockbuster' ? 180000 : 32000)),
      ability: clamp(p.ability + (report.criticsRating >= 75 ? 2 : 1), 20, 100),
      salary: Math.round(p.salary * salaryMult),
      careerFilmIds: [...p.careerFilmIds, series.id],
      trendDirection: popDelta >= 4 ? ('rising' as const) : popDelta < 0 ? ('declining' as const) : p.trendDirection,
    };
  });

  // Big series boost host OTT platform popularity, subscribers, reputation & valuation
  const isFinale = series.entryType === 'Finale';
  const hostPlatform = state.platforms.find((p) => p.id === series.platformId && p.status !== 'Collapsed');
  let hostSubGain = 0;
  let hostRepGain = 0;
  let hostGrowthGain = 0;
  let updatedPlatforms = state.platforms;
  if (hostPlatform) {
    const baseViewBoost = Math.min(4.2, report.peakViewership * 0.45);
    const verdictMult =
      report.verdict === 'Blockbuster'
        ? 2.1
        : report.verdict === 'Hit'
        ? 1.45
        : report.verdict === 'Average'
        ? 0.65
        : report.verdict === 'Underperformer'
        ? 0.15
        : 0;
    const finaleBoost = isFinale ? 1.85 : 0;
    const bigBudgetBoost = (series.budgetPerEpisode * series.episodesPerSeason + (series.marketingBudget ?? 0)) >= 25 * LAKH ? 0.85 : 0;
    hostSubGain = Number(clamp((baseViewBoost + finaleBoost + bigBudgetBoost) * verdictMult, 0, 12.5).toFixed(2));
    hostRepGain =
      report.verdict === 'Blockbuster' ? 7 : report.verdict === 'Hit' ? 4 : report.verdict === 'Average' ? 1 : 0;
    if (isFinale && report.verdict !== 'Disaster') hostRepGain += 2;
    hostGrowthGain =
      report.verdict === 'Blockbuster' ? 2.6 : report.verdict === 'Hit' ? 1.4 : report.verdict === 'Average' ? 0.3 : 0;

    if (hostSubGain > 0 || hostRepGain > 0) {
      const mapped = state.platforms.map((p) => {
        if (p.id !== hostPlatform.id) return p;
        return recalculatePlatformValuation({
          ...p,
          subscribers: Number((p.subscribers + hostSubGain).toFixed(2)),
          brandReputation: clamp(p.brandReputation + hostRepGain, 20, 99),
          growthRate: Number(clamp(p.growthRate + hostGrowthGain, -8, 38).toFixed(1)),
          exclusiveIpCount: p.exclusiveIpCount + (report.verdict === 'Blockbuster' || report.verdict === 'Hit' ? 1 : 0),
          contentLibraryValue: p.contentLibraryValue + Math.round(report.platformRevenue * 0.8),
          status: p.status === 'Struggling' && hostSubGain >= 1.5 ? ('Stable' as const) : p.status,
        });
      });
      updatedPlatforms = recalculateMarketShares(mapped);
    }
  }

  const updatedFranchises = series.franchiseId
    ? state.franchises.map((f) =>
        f.id === series.franchiseId
          ? {
              ...f,
              seriesIds: f.seriesIds.includes(series.id) ? f.seriesIds : [...f.seriesIds, series.id],
              audienceLoyalty: clamp(f.audienceLoyalty + (isFinale ? 20 : report.verdict === 'Blockbuster' ? 12 : report.verdict === 'Hit' ? 7 : -6), 10, 100),
              fatigue: isFinale ? 0 : clamp(f.fatigue + (report.audienceRating >= 7.5 ? 6 : 15), 0, 100),
              cumulativeGross: f.cumulativeGross + report.platformRevenue,
              ipValue: Math.round(f.ipValue + report.platformRevenue * (isFinale ? 0.65 : 0.45)),
              concluded: isFinale ? true : f.concluded,
              finaleProjectId: isFinale ? series.id : f.finaleProjectId,
            }
          : f,
      )
    : state.franchises;

  const updatedSeries = state.series.map((s) =>
    s.id === seriesId
      ? {
          ...s,
          stage: 'Released' as const,
          status: isFinale ? ('Ended' as const) : s.status,
          releaseWeek: state.week,
          releaseYear: state.year,
          pendingDecision: undefined,
          report,
          ottOffers,
          ottSold: false,
          selectedOttDeal: undefined,
        }
      : s,
  );

  const partnerDeduction = report.partnerSharePaid ?? 0;
  let next: GameState = {
    ...state,
    people: updatedPeople,
    series: updatedSeries,
    platforms: updatedPlatforms,
    franchises: updatedFranchises,
    player: {
      ...state.player,
      fame: clamp(state.player.fame + fameGain, 1, 100),
      reputation: clamp(state.player.reputation + repGain, 1, 100),
      socialFollowers: state.player.socialFollowers + followerGain,
      verified: state.player.socialFollowers + followerGain >= 50000 || state.player.fame >= 20,
      publicSentiment: clamp(state.player.publicSentiment + (repGain >= 0 ? 5 : -4), 10, 100),
    },
    studio: {
      ...state.studio,
      cash: Math.max(0, state.studio.cash - partnerDeduction),
      reputation: clamp(state.studio.reputation + repGain, 1, 100),
      lifetimeProfit: state.studio.lifetimeProfit + report.netProfit,
      taxesPaidTotal: state.studio.taxesPaidTotal + report.taxPaid,
      valuation: 0,
    },
    history: [
      {
        id: uid('hist'),
        year: state.year,
        week: state.week,
        type: 'Series',
        title: `${series.title} S${series.currentSeason} (${report.verdict})`,
        summary: `Peak ${report.peakViewership.toFixed(2)}M views · Critics ${report.criticsRating}/100 · Net ${formatINR(report.netProfit, { signed: true })}`,
        value: report.platformRevenue,
      },
      ...state.history,
    ],
    socialPosts: [
      {
        id: uid('soc'),
        network: 'Chirper' as const,
        authorName: 'StreamChart Live',
        authorHandle: '@streamchart',
        isPlayer: false,
        content: `"${series.title}" Season ${series.currentSeason} wraps with ${report.peakViewership.toFixed(2)}M peak views and ${report.criticsRating}/100 critics score — verdict: ${report.verdict}.`,
        category: (report.verdict === 'Blockbuster' || report.verdict === 'Hit' ? 'Fan Buzz' : 'Rumor') as 'Fan Buzz' | 'Rumor',
        likes: report.verdict === 'Blockbuster' ? 240000 : 38000,
        comments: report.verdict === 'Blockbuster' ? 14200 : 2100,
        shares: report.verdict === 'Blockbuster' ? 28000 : 3600,
        sentiment: (repGain >= 0 ? 'Positive' : 'Negative') as 'Positive' | 'Negative',
        viral: report.verdict === 'Blockbuster',
        weekLabel: formatWeekLabel(state.week, state.year),
        seriesId: series.id,
      },
      ...state.socialPosts,
    ].slice(0, 40),
  };

  next.studio.valuation = recalculateStudioValuation(next.studio, next.movies, next.platforms, next.series);
  next = addNews(
    next,
    'Streaming',
    hostSubGain >= 1.2 && hostPlatform
      ? `${hostPlatform.name} surges +${hostSubGain.toFixed(1)}M subscribers on "${series.title}" buzz!`
      : `"${series.title}" S${series.currentSeason} finishes as ${report.verdict}`,
    `Averaged ${report.avgViewership.toFixed(2)}M viewers with ${report.avgRetention}% retention across ${series.platformName}.${hostSubGain > 0 && hostPlatform ? ` ${hostPlatform.name} gained +${hostSubGain.toFixed(2)}M subs${hostRepGain > 0 ? ` and +${hostRepGain} brand rep` : ''}.` : ''}`,
    ottOffers.length ? `${ottOffers.length} platforms bidding for syndication rights.` : undefined,
  );
  next = addNotification(
    next,
    `Season ${series.currentSeason} Wrapped — ${report.verdict}`,
    `"${series.title}" earned ${formatINR(report.platformRevenue)}${hostSubGain > 0 && hostPlatform ? ` · ${hostPlatform.name} +${hostSubGain.toFixed(2)}M subs` : ''}.`,
    report.netProfit >= 0 ? 'green' : 'gold',
  );
  return next;
}

export function acceptSeriesOttDeal(state: GameState, seriesId: string, dealId: string): GameState {
  const series = state.series.find((s) => s.id === seriesId);
  if (!series || series.ottSold || !series.ottOffers) return state;
  const deal = series.ottOffers.find((d) => d.id === dealId);
  if (!deal) return state;

  const afterTax = Math.round(deal.licenseFee * (1 - state.taxRatePct / 100));
  const tax = deal.licenseFee - afterTax;

  const nextPlatforms = state.platforms.map((p) => {
    if (p.id !== deal.platformId) return p;
    const subBoost = series.report && series.report.criticsRating >= 72 ? 0.3 : 0.12;
    return recalculatePlatformValuation({
      ...p,
      subscribers: Number((p.subscribers + subBoost).toFixed(2)),
      exclusiveIpCount: p.exclusiveIpCount + (deal.exclusive ? 1 : 0),
      contentLibraryValue: p.contentLibraryValue + deal.licenseFee * 2,
    });
  });

  const nextSeries = state.series.map((s) =>
    s.id === seriesId
      ? {
          ...s,
          ottSold: true,
          selectedOttDeal: { ...deal, accepted: true },
          totalRevenue: s.totalRevenue + deal.licenseFee,
          report: s.report
            ? {
                ...s.report,
                ottLicensingRevenue: deal.licenseFee,
                taxPaid: s.report.taxPaid + tax,
                netProfit: s.report.netProfit + afterTax,
              }
            : undefined,
        }
      : s,
  );

  const nextStudioCash = state.studio.cash + afterTax;
  let next: GameState = {
    ...state,
    platforms: nextPlatforms,
    series: nextSeries,
    studio: {
      ...state.studio,
      cash: nextStudioCash,
      taxesPaidTotal: state.studio.taxesPaidTotal + tax,
      lifetimeRevenue: state.studio.lifetimeRevenue + deal.licenseFee,
      lifetimeProfit: state.studio.lifetimeProfit + afterTax,
      valuation: 0,
    },
    ledger: [
      ...state.ledger,
      {
        week: state.week,
        year: state.year,
        studioCash: nextStudioCash,
        personalCash: state.player.personalCash,
        debt: state.studio.debt,
        revenue: deal.licenseFee,
        expenses: tax,
        netProfit: afterTax,
        label: `Series Syndication: ${series.title} (${deal.platformName})`,
      },
    ].slice(-60),
  };
  next.studio.valuation = recalculateStudioValuation(next.studio, next.movies, next.platforms, next.series);
  next = addNews(
    next,
    'Streaming',
    `${deal.platformName} licenses "${series.title}" S${series.currentSeason} for ${formatINR(deal.licenseFee)}`,
    `${deal.exclusive ? 'Exclusive' : 'Non-exclusive'} ${deal.territory.toLowerCase()} streaming window (${deal.exclusivityMonths} mo).`,
  );
  next = addNotification(next, 'Syndication Deal Closed', `${deal.platformName} paid ${formatINR(afterTax)} net for "${series.title}".`, 'green');
  return next;
}

export function renewOrCancelSeries(state: GameState, seriesId: string, action: 'renew' | 'cancel' | 'spinoff'): GameState {
  const s = state.series.find((x) => x.id === seriesId);
  if (!s) return state;

  const crewSet = new Set([
    s.showrunnerId,
    s.writerId ?? '',
    s.directorId,
    s.cinematographerId ?? '',
    s.composerId ?? '',
    ...s.castIds,
  ].filter(Boolean));

  if (action === 'cancel') {
    return addNotification(
      {
        ...state,
        people: state.people.map((p) => (crewSet.has(p.id) ? { ...p, availability: 'Available' as const } : p)),
        series: state.series.map((x) =>
          x.id === seriesId ? { ...x, status: 'Cancelled' as const, pendingDecision: undefined } : x,
        ),
      },
      'Series Cancelled',
      `"${s.title}" has been concluded after Season ${s.currentSeason}.`,
      'neutral',
    );
  }

  if (action === 'spinoff') {
    const spinCost = Math.round(s.budgetPerEpisode * 1.6);
    if (state.studio.cash < spinCost) return state;
    const suffixes = ['Origins', 'Aftermath', 'Night Watch', 'Zero Hour', 'The Next Line'];
    const suffix = suffixes[s.spinOffCount % suffixes.length];
    const spinoff: Series = {
      ...s,
      id: uid('ser'),
      title: `${s.title}: ${suffix}`,
      currentSeason: 1,
      status: 'Airing',
      episodes: [],
      totalRevenue: 0,
      totalCost: spinCost,
      hype: clamp(s.hype + 12, 40, 92),
      avgRating: 0,
      createdWeek: state.totalWeeksPlayed,
      spinOffCount: 0,
      entryType: 'Spin-Off',
      stage: 'Pre-Production',
      weeksElapsed: 0,
      totalWeeks: 2,
      pendingDecision: undefined,
      report: undefined,
      ottOffers: undefined,
      selectedOttDeal: undefined,
      ottSold: false,
    };
    return addNotification(
      {
        ...state,
        studio: { ...state.studio, cash: state.studio.cash - spinCost },
        series: [spinoff, ...state.series.map((x) => (x.id === seriesId ? { ...x, spinOffCount: x.spinOffCount + 1 } : x))],
      },
      'Spin-Off Ordered',
      `"${spinoff.title}" entered pre-production for ${spinoff.platformName}.`,
      'gold',
    );
  }

  // Renew for next season
  return addNotification(
    {
      ...state,
      people: state.people.map((p) => (crewSet.has(p.id) ? { ...p, availability: 'Busy' as const } : p)),
      series: state.series.map((x) =>
        x.id === seriesId
          ? {
              ...x,
              currentSeason: x.currentSeason + 1,
              status: 'Airing' as const,
              stage: 'Pre-Production' as const,
              weeksElapsed: 0,
              totalWeeks: 2,
              pendingDecision: undefined,
              ottOffers: undefined,
              selectedOttDeal: undefined,
              ottSold: false,
              hype: clamp(x.hype + 8, 30, 95),
            }
          : x,
      ),
    },
    'Season Renewed',
    `"${s.title}" renewed for Season ${s.currentSeason + 1}!`,
    'green',
  );
}

export function hireExclusiveContract(state: GameState, personId: string): { state: GameState; error?: string } {
  const person = state.people.find((p) => p.id === personId);
  if (!person) return { state, error: 'Talent not found.' };
  if (person.exclusiveContract) return { state, error: 'Already signed to your studio.' };

  const signingBonus = Math.round(person.salary * 0.8);
  const monthlyRetainer = Math.round(person.salary * 0.12);
  if (state.studio.cash < signingBonus) {
    return { state, error: `Need ${formatINR(signingBonus)} signing bonus.` };
  }

  return {
    state: addNotification(
      {
        ...state,
        studio: { ...state.studio, cash: state.studio.cash - signingBonus },
        people: state.people.map((p) =>
          p.id === personId
            ? {
                ...p,
                relationship: clamp(p.relationship + 18, -100, 100),
                exclusiveContract: {
                  monthsRemaining: 12,
                  monthlyRetainer,
                  bonusClause: signingBonus,
                },
              }
            : p,
        ),
      },
      'Exclusive Deal Signed',
      `${person.name} signed a 12-month exclusive deal (${formatINR(monthlyRetainer)}/mo retainer, 55% off project fees).`,
      'green',
    ),
  };
}

export function bondWithPerson(state: GameState, personId: string): GameState {
  const p = state.people.find((x) => x.id === personId);
  if (!p) return state;
  const cost = 10000;
  if (state.player.personalCash < cost) return state;
  return addNotification(
    {
      ...state,
      player: {
        ...state.player,
        personalCash: state.player.personalCash - cost,
        networking: clamp(state.player.networking + 2, 1, 100),
      },
      people: state.people.map((x) =>
        x.id === personId ? { ...x, relationship: clamp(x.relationship + 12, -100, 100) } : x,
      ),
    },
    'Networking Dinner',
    `Shared an evening dinner with ${p.name}. Relationship warmed (+12).`,
    'gold',
  );
}

export function purchaseStudioUpgrade(state: GameState, upgradeId: string): { state: GameState; error?: string } {
  const u = state.studio.upgrades.find((x) => x.id === upgradeId);
  if (!u) return { state, error: 'Upgrade not found.' };
  if (u.level >= u.maxLevel) return { state, error: 'Already at max level.' };
  const levelCost = Math.round(u.cost * Math.pow(1.9, u.level));
  if (state.studio.cash < levelCost) {
    return { state, error: `Insufficient studio cash. Need ${formatINR(levelCost)}.` };
  }

  const nextUpgrades = state.studio.upgrades.map((x) =>
    x.id === upgradeId ? { ...x, level: x.level + 1 } : x,
  );
  const nextOverhead = state.studio.monthlyOverhead + u.monthlyUpkeep;
  const nextSlots = 2 + nextUpgrades.reduce((s, x) => s + x.slotBonus * x.level, 0);

  const next: GameState = {
    ...state,
    studio: {
      ...state.studio,
      cash: state.studio.cash - levelCost,
      staffCount: state.studio.staffCount + 4,
      maxConcurrentProjects: nextSlots,
      monthlyOverhead: nextOverhead,
      reputation: clamp(state.studio.reputation + 4, 1, 100),
      upgrades: nextUpgrades,
    },
  };
  next.studio.valuation = recalculateStudioValuation(next.studio, next.movies, next.platforms);
  return {
    state: addNotification(next, 'Studio Upgraded', `${u.name} reached Level ${u.level + 1}.`, 'green'),
  };
}

export function borrowOrRepayLoan(state: GameState, amount: number, kind: 'borrow' | 'repay'): { state: GameState; error?: string } {
  if (amount <= 0) return { state, error: 'Enter a valid amount.' };
  if (kind === 'borrow') {
    const maxCredit = Math.max(25 * LAKH, Math.round(state.studio.valuation * 0.65));
    if (state.studio.debt + amount > maxCredit) {
      return { state, error: `Credit limit exceeded. Maximum total debt is ${formatINR(maxCredit)} based on studio valuation.` };
    }
    return {
      state: addNotification(
        {
          ...state,
          studio: {
            ...state.studio,
            cash: state.studio.cash + amount,
            debt: state.studio.debt + amount,
          },
        },
        'Financing Approved',
        `Borrowed ${formatINR(amount)} at ${state.studio.interestRateAnnual}% annual interest.`,
        'gold',
      ),
    };
  }
  const repayAmt = Math.min(amount, state.studio.debt, state.studio.cash);
  if (repayAmt <= 0) return { state, error: 'Nothing to repay or insufficient cash.' };
  return {
    state: addNotification(
      {
        ...state,
        studio: {
          ...state.studio,
          cash: state.studio.cash - repayAmt,
          debt: state.studio.debt - repayAmt,
        },
      },
      'Debt Repaid',
      `Paid down ${formatINR(repayAmt)} of studio principal.`,
      'green',
    ),
  };
}

export function transferPersonalStudio(state: GameState, amount: number, dir: 'invest' | 'dividend'): { state: GameState; error?: string } {
  if (amount <= 0) return { state, error: 'Enter a valid amount.' };
  if (dir === 'invest') {
    if (state.player.personalCash < amount) return { state, error: 'Insufficient personal cash.' };
    return {
      state: addNotification(
        {
          ...state,
          player: { ...state.player, personalCash: state.player.personalCash - amount },
          studio: { ...state.studio, cash: state.studio.cash + amount },
        },
        'Capital Injected',
        `Moved ${formatINR(amount)} from personal wealth into ${state.studio.name}.`,
        'green',
      ),
    };
  }
  if (state.studio.cash < amount) return { state, error: 'Insufficient studio cash.' };
  const tax = Math.round(amount * 0.1);
  return {
    state: addNotification(
      {
        ...state,
        player: { ...state.player, personalCash: state.player.personalCash + (amount - tax) },
        studio: {
          ...state.studio,
          cash: state.studio.cash - amount,
          taxesPaidTotal: state.studio.taxesPaidTotal + tax,
        },
      },
      'Dividend Drawn',
      `Paid ${formatINR(amount - tax)} net (${formatINR(tax)} dividend tax) to personal account.`,
      'gold',
    ),
  };
}

export function openNegotiation(state: GameState, platformId: string, dealType: AcquisitionType): GameState {
  const platform = state.platforms.find((p) => p.id === platformId);
  if (!platform) return state;
  const stake =
    dealType === 'Full Acquisition'
      ? 100
      : dealType === 'Majority Stake'
      ? 55
      : dealType === 'Hostile Takeover'
      ? 51
      : dealType === 'Merger'
      ? 50
      : dealType === 'Strategic Partnership'
      ? 15
      : 20;
  const initialOffer = Math.round(platform.equityValue * (stake / 100) * 1.05);

  const neg: AcquisitionNegotiation = {
    id: uid('neg'),
    platformId,
    dealType,
    targetStakePct: stake,
    offerEquityPrice: initialOffer,
    cashPct: 70,
    sharesPct: 20,
    installmentMonths: 12,
    earnoutPct: 10,
    ownerCounterOffer: null,
    round: 1,
    maxRounds: 4,
    dueDiligenceDone: false,
    shareholderApproval: 'Pending',
    regulatoryApproval: 'Pending',
    status: 'Open',
    ownerMessage: `${platform.owner.name} (${platform.owner.personality}, ${platform.owner.negotiatingStyle} style): "I am listening. Present your valuation and payment structure for ${stake}% of ${platform.name}."`,
  };
  return { ...state, activeNegotiation: neg };
}

export function submitNegotiationOffer(
  state: GameState,
  update: Partial<Pick<AcquisitionNegotiation, 'offerEquityPrice' | 'cashPct' | 'sharesPct' | 'earnoutPct' | 'installmentMonths' | 'dueDiligenceDone'>>,
): GameState {
  if (!state.activeNegotiation) return state;
  const platform = state.platforms.find((p) => p.id === state.activeNegotiation!.platformId);
  if (!platform) return state;

  const merged: AcquisitionNegotiation = { ...state.activeNegotiation, ...update };
  const evaluated = evaluateAcquisitionOffer(
    merged,
    platform,
    state.player.negotiation,
    state.studio.cash,
    state.studio.reputation,
  );

  let next: GameState = { ...state, activeNegotiation: evaluated };
  if (evaluated.status === 'Accepted') {
    const cashRequired = Math.round(evaluated.offerEquityPrice * (evaluated.cashPct / 100));
    const debtTaken = Math.round(evaluated.offerEquityPrice * ((100 - evaluated.cashPct - evaluated.sharesPct) / 100));
    const newStake = clamp(platform.playerStakePct + evaluated.targetStakePct, 0, 100);
    const becomesOwned = newStake >= 51;

    next = {
      ...next,
      studio: {
        ...next.studio,
        cash: Math.max(0, next.studio.cash - cashRequired),
        debt: next.studio.debt + debtTaken,
        reputation: clamp(next.studio.reputation + (becomesOwned ? 18 : 6), 1, 100),
      },
      player: {
        ...next.player,
        fame: clamp(next.player.fame + (becomesOwned ? 15 : 5), 1, 100),
        businessIntelligence: clamp(next.player.businessIntelligence + 4, 1, 100),
      },
      platforms: next.platforms.map((p) =>
        p.id === platform.id
          ? {
              ...p,
              playerStakePct: newStake,
              ownedByPlayer: becomesOwned,
              acquiredHistory: [...p.acquiredHistory, `${state.studio.name} acquired ${evaluated.targetStakePct}% (${state.year})`],
            }
          : p,
      ),
      history: [
        {
          id: uid('hist'),
          year: state.year,
          week: state.week,
          type: 'Acquisition',
          title: `${evaluated.dealType}: ${platform.name} (${evaluated.targetStakePct}%)`,
          summary: `Closed at ${formatINR(evaluated.offerEquityPrice)} equity valuation.`,
          value: evaluated.offerEquityPrice,
        },
        ...next.history,
      ],
    };
    next.studio.valuation = recalculateStudioValuation(next.studio, next.movies, next.platforms);
    next = addNews(
      next,
      'Business',
      `${state.studio.name} closes ${evaluated.targetStakePct}% stake in ${platform.name}!`,
      `Landmark ${formatINR(evaluated.offerEquityPrice)} ${evaluated.dealType.toLowerCase()} reshapes the global streaming landscape.`,
    );
    next = addNotification(next, 'Acquisition Complete!', `You now own ${newStake}% of ${platform.name}.`, 'green');
  }

  return next;
}

export function manageOwnedPlatform(
  state: GameState,
  platformId: string,
  action: 'price_up' | 'price_down' | 'invest_originals' | 'cut_opex' | 'expand_intl' | 'rebrand',
  newName?: string,
): GameState {
  const p = state.platforms.find((x) => x.id === platformId);
  if (!p || !p.ownedByPlayer) return state;

  const updated = recalculatePlatformValuation({
    ...p,
    monthlyPrice: action === 'price_up' ? p.monthlyPrice + 20 : action === 'price_down' ? Math.max(59, p.monthlyPrice - 20) : p.monthlyPrice,
    churnRate: action === 'price_up' ? clamp(p.churnRate + 0.4, 1.5, 8) : action === 'price_down' ? clamp(p.churnRate - 0.35, 1.5, 8) : p.churnRate,
    originalsBudget: action === 'invest_originals' ? Math.round(p.originalsBudget * 1.15) : p.originalsBudget,
    growthRate: action === 'invest_originals' ? p.growthRate + 2.2 : action === 'expand_intl' ? p.growthRate + 1.8 : p.growthRate,
    operatingExpenses: action === 'cut_opex' ? Math.round(p.operatingExpenses * 0.92) : p.operatingExpenses,
    brandReputation: action === 'cut_opex' ? clamp(p.brandReputation - 2, 20, 100) : action === 'rebrand' ? clamp(p.brandReputation + 4, 20, 100) : p.brandReputation,
    internationalPresence: action === 'expand_intl' ? clamp(p.internationalPresence + 10, 10, 100) : p.internationalPresence,
    name: action === 'rebrand' && newName?.trim() ? newName.trim() : p.name,
  });

  return addNotification(
    {
      ...state,
      platforms: state.platforms.map((x) => (x.id === platformId ? updated : x)),
    },
    'Platform Strategy Updated',
    `${updated.name} adjusted. Estimated equity value: ${formatINR(updated.equityValue)}.`,
    'gold',
  );
}

export function acquireRivalCompany(state: GameState, rivalId: string): { state: GameState; error?: string } {
  const r = state.rivals.find((x) => x.id === rivalId);
  if (!r || r.ownedByPlayer) return { state, error: 'Already owned.' };
  if (state.studio.cash < r.acquisitionPrice) {
    return { state, error: `Need ${formatINR(r.acquisitionPrice)} cash to acquire ${r.name}.` };
  }
  const next: GameState = {
    ...state,
    studio: {
      ...state.studio,
      cash: state.studio.cash - r.acquisitionPrice,
      reputation: clamp(state.studio.reputation + 10, 1, 100),
      lifetimeRevenue: state.studio.lifetimeRevenue,
    },
    rivals: state.rivals.map((x) => (x.id === rivalId ? { ...x, ownedByPlayer: true } : x)),
    history: [
      {
        id: uid('hist'),
        year: state.year,
        week: state.week,
        type: 'Acquisition',
        title: `Acquired ${r.name} (${r.type})`,
        summary: `Subsidiary added for ${formatINR(r.acquisitionPrice)}.`,
        value: r.acquisitionPrice,
      },
      ...state.history,
    ],
  };
  next.studio.valuation = recalculateStudioValuation(next.studio, next.movies, next.platforms);
  return { state: addNotification(next, 'Subsidiary Acquired', `${r.name} is now part of your conglomerate!`, 'green') };
}

export function publishSocialPost(
  state: GameState,
  network: SocialNetwork,
  content: string,
  category: GameState['socialPosts'][number]['category'],
  paidBoost = false,
  movieId?: string,
  seriesId?: string,
  collabPersonId?: string,
): { state: GameState; error?: string } {
  const adCost = paidBoost ? 25000 : 0;
  if (paidBoost && state.studio.cash < adCost) {
    return { state, error: `Paid ad campaign costs ${formatINR(adCost)} from studio cash.` };
  }

  const collabPartner = collabPersonId
    ? state.people.find((p) => p.id === collabPersonId)
    : undefined;
  const collabReachBoost = collabPartner
    ? 1.35 + Math.min(1.6, collabPartner.followers / 4000000)
    : 1;
  const collabViralBoost = collabPartner
    ? collabPartner.isInfluencer
      ? 0.24
      : 0.14
    : 0;

  const viralChance = (paidBoost ? 0.32 : 0.14) + state.player.fame / 300 + collabViralBoost;
  const isViral = Math.random() < viralChance;
  const reachMult = (isViral ? 4.5 : 1) * (paidBoost ? 2.1 : 1) * collabReachBoost;
  const likes = Math.round((state.player.socialFollowers * 0.08 + 120) * reachMult * (0.7 + Math.random() * 0.7));
  const comments = Math.round(likes * 0.06);
  const shares = Math.round(likes * 0.09);
  const followerGain = Math.round(likes * (isViral ? 0.25 : 0.08));

  const finalContent = collabPartner
    ? `${content.trim()} (Collab w/ ${collabPartner.name})`
    : content.trim();

  const post = {
    id: uid('soc'),
    network,
    authorName: state.player.name,
    authorHandle: `@${state.player.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    isPlayer: true,
    content: finalContent,
    category,
    likes,
    comments,
    shares,
    sentiment: 'Positive' as const,
    viral: isViral,
    weekLabel: formatWeekLabel(state.week, state.year),
    movieId,
    seriesId,
  };

  const hypeAdd = (isViral ? 16 : 6) + (collabPartner ? (collabPartner.isInfluencer ? 6 : 3) : 0);

  return {
    state: addNotification(
      {
        ...state,
        studio: {
          ...state.studio,
          cash: state.studio.cash - adCost,
        },
        people: collabPartner
          ? state.people.map((p) =>
              p.id === collabPartner.id
                ? {
                    ...p,
                    relationship: clamp(p.relationship + 5, -100, 100),
                    followers: Math.round(p.followers + followerGain * 0.4),
                  }
                : p,
            )
          : state.people,
        player: {
          ...state.player,
          socialFollowers: state.player.socialFollowers + followerGain,
          verified: state.player.socialFollowers + followerGain >= 50000 || state.player.verified,
          fame: clamp(state.player.fame + (isViral ? 3 : collabPartner ? 1 : 0), 1, 100),
          publicSentiment: clamp(state.player.publicSentiment + (isViral ? 5 : 1), 5, 100),
        },
        movies: movieId
          ? state.movies.map((m) => (m.id === movieId ? { ...m, hype: clamp(m.hype + hypeAdd, 0, 100) } : m))
          : state.movies,
        series: seriesId
          ? state.series.map((s) => (s.id === seriesId ? { ...s, hype: clamp(s.hype + hypeAdd, 0, 100) } : s))
          : state.series,
        socialPosts: [post, ...state.socialPosts].slice(0, 40),
      },
      isViral ? 'Collab Post Went Viral!' : collabPartner ? 'Collab Post Published' : 'Post Published',
      `${network}: +${followerGain.toLocaleString('en-IN')} followers${collabPartner ? ` · w/ ${collabPartner.name}` : ''}${movieId ? ' · Movie hype boosted!' : seriesId ? ' · Series hype boosted!' : ''}`,
      isViral ? 'gold' : 'green',
    ),
  };
}

export function launchFranchiseFinaleMovie(
  state: GameState,
  franchiseId: string,
  opts?: {
    title?: string;
    directorId?: string;
    leadActorId?: string;
    collaboratorId?: string;
    instantRelease?: boolean;
  },
): { state: GameState; movieId?: string; error?: string } {
  const franchise = state.franchises.find((f) => f.id === franchiseId);
  if (!franchise) return { state, error: 'Franchise not found.' };
  if (franchise.concluded) return { state, error: 'This franchise has already concluded its Grand Finale.' };

  const activeCount = state.movies.filter((m) => m.stage !== 'Released').length;
  if (!opts?.instantRelease && activeCount >= state.studio.maxConcurrentProjects) {
    return {
      state,
      error: `Studio capacity reached (${activeCount}/${state.studio.maxConcurrentProjects}). Release an active film or choose Instant Premiere.`,
    };
  }

  const maxFeePerSlot = Math.max(40000, Math.round(state.studio.cash * 0.14));
  const pickBest = (role: GameState['people'][number]['role'], overrideId?: string) => {
    if (overrideId) {
      const found = state.people.find((p) => p.id === overrideId);
      if (found) return found;
    }
    const pool = state.people.filter((p) => p.role === role && p.availability !== 'Retired');
    const available = pool.filter((p) => p.availability === 'Available');
    const source = available.length ? available : pool;
    const feeOf = (p: (typeof source)[number]) => (p.exclusiveContract ? Math.round(p.salary * 0.45) : p.salary);
    const affordable = source.filter((p) => feeOf(p) <= maxFeePerSlot);
    if (affordable.length > 0) {
      return [...affordable].sort((a, b) => (b.ability + b.popularity) - (a.ability + a.popularity))[0];
    }
    return [...source].sort((a, b) => feeOf(a) - feeOf(b))[0];
  };

  const director = pickBest('Director', opts?.directorId);
  const lead = pickBest('Actor', opts?.leadActorId);
  const writer = pickBest('Writer');
  const dp = pickBest('Cinematographer');
  const composer = pickBest('Composer');
  const castList = [director, lead, dp, composer].filter(Boolean) as GameState['people'];
  const castCost = castList.reduce(
    (sum, p) => sum + (p.exclusiveContract ? Math.round(p.salary * 0.45) : p.salary),
    0,
  );

  const rival = opts?.collaboratorId
    ? state.rivals.find((r) => r.id === opts.collaboratorId && !r.ownedByPlayer)
    : undefined;
  const collaboration = rival ? buildRivalCollaboration(rival, franchise.genre) : undefined;
  const partnerFundingPct = collaboration ? collaboration.costSharePct / 100 : 0;

  const remainingAfterCast = Math.max(0, state.studio.cash - castCost);
  if (remainingAfterCast < 50000) {
    return { state, error: `Insufficient cash for a Finale Movie. Need at least ${formatINR(castCost + 50000)}.` };
  }

  // Max out studio budget after cast fees (80% production / 20% marketing gross, expanded if co-produced!)
  const grossDeployable = Math.floor(remainingAfterCast / Math.max(0.5, 1 - partnerFundingPct));
  const productionBudget = Math.max(50000, Math.round(grossDeployable * 0.8));
  const marketingBudget = Math.max(15000, Math.round(grossDeployable * 0.2));
  const playerBudgetOutlay = Math.round((productionBudget + marketingBudget) * (1 - partnerFundingPct));
  const totalUpfront = Math.min(state.studio.cash, playerBudgetOutlay + castCost);

  const finaleTitle = opts?.title?.trim() || `${franchise.name.replace(/\s+Universe$/i, '')}: The Final Chapter`;
  const scriptId = uid('scr-fin');
  const finaleScript: ScriptCard = {
    id: scriptId,
    title: finaleTitle,
    genre: franchise.genre,
    logline: `The ultimate max-budget Grand Finale uniting every thread of ${franchise.name}.`,
    writerId: writer?.id ?? 'w-riya',
    language: 'Hindi / English',
    runtime: 158,
    targetAudience: 'General',
    storyQuality: 100,
    originality: 100,
    commercialAppeal: 100,
    emotionalDepth: 100,
    audienceSuitability: 100,
    productionDifficulty: 85,
    cost: 0,
    suggestedBudget: productionBudget,
    franchiseId: franchise.id,
    entryType: 'Finale',
    medium: 'Movie',
  };

  const movie: Movie = {
    id: uid('mov-fin'),
    title: finaleTitle,
    genre: franchise.genre,
    logline: finaleScript.logline,
    language: 'Hindi / English',
    runtime: 158,
    targetAudience: 'General',
    scriptId,
    writerId: writer?.id ?? 'w-riya',
    directorId: director?.id ?? 'd-neel',
    leadActorIds: lead ? [lead.id] : [],
    supportingActorIds: [],
    cinematographerId: dp?.id ?? 'cm-leena',
    composerId: composer?.id ?? 'c-nikhil',
    scriptQuality: 100,
    originality: 100,
    commercialAppeal: 100,
    emotionalDepth: 100,
    productionDifficulty: 85,
    productionBudget,
    marketingBudget,
    castCost,
    totalWeeks: opts?.instantRelease ? 1 : 6,
    weeksElapsed: opts?.instantRelease ? 1 : 0,
    stage: opts?.instantRelease ? 'Ready for Release' : 'Pre-Production',
    distribution: 'Theatrical + OTT',
    hype: 100,
    productionBoost: 8,
    posterArt: pickPosterArt(franchise.genre),
    franchiseId: franchise.id,
    entryType: 'Finale',
    collaboration,
    ownedByPlayer: true,
    studioName: state.studio.name,
    ottSold: false,
  };

  let next: GameState = {
    ...state,
    studio: {
      ...state.studio,
      cash: Math.max(0, state.studio.cash - totalUpfront),
    },
    scripts: [finaleScript, ...state.scripts],
    movies: [movie, ...state.movies],
    people: state.people.map((p) =>
      castList.some((c) => c.id === p.id) && !opts?.instantRelease
        ? { ...p, availability: 'Busy' as const }
        : p,
    ),
  };

  next = addNews(
    next,
    'Box Office',
    `GRAND FINALE announced for ${franchise.name}!`,
    `"${finaleTitle}" greenlit with max script stats (100/100) and ${formatINR(productionBudget + marketingBudget)} scale${collaboration ? ` in co-production with ${collaboration.partnerName}` : ''}.`,
  );

  if (opts?.instantRelease) {
    next = releaseMovie(next, movie.id);
    return { state: next, movieId: movie.id };
  }

  next = addNotification(
    next,
    'Grand Finale Movie Greenlit!',
    `"${finaleTitle}" entered production with max script (100) and max budget (${formatINR(productionBudget)}).`,
    'gold',
  );
  return { state: next, movieId: movie.id };
}

export function launchFranchiseFinaleSeason(
  state: GameState,
  franchiseId: string,
  opts?: { title?: string; collaboratorId?: string },
): { state: GameState; seriesId?: string; error?: string } {
  const franchise = state.franchises.find((f) => f.id === franchiseId);
  if (!franchise) return { state, error: 'Franchise not found.' };
  if (franchise.concluded) return { state, error: 'This franchise has already concluded its Grand Finale.' };

  const rival = opts?.collaboratorId
    ? state.rivals.find((r) => r.id === opts.collaboratorId && !r.ownedByPlayer)
    : undefined;
  const collaboration = rival ? buildRivalCollaboration(rival, franchise.genre) : undefined;
  const partnerFundingPct = collaboration ? collaboration.costSharePct / 100 : 0;

  const existingSeries = franchise.seriesIds.length
    ? state.series.find((s) => s.id === franchise.seriesIds[franchise.seriesIds.length - 1])
    : undefined;

  const episodesPerSeason = 6;
  const grossDeployable = Math.floor(state.studio.cash / Math.max(0.5, 1 - partnerFundingPct));
  if (state.studio.cash < 50000) {
    return { state, error: 'Need at least ₹50,000 studio cash to commission a Finale Season.' };
  }

  if (existingSeries) {
    const budgetPerEpisode = Math.max(50000, Math.round((grossDeployable * 0.75) / 2));
    const marketingBudget = Math.max(15000, Math.round(grossDeployable * 0.25));
    const playerSpend = Math.min(state.studio.cash, Math.round((budgetPerEpisode * 2 + marketingBudget) * (1 - partnerFundingPct)));
    const nextSeason = existingSeries.currentSeason + 1;
    const crewSet = new Set([
      existingSeries.showrunnerId,
      existingSeries.writerId ?? '',
      existingSeries.directorId,
      existingSeries.cinematographerId ?? '',
      existingSeries.composerId ?? '',
      ...existingSeries.castIds,
    ].filter(Boolean));

    const updatedSeries: Series = {
      ...existingSeries,
      currentSeason: nextSeason,
      status: 'Airing',
      stage: 'Released',
      weeksElapsed: 0,
      totalWeeks: 0,
      pendingDecision: undefined,
      ottOffers: undefined,
      selectedOttDeal: undefined,
      ottSold: false,
      episodesPerSeason,
      budgetPerEpisode,
      marketingBudget,
      totalCost: existingSeries.totalCost + playerSpend,
      scriptQuality: 100,
      originality: 100,
      commercialAppeal: 100,
      emotionalDepth: 100,
      hype: 100,
      productionBoost: 8,
      entryType: 'Finale',
      collaboration,
    };

    let next: GameState = {
      ...state,
      studio: { ...state.studio, cash: Math.max(0, state.studio.cash - playerSpend) },
      people: state.people.map((p) => (crewSet.has(p.id) ? { ...p, availability: 'Busy' as const } : p)),
      series: state.series.map((s) => (s.id === existingSeries.id ? updatedSeries : s)),
    };
    next = addNews(
      next,
      'Streaming',
      `FINAL SEASON ordered for "${existingSeries.title}"!`,
      `Season ${nextSeason} enters broadcast immediately with max script stats (100/100) and ${formatINR(budgetPerEpisode * 2 + marketingBudget)} launch budget.`,
    );
    next = addNotification(
      next,
      'Finale Season Launched!',
      `"${existingSeries.title}" S${nextSeason} (Grand Finale) is now airing on ${existingSeries.platformName}.`,
      'gold',
    );
    return { state: next, seriesId: existingSeries.id };
  }

  // Otherwise launch a brand-new Finale Event Series for the franchise
  const topPlatform = [...state.platforms].sort((a, b) => b.subscribers - a.subscribers)[0];
  const maxFeePerSlot = Math.max(35000, Math.round(state.studio.cash * 0.12));
  const pickBest = (role: GameState['people'][number]['role']) => {
    const pool = state.people.filter((p) => p.role === role && p.availability !== 'Retired');
    const available = pool.filter((p) => p.availability === 'Available');
    const source = available.length ? available : pool;
    const feeOf = (p: (typeof source)[number]) => (p.exclusiveContract ? Math.round(p.salary * 0.45) : p.salary);
    const affordable = source.filter((p) => feeOf(p) <= maxFeePerSlot);
    if (affordable.length > 0) {
      return [...affordable].sort((a, b) => (b.ability + b.popularity) - (a.ability + a.popularity))[0];
    }
    return [...source].sort((a, b) => feeOf(a) - feeOf(b))[0];
  };
  const showrunner = pickBest('Writer');
  const director = pickBest('Director');
  const lead = pickBest('Actor');
  const dp = pickBest('Cinematographer');
  const composer = pickBest('Composer');
  const crew = [showrunner, director, lead, dp, composer].filter(Boolean) as GameState['people'];
  const castCost = crew.reduce(
    (sum, p) => sum + (p.exclusiveContract ? Math.round(p.salary * 0.45) : p.salary),
    0,
  );
  const availAfterCast = Math.max(40000, state.studio.cash - castCost);
  const grossAfterCast = Math.floor(availAfterCast / Math.max(0.5, 1 - partnerFundingPct));
  const budgetPerEpisode = Math.max(40000, Math.round((grossAfterCast * 0.78) / 2));
  const marketingBudget = Math.max(10000, Math.round(grossAfterCast * 0.22));
  const finaleTitle = opts?.title?.trim() || `${franchise.name.replace(/\s+Universe$/i, '')}: The Final Season`;
  const totalUpfront = Math.min(state.studio.cash, Math.round((budgetPerEpisode * 2 + marketingBudget) * (1 - partnerFundingPct)) + castCost);

  const series: Series = {
    id: uid('ser-fin'),
    title: finaleTitle,
    format: 'Drama Series',
    genre: franchise.genre,
    logline: `The event Grand Finale season concluding the epic saga of ${franchise.name}.`,
    showrunnerId: showrunner?.id ?? 'w-riya',
    directorId: director?.id ?? 'd-neel',
    castIds: lead ? [lead.id] : [],
    platformId: topPlatform.id,
    platformName: topPlatform.name,
    releaseStrategy: 'Binge Drop',
    episodeRuntime: 58,
    episodesPerSeason,
    budgetPerEpisode,
    currentSeason: 1,
    status: 'Airing',
    episodes: [],
    totalRevenue: 0,
    totalCost: totalUpfront,
    hype: 100,
    avgRating: 0,
    createdWeek: state.totalWeeksPlayed,
    franchiseId: franchise.id,
    hasCliffhangerFinale: false,
    spinOffCount: 0,
    writerId: showrunner?.id ?? 'w-riya',
    language: 'Hindi / English',
    targetAudience: 'Prestige',
    leadActorIds: lead ? [lead.id] : [],
    supportingActorIds: [],
    cinematographerId: dp?.id,
    composerId: composer?.id,
    scriptQuality: 100,
    originality: 100,
    commercialAppeal: 100,
    emotionalDepth: 100,
    productionDifficulty: 80,
    marketingBudget,
    castCost,
    totalWeeks: 0,
    weeksElapsed: 0,
    stage: 'Released',
    productionBoost: 8,
    posterArt: pickPosterArt(franchise.genre),
    entryType: 'Finale',
    collaboration,
    ownedByPlayer: true,
    studioName: state.studio.name,
    ottSold: false,
  };

  let next: GameState = {
    ...state,
    studio: { ...state.studio, cash: Math.max(0, state.studio.cash - totalUpfront) },
    people: state.people.map((p) =>
      crew.some((c) => c.id === p.id) ? { ...p, availability: 'Busy' as const } : p,
    ),
    series: [series, ...state.series],
  };

  next = addNews(
    next,
    'Streaming',
    `GRAND FINALE EVENT SERIES: "${finaleTitle}" premieres on ${topPlatform.name}!`,
    `Max script stats (100/100) and ${formatINR(budgetPerEpisode * 2 + marketingBudget)} launch budget.`,
  );
  next = addNotification(
    next,
    'Finale Season Commissioned!',
    `"${finaleTitle}" is now airing on ${topPlatform.name} with max script stats.`,
    'gold',
  );
  return { state: next, seriesId: series.id };
}

export function refreshInfluencerPool(state: GameState): GameState {
  const pool = generateInfluencerPool(6);
  return addNotification(
    {
      ...state,
      influencerPool: pool,
    },
    'Influencer Radar Updated',
    `Scouted ${pool.length} fresh social creators ready to cross over into acting.`,
    'gold',
  );
}

export function scoutInfluencerAsActor(
  state: GameState,
  influencerId: string,
): { state: GameState; error?: string } {
  const pool = state.influencerPool ?? [];
  const inf = pool.find((p) => p.id === influencerId);
  if (!inf) return { state, error: 'Influencer not found.' };
  const fee = inf.scoutFee ?? 50000;
  if (state.studio.cash < fee) {
    return { state, error: `Insufficient studio cash. Scouting fee is ${formatINR(fee)}.` };
  }

  const signedActor = {
    ...inf,
    role: 'Actor' as const,
    availability: 'Available' as const,
    relationship: clamp(inf.relationship + 12, -100, 100),
    isInfluencer: true,
  };

  let next: GameState = {
    ...state,
    studio: {
      ...state.studio,
      cash: state.studio.cash - fee,
    },
    people: [signedActor, ...state.people],
    influencerPool: pool.filter((p) => p.id !== influencerId),
    player: {
      ...state.player,
      networking: clamp(state.player.networking + 1, 1, 100),
    },
  };
  next = addNews(
    next,
    'Celebrity',
    `${state.studio.name} signs ${signedActor.influencerPlatform} star ${signedActor.name} as an actor!`,
    `Bringing ${(signedActor.followers / 1_000_000).toFixed(2)}M followers from ${signedActor.niche ?? 'digital entertainment'} to the big screen.`,
  );
  next = addNotification(
    next,
    'Influencer Signed as Actor!',
    `${signedActor.name} joined your talent roster and can now be cast in Movies, Series & Collabs.`,
    'green',
  );
  return { state: next };
}

export function trainInfluencerActing(
  state: GameState,
  personId: string,
): { state: GameState; error?: string } {
  const person = state.people.find((p) => p.id === personId);
  if (!person) return { state, error: 'Talent not found.' };
  const cost = 25000;
  if (state.studio.cash < cost) {
    return { state, error: `Acting workshop costs ${formatINR(cost)} from studio cash.` };
  }
  if (person.ability >= 96) {
    return { state, error: `${person.name} has already mastered acting craft.` };
  }
  return {
    state: addNotification(
      {
        ...state,
        studio: {
          ...state.studio,
          cash: state.studio.cash - cost,
        },
        people: state.people.map((p) =>
          p.id === personId
            ? {
                ...p,
                ability: clamp(p.ability + 8, 1, 100),
                actingTrained: true,
              }
            : p,
        ),
      },
      'Acting Workshop Complete',
      `${person.name} gained +8 Acting Skill (now ${clamp(person.ability + 8, 1, 100)}).`,
      'green',
    ),
  };
}

export function startPressConference(
  state: GameState,
  topic: PressConference['topic'],
  subjectTitle: string,
  movieId?: string,
  seriesId?: string,
): GameState {
  const j1 = randomJournalist();
  const j2 = randomJournalist();
  const j3 = randomJournalist();
  const qs: PressQuestion[] = [
    {
      id: uid('pq'),
      journalistName: j1.name,
      outlet: j1.outlet,
      personality: 'Sharp',
      question: `Regarding "${subjectTitle}", critics wonder whether ${state.studio.name} is playing it safe or taking a real creative swing. How do you answer?`,
    },
    {
      id: uid('pq'),
      journalistName: j2.name,
      outlet: j2.outlet,
      personality: 'Sensationalist',
      question: `Industry whispers suggest budgets and egos collided behind the scenes on "${subjectTitle}". Is there friction with your team or rival studios?`,
    },
    {
      id: uid('pq'),
      journalistName: j3.name,
      outlet: j3.outlet,
      personality: 'Analytical',
      question: `With streaming giants like StreamMax reshaping viewer habits, what is your long-term vision for "${subjectTitle}" and ${state.studio.name}?`,
      followUp: true,
    },
  ];

  return {
    ...state,
    activePressConference: {
      id: uid('pc'),
      topic,
      subjectTitle,
      movieId,
      seriesId,
      questions: qs,
      currentIndex: 0,
      reputationDelta: 0,
      sentimentDelta: 0,
      hypeDelta: 0,
      completed: false,
    },
  };
}

export function answerPressQuestion(state: GameState, tone: ResponseTone): GameState {
  const pc = state.activePressConference;
  if (!pc || pc.completed) return state;

  const q = pc.questions[pc.currentIndex];
  const scoreMap: Record<ResponseTone, { rep: number; sent: number; hype: number; note: string }> = {
    Confident: { rep: 2, sent: 1, hype: 6, note: 'Commanding headline quotes buzzed across entertainment desks.' },
    Humble: { rep: 4, sent: 5, hype: 3, note: 'Journalists praised your grounded composure and credited the crew.' },
    Diplomatic: { rep: 3, sent: 3, hype: 2, note: 'Measured answer calmed rumours without alienating rivals.' },
    Aggressive: { rep: -3, sent: -4, hype: 9, note: 'Fiery soundbite went viral — bold buzz, divided opinion.' },
    Funny: { rep: 2, sent: 6, hype: 7, note: 'The auditorium laughed and clips immediately trended on ReelRush.' },
    Evasive: { rep: -2, sent: -2, hype: 1, note: 'Sharp reporters noticed the dodge and kept notes open.' },
    Honest: { rep: 5, sent: 4, hype: 4, note: 'Rare candour earned strong respect from critics and audiences.' },
  };

  const effect = scoreMap[tone];
  const personalityMod =
    q.personality === 'Sharp' && tone === 'Honest' ? 2 :
    q.personality === 'Sensationalist' && tone === 'Aggressive' ? 3 : 0;

  const repDelta = effect.rep + personalityMod;
  const sentDelta = effect.sent;
  const hypeDelta = effect.hype;

  const updatedQs = pc.questions.map((item, idx) =>
    idx === pc.currentIndex
      ? { ...item, answered: true, selectedTone: tone, reaction: effect.note }
      : item,
  );
  const nextIndex = pc.currentIndex + 1;
  const completed = nextIndex >= pc.questions.length;

  let next: GameState = {
    ...state,
    activePressConference: {
      ...pc,
      questions: updatedQs,
      currentIndex: completed ? pc.currentIndex : nextIndex,
      reputationDelta: pc.reputationDelta + repDelta,
      sentimentDelta: pc.sentimentDelta + sentDelta,
      hypeDelta: pc.hypeDelta + hypeDelta,
      completed,
      headlineResult: completed
        ? `Press tour wrapped: Rep ${pc.reputationDelta + repDelta >= 0 ? '+' : ''}${pc.reputationDelta + repDelta} · Sentiment ${pc.sentimentDelta + sentDelta >= 0 ? '+' : ''}${pc.sentimentDelta + sentDelta} · Hype +${pc.hypeDelta + hypeDelta}`
        : undefined,
    },
    player: {
      ...state.player,
      reputation: clamp(state.player.reputation + repDelta, 1, 100),
      publicSentiment: clamp(state.player.publicSentiment + sentDelta, 5, 100),
      fame: clamp(state.player.fame + (completed ? 2 : 0), 1, 100),
    },
    studio: {
      ...state.studio,
      reputation: clamp(state.studio.reputation + Math.round(repDelta * 0.7), 1, 100),
    },
    movies: pc.movieId
      ? state.movies.map((m) => (m.id === pc.movieId ? { ...m, hype: clamp(m.hype + hypeDelta, 0, 100) } : m))
      : state.movies,
    series: pc.seriesId
      ? state.series.map((s) => (s.id === pc.seriesId ? { ...s, hype: clamp(s.hype + hypeDelta, 0, 100) } : s))
      : state.series,
  };

  if (completed) {
    next = addNews(
      next,
      'Controversy',
      `${state.player.name} addresses press on "${pc.subjectTitle}"`,
      effect.note,
      `Reputation ${next.activePressConference!.reputationDelta >= 0 ? '+' : ''}${next.activePressConference!.reputationDelta}`,
    );
  }
  return next;
}

export function buyLifestyleAsset(state: GameState, assetId: string): { state: GameState; error?: string } {
  const a = state.assets.find((x) => x.id === assetId);
  if (!a || a.owned) return { state, error: 'Already owned.' };
  if (state.player.personalCash < a.cost) {
    return { state, error: `Insufficient personal funds. Need ${formatINR(a.cost)}.` };
  }
  return {
    state: addNotification(
      {
        ...state,
        player: {
          ...state.player,
          personalCash: state.player.personalCash - a.cost,
          fame: clamp(state.player.fame + a.fameBonus, 1, 100),
          networking: clamp(state.player.networking + a.networkingBonus, 1, 100),
        },
        assets: state.assets.map((x) => (x.id === assetId ? { ...x, owned: true } : x)),
      },
      'Asset Purchased',
      `You acquired ${a.name}! Fame +${a.fameBonus}, Networking +${a.networkingBonus}.`,
      'gold',
    ),
  };
}

export function trainPlayerSkill(
  state: GameState,
  skill: 'creativity' | 'leadership' | 'negotiation' | 'networking' | 'businessIntelligence',
): { state: GameState; error?: string } {
  const cost = 20000;
  if (state.player.personalCash < cost) {
    return { state, error: `Training workshop costs ${formatINR(cost)} personal cash.` };
  }
  return {
    state: addNotification(
      {
        ...state,
        player: {
          ...state.player,
          personalCash: state.player.personalCash - cost,
          [skill]: clamp(state.player[skill] + 4, 1, 100),
        },
      },
      'Skill Improved',
      `Completed masterclass. ${skill.replace(/([A-Z])/g, ' $1')} +4.`,
      'green',
    ),
  };
}

export function nurtureRelationship(state: GameState, relId: string, action: 'spend' | 'marry' | 'child'): GameState {
  const rel = state.relationships.find((r) => r.id === relId);
  if (!rel) return state;

  if (action === 'marry' && rel.kind === 'Romantic' && rel.closeness >= 75 && !state.player.married) {
    return addNotification(
      {
        ...state,
        player: {
          ...state.player,
          married: true,
          spouseName: rel.name,
          fame: clamp(state.player.fame + 4, 1, 100),
          publicSentiment: clamp(state.player.publicSentiment + 6, 0, 100),
        },
        relationships: state.relationships.map((r) =>
          r.id === relId ? { ...r, status: 'Spouse', isSpouse: true, closeness: 100 } : r,
        ),
        history: [
          {
            id: uid('hist'),
            year: state.year,
            week: state.week,
            type: 'Milestone',
            title: `Married ${rel.name}`,
            summary: 'A celebrated wedding brought together industry friends and family.',
          },
          ...state.history,
        ],
      },
      'Congratulations!',
      `You married ${rel.name}!`,
      'gold',
    );
  }

  if (action === 'child' && state.player.married) {
    const childName = state.player.children.length === 0 ? 'Aanya' : 'Rayaan';
    return addNotification(
      {
        ...state,
        player: {
          ...state.player,
          children: [...state.player.children, { name: childName, age: 0, interest: 'Storytelling' }],
        },
      },
      'New Generation',
      `Welcomed ${childName} into the family legacy.`,
      'gold',
    );
  }

  return addNotification(
    {
      ...state,
      relationships: state.relationships.map((r) =>
        r.id === relId ? { ...r, closeness: clamp(r.closeness + 10, 0, 100) } : r,
      ),
    },
    'Quality Time',
    `Spent meaningful time with ${rel.name} (+10 closeness).`,
    'green',
  );
}

export function launchAwardCampaign(state: GameState): { state: GameState; error?: string } {
  const cost = 75000;
  if (state.studio.cash < cost) return { state, error: `Awards campaign costs ${formatINR(cost)}.` };
  return {
    state: addNotification(
      {
        ...state,
        studio: { ...state.studio, cash: state.studio.cash - cost },
        awardCampaignBoost: state.awardCampaignBoost + 14,
      },
      'Awards Campaign Active',
      'Critics screenings booked across festival circuits (+14 nomination boost this year).',
      'gold',
    ),
  };
}

function runAnnualAwards(state: GameState): GameState {
  const yearMovies = state.movies.filter((m) => m.stage === 'Released' && m.releaseYear === state.year);
  const categories = [
    'Best Film',
    'Best Director',
    'Best Actor',
    'Best Actress',
    'Best Supporting Actor',
    'Best Screenplay',
    'Best Series',
    'Best Original Music',
  ];

  const nominations: AwardNomination[] = categories.map((cat) => {
    const best = yearMovies.sort((a, b) => (b.report?.criticsRating ?? 0) - (a.report?.criticsRating ?? 0))[0];
    const hasPlayerShot =
      cat === 'Best Series'
        ? state.series.some((s) => s.avgRating >= 7.2)
        : best && (best.report?.criticsRating ?? 0) + state.awardCampaignBoost >= 70;
    const winProb = hasPlayerShot ? clamp(((best?.report?.criticsRating ?? 65) + state.awardCampaignBoost - 55) / 55, 0.2, 0.85) : 0;
    const won = hasPlayerShot ? Math.random() < winProb : false;

    if (hasPlayerShot && cat === 'Best Series') {
      const s = [...state.series].sort((a, b) => b.avgRating - a.avgRating)[0];
      return { category: cat, nomineeName: state.studio.name, projectTitle: s.title, isPlayer: true, won };
    }
    if (hasPlayerShot && best) {
      return {
        category: cat,
        nomineeName: cat.includes('Actor') ? (state.people.find((p) => p.id === best.leadActorIds[0])?.name ?? state.player.name) : state.player.name,
        projectTitle: best.title,
        isPlayer: true,
        won,
      };
    }
    const rival = state.rivals[Math.floor(Math.random() * state.rivals.length)];
    return {
      category: cat,
      nomineeName: rival.name,
      projectTitle: randomMovieTitle(rival.specialty),
      isPlayer: false,
      won: true,
    };
  });

  const playerWins = nominations.filter((n) => n.isPlayer && n.won).length;
  const ceremony: AwardCeremony = {
    year: state.year,
    ceremonyName: 'Golden Reel Academy Awards',
    nominations,
    playerWins,
    completed: true,
  };

  let next: GameState = {
    ...state,
    awardsHistory: [ceremony, ...state.awardsHistory],
    awardCampaignBoost: 0,
    player: {
      ...state.player,
      awardsWon: state.player.awardsWon + playerWins,
      reputation: clamp(state.player.reputation + playerWins * 5, 1, 100),
      fame: clamp(state.player.fame + playerWins * 4, 1, 100),
    },
    studio: {
      ...state.studio,
      reputation: clamp(state.studio.reputation + playerWins * 4, 1, 100),
    },
    history:
      playerWins > 0
        ? [
            {
              id: uid('hist'),
              year: state.year,
              week: 52,
              type: 'Award',
              title: `${playerWins} Golden Reel Win${playerWins > 1 ? 's' : ''} (${state.year})`,
              summary: nominations.filter((n) => n.isPlayer && n.won).map((n) => n.category).join(', '),
            },
            ...state.history,
          ]
        : state.history,
  };

  next = addNews(
    next,
    'Awards',
    `Golden Reel Awards ${state.year}: ${playerWins > 0 ? `${state.studio.name} sweeps ${playerWins} trophies!` : 'Rival banners dominate ceremony'}`,
    playerWins > 0
      ? 'Prestige boost increases talent demand and streaming rights leverage.'
      : 'Critics note tough competition across all eight categories this year.',
  );
  return next;
}

export function retireToNextGeneration(state: GameState): GameState {
  const heirName = state.player.children[0]?.name ?? `${state.player.name.split(' ')[0]} Jr.`;
  const legacyTax = Math.round(state.player.personalCash * 0.12);
  return addNotification(
    {
      ...state,
      player: {
        ...state.player,
        name: heirName,
        age: 25,
        personalCash: state.player.personalCash - legacyTax,
        fame: clamp(Math.round(state.player.fame * 0.45) + 5, 5, 100),
        reputation: clamp(Math.round(state.player.reputation * 0.55) + 10, 10, 100),
        married: false,
        spouseName: undefined,
        children: [],
        generation: state.player.generation + 1,
        legacyBonus: state.player.legacyBonus + 5,
      },
      history: [
        {
          id: uid('hist'),
          year: state.year,
          week: state.week,
          type: 'Legacy',
          title: `Generation ${state.player.generation + 1}: ${heirName} Takes the Helm`,
          summary: `Inherited ${state.studio.name} and family fortune after ${formatINR(legacyTax)} estate settlement.`,
        },
        ...state.history,
      ],
    },
    'Legacy Continues',
    `${heirName} steps in as Generation ${state.player.generation + 1} leader of ${state.studio.name}.`,
    'gold',
  );
}

export function runOttMarketShakeup(
  state: GameState,
  rng: () => number = Math.random,
): { state: GameState; added: string[]; exited: string[] } {
  const activePlatforms = state.platforms.filter((p) => p.status !== 'Collapsed' && p.status !== 'Merged');
  const exitTarget = rng() < 0.5 ? 1 : 2;
  const addTarget = rng() < 0.5 ? 1 : 2;

  // Never exit player-owned or player-staked platforms, and preserve at least 6 active platforms
  const exitCandidates = activePlatforms
    .filter((p) => !p.ownedByPlayer && p.playerStakePct === 0)
    .sort((a, b) => {
      const aStrug = a.status === 'Struggling' ? -1000 : 0;
      const bStrug = b.status === 'Struggling' ? -1000 : 0;
      return (aStrug + a.subscribers * 10 + a.brandReputation * 0.2) - (bStrug + b.subscribers * 10 + b.brandReputation * 0.2);
    });

  const maxExitsAllowed = Math.max(0, activePlatforms.length - 6);
  const toExitIds = new Set(
    exitCandidates.slice(0, Math.min(exitTarget, maxExitsAllowed)).map((p) => p.id),
  );
  const exitedNames = state.platforms.filter((p) => toExitIds.has(p.id)).map((p) => p.name);

  let nextPlatforms = state.platforms.map((p) =>
    toExitIds.has(p.id)
      ? {
          ...p,
          status: 'Collapsed' as const,
          subscribers: 0,
          marketShare: 0,
          growthRate: -25,
          exitedYear: state.year,
        }
      : p,
  );

  const existingNames = new Set(nextPlatforms.map((p) => p.name));
  const addedPlatforms: GameState['platforms'] = [];
  for (let i = 0; i < addTarget; i++) {
    const fresh = generateRandomOttPlatform(state.year * 100 + i + state.totalWeeksPlayed, existingNames, state.year, rng);
    existingNames.add(fresh.name);
    addedPlatforms.push(fresh);
  }
  const addedNames = addedPlatforms.map((p) => p.name);

  nextPlatforms = recalculateMarketShares([...nextPlatforms, ...addedPlatforms]);

  // If any active series was hosted on a collapsed app, migrate it cleanly to the largest active app
  const fallbackHost = nextPlatforms
    .filter((p) => p.status !== 'Collapsed' && p.status !== 'Merged')
    .sort((a, b) => b.subscribers - a.subscribers)[0];
  const updatedSeries = fallbackHost
    ? state.series.map((s) =>
        toExitIds.has(s.platformId) && s.status === 'Airing'
          ? { ...s, platformId: fallbackHost.id, platformName: fallbackHost.name }
          : s,
      )
    : state.series;

  let next: GameState = {
    ...state,
    platforms: nextPlatforms,
    series: updatedSeries,
  };

  if (addedNames.length > 0 || exitedNames.length > 0) {
    const headline =
      addedNames.length && exitedNames.length
        ? `Streaming Shakeup: ${addedNames.join(' & ')} launch as ${exitedNames.join(' & ')} shut down`
        : addedNames.length
        ? `New OTT Entrants: ${addedNames.join(' & ')} enter the streaming race`
        : `Streaming Exit: ${exitedNames.join(' & ')} cease operations`;
    next = addNews(
      next,
      'Streaming',
      headline,
      `Market consolidation reshapes subscriber shares across ${nextPlatforms.filter((p) => p.status !== 'Collapsed').length} active platforms.`,
    );
    next = addNotification(next, 'OTT Market Shakeup', headline, 'gold');
  }

  return { state: next, added: addedNames, exited: exitedNames };
}

export function runTalentMarketShakeup(
  state: GameState,
  rng: () => number = Math.random,
): { state: GameState; added: string[]; exited: string[] } {
  const exitTarget = rng() < 0.5 ? 1 : 2;
  const addTarget = rng() < 0.5 ? 1 : 2;

  // Retire 1-2 older/fading uncontracted actors who aren't currently busy
  const activeActors = state.people.filter((p) => p.role === 'Actor' && p.availability !== 'Retired');
  const retireCandidates = activeActors
    .filter((p) => p.availability === 'Available' && !p.exclusiveContract)
    .sort((a, b) => {
      const aScore = a.age * 1.4 + (a.trendDirection === 'declining' ? 22 : 0) - a.popularity * 0.35;
      const bScore = b.age * 1.4 + (b.trendDirection === 'declining' ? 22 : 0) - b.popularity * 0.35;
      return bScore - aScore;
    });

  const maxRetireAllowed = Math.max(0, activeActors.length - 8);
  const toRetireIds = new Set(
    retireCandidates.slice(0, Math.min(exitTarget, maxRetireAllowed)).map((p) => p.id),
  );
  const exitedNames = state.people.filter((p) => toRetireIds.has(p.id)).map((p) => p.name);

  let nextPeople = state.people.map((p) =>
    toRetireIds.has(p.id) ? { ...p, availability: 'Retired' as const } : p,
  );

  const newActors: GameState['people'] = [];
  for (let i = 0; i < addTarget; i++) {
    const actor = generateActorWithVariance(state.year * 100 + i + state.totalWeeksPlayed, undefined, state.year, rng);
    newActors.push(actor);
  }
  const addedNames = newActors.map((a) => `${a.name} (${a.talentTier === 'Prodigy' ? 'Prodigy' : a.talentTier === 'Weak' ? 'Raw' : 'Steady'} · ${a.ability})`);
  nextPeople = [...nextPeople, ...newActors];

  let next: GameState = {
    ...state,
    people: nextPeople,
  };

  const debutSummary = addedNames.join(', ');
  const headline =
    exitedNames.length > 0
      ? `Talent Wave: ${newActors.map((a) => a.name).join(' & ')} debut as ${exitedNames.join(' & ')} retire`
      : `New Talent Wave: ${newActors.map((a) => a.name).join(' & ')} enter casting pool`;
  next = addNews(
    next,
    'Celebrity',
    headline,
    `Fresh faces arrive with wildly mixed craft — ${debutSummary}.`,
  );
  next = addNotification(next, 'Casting Roster Shakeup', headline, 'gold');

  return { state: next, added: addedNames, exited: exitedNames };
}

export function applyAiScripts(
  state: GameState,
  pitches: AiScriptPitch[],
  medium: 'Movie' | 'Series',
): GameState {
  const writers = state.people.filter((p) => p.role === 'Writer' && p.availability !== 'Retired');
  const cards: ScriptCard[] = pitches.map((p, idx) => {
    const writer = writers[idx % Math.max(1, writers.length)];
    const avgQuality = (p.storyQuality + p.commercialAppeal) / 2;
    const isBlockbuster = state.studio.cash >= 2.5 * CRORE;
    const isMid = state.studio.cash >= 40 * LAKH;
    const suggestedBudget =
      medium === 'Series'
        ? isBlockbuster
          ? Math.round((avgQuality >= 80 ? 14 : 7) * LAKH)
          : isMid
            ? Math.round((avgQuality >= 80 ? 5.5 : 2.6) * LAKH)
            : Math.round((0.85 + Math.max(0, avgQuality - 65) * 0.02) * LAKH)
        : isBlockbuster
          ? Math.round((avgQuality >= 82 ? 1.8 : 0.9) * CRORE)
          : isMid
            ? Math.round((avgQuality >= 80 ? 52 : 28) * LAKH)
            : Math.round((1.05 + Math.max(0, avgQuality - 65) * 0.03) * LAKH);
    const cost = isBlockbuster || isMid
      ? Math.max(28000, Math.round(suggestedBudget * (medium === 'Series' ? 0.2 : 0.16)))
      : Math.max(18000, Math.min(48000, Math.round(suggestedBudget * 0.24)));
    return {
      id: uid('scr-ai'),
      title: p.title,
      genre: p.genre,
      logline: p.logline,
      writerId: writer?.id ?? 'w-riya',
      language: p.language,
      runtime: p.runtime,
      targetAudience: p.targetAudience,
      storyQuality: p.storyQuality,
      originality: p.originality,
      commercialAppeal: p.commercialAppeal,
      emotionalDepth: p.emotionalDepth,
      audienceSuitability: p.audienceSuitability,
      productionDifficulty: p.productionDifficulty,
      cost,
      suggestedBudget,
      entryType: 'Original',
      medium,
      aiGenerated: true,
    };
  });

  return addNotification(
    {
      ...state,
      scripts: [...cards, ...state.scripts],
    },
    'AI Writers’ Room Pitches Ready',
    `Added ${cards.length} original AI-written ${medium.toLowerCase()} scripts to the writers’ room.`,
    'gold',
  );
}

export function startAiPressConference(
  state: GameState,
  topic: PressConference['topic'],
  subjectTitle: string,
  questions: AiPressQuestionInput[],
  movieId?: string,
  seriesId?: string,
): GameState {
  const qs: PressQuestion[] = questions.map((q, idx) => ({
    id: uid('pq-ai'),
    journalistName: q.journalistName,
    outlet: q.outlet,
    personality: q.personality,
    question: q.question,
    followUp: idx === questions.length - 1,
  }));

  return {
    ...state,
    activePressConference: {
      id: uid('pc-ai'),
      topic,
      subjectTitle,
      movieId,
      seriesId,
      questions: qs,
      currentIndex: 0,
      reputationDelta: 0,
      sentimentDelta: 0,
      hypeDelta: 0,
      completed: false,
      aiMode: true,
    },
  };
}

export function applyAiPressAnswer(
  state: GameState,
  tone: ResponseTone,
  reaction: string,
  headline: string,
  repDelta: number,
  sentDelta: number,
  hypeDelta: number,
): GameState {
  const pc = state.activePressConference;
  if (!pc || pc.completed) return state;

  const updatedQs = pc.questions.map((item, idx) =>
    idx === pc.currentIndex
      ? { ...item, answered: true, selectedTone: tone, reaction, headline }
      : item,
  );
  const nextIndex = pc.currentIndex + 1;
  const completed = nextIndex >= pc.questions.length;
  const totalRep = pc.reputationDelta + repDelta;
  const totalSent = pc.sentimentDelta + sentDelta;
  const totalHype = pc.hypeDelta + hypeDelta;

  let next: GameState = {
    ...state,
    activePressConference: {
      ...pc,
      questions: updatedQs,
      currentIndex: completed ? pc.currentIndex : nextIndex,
      reputationDelta: totalRep,
      sentimentDelta: totalSent,
      hypeDelta: totalHype,
      completed,
      headlineResult: completed ? headline : undefined,
    },
    player: {
      ...state.player,
      reputation: clamp(state.player.reputation + repDelta, 1, 100),
      publicSentiment: clamp(state.player.publicSentiment + sentDelta, 5, 100),
      fame: clamp(state.player.fame + (completed ? 2 : 0), 1, 100),
    },
    studio: {
      ...state.studio,
      reputation: clamp(state.studio.reputation + Math.round(repDelta * 0.7), 1, 100),
    },
    movies: pc.movieId
      ? state.movies.map((m) => (m.id === pc.movieId ? { ...m, hype: clamp(m.hype + hypeDelta, 0, 100) } : m))
      : state.movies,
    series: pc.seriesId
      ? state.series.map((s) => (s.id === pc.seriesId ? { ...s, hype: clamp(s.hype + hypeDelta, 0, 100) } : s))
      : state.series,
  };

  if (completed) {
    next = addNews(
      next,
      'Controversy',
      headline,
      reaction,
      `Reputation ${totalRep >= 0 ? '+' : ''}${totalRep} · Hype +${totalHype}`,
    );
  }
  return next;
}

export function applyAiReview(
  state: GameState,
  kind: 'movie' | 'series',
  id: string,
  aiReview: AiReviewResult,
): GameState {
  if (kind === 'movie') {
    return {
      ...state,
      movies: state.movies.map((m) =>
        m.id === id && m.report ? { ...m, report: { ...m.report, aiReview } } : m,
      ),
    };
  }
  return {
    ...state,
    series: state.series.map((s) =>
      s.id === id && s.report ? { ...s, report: { ...s.report, aiReview } } : s,
    ),
  };
}

export function applyAiIndustryPulse(
  state: GameState,
  pulse: AiIndustryPulseResult,
): GameState {
  const newNews = pulse.news.map((n) => ({
    id: uid('news-ai'),
    week: state.week,
    year: state.year,
    category: n.category,
    headline: n.headline,
    summary: n.summary,
    aiGenerated: true,
  }));
  const newPosts = pulse.posts.map((p) => ({
    id: uid('soc-ai'),
    network: p.network,
    authorName: p.authorName,
    authorHandle: p.authorHandle,
    isPlayer: false,
    content: p.content,
    category: p.category,
    likes: p.viral ? Math.round(85000 + Math.random() * 240000) : Math.round(4500 + Math.random() * 28000),
    comments: p.viral ? Math.round(4200 + Math.random() * 14000) : Math.round(280 + Math.random() * 1800),
    shares: p.viral ? Math.round(9200 + Math.random() * 22000) : Math.round(420 + Math.random() * 2800),
    sentiment: p.sentiment,
    viral: p.viral,
    weekLabel: formatWeekLabel(state.week, state.year),
    aiGenerated: true,
  }));

  return addNotification(
    {
      ...state,
      news: [...newNews, ...state.news].slice(0, 30),
      socialPosts: [...newPosts, ...state.socialPosts].slice(0, 40),
    },
    'AI Industry Pulse Updated',
    `Added ${newNews.length} live news dispatches and ${newPosts.length} social chatter posts.`,
    'gold',
  );
}

export function advanceWeeks(state: GameState, count = 1): GameState {
  let next = state;
  for (let i = 0; i < count; i++) {
    next = stepSingleWeek(next);
  }
  return next;
}

function stepSingleWeek(state: GameState): GameState {
  let nextWeek = state.week + 1;
  let nextYear = state.year;
  let yearEnded = false;
  if (nextWeek > 52) {
    nextWeek = 1;
    nextYear += 1;
    yearEnded = true;
  }

  let next: GameState = {
    ...state,
    week: nextWeek,
    year: nextYear,
    totalWeeksPlayed: state.totalWeeksPlayed + 1,
  };

  // 1. Advance active movies
  next = {
    ...next,
    movies: next.movies.map((m) => {
      if (m.stage === 'Released' || m.stage === 'Ready for Release') return m;
      const elapsed = m.weeksElapsed + 1;
      const pct = elapsed / m.totalWeeks;
      let stage: Movie['stage'] = 'Pre-Production';
      if (elapsed >= m.totalWeeks) stage = 'Ready for Release';
      else if (pct >= 0.78) stage = 'Marketing';
      else if (pct >= 0.52) stage = 'Post-Production';
      else if (pct >= 0.22) stage = 'Shooting';

      let pendingDecision = m.pendingDecision;
      if (!pendingDecision && stage === 'Shooting' && elapsed === Math.ceil(m.totalWeeks * 0.45)) {
        pendingDecision = {
          id: uid('dec'),
          prompt: `On-set challenge during "${m.title}": the DP suggests a bold night sequence using extra rigging.`,
          options: [
            {
              id: 'opt-invest',
              label: 'Approve Extended Night Shoot',
              description: 'Elevates visual spectacle and critics notice.',
              cost: Math.max(15000, Math.round(m.productionBudget * 0.12)),
              qualityDelta: 8,
              buzzDelta: 7,
              riskNote: 'Higher budget outlay',
            },
            {
              id: 'opt-keep',
              label: 'Stick to Original Schedule',
              description: 'Zero extra spend with dependable coverage.',
              cost: 0,
              qualityDelta: 1,
              buzzDelta: 1,
              riskNote: 'Safe & balanced',
            },
            {
              id: 'opt-promo',
              label: 'Film Viral Behind-the-Scenes Teaser',
              description: 'Swap a quiet shoot hour for ReelRush buzz.',
              cost: 0,
              qualityDelta: -2,
              buzzDelta: 12,
              riskNote: 'Slight polish trade-off',
            },
          ],
        };
      }

      if (stage === 'Ready for Release') {
        pendingDecision = undefined;
      }
      return { ...m, weeksElapsed: elapsed, stage, pendingDecision };
    }),
  };

  // Notify ready movies
  for (const m of next.movies) {
    const prev = state.movies.find((x) => x.id === m.id);
    if (m.stage === 'Ready for Release' && prev && prev.stage !== 'Ready for Release') {
      next = addNotification(next, 'Ready for Release!', `"${m.title}" wrapped production and awaits theatrical premiere.`, 'gold');
    }
  }

  // 2. Advance active series (production prep -> decisions -> weekly episodes -> season report + OTT bids)
  let seriesIncome = 0;
  const completedSeriesIds: string[] = [];
  const episodePlatformBoosts = new Map<string, number>();
  next = {
    ...next,
    series: next.series.map((s) => {
      if (s.status !== 'Airing') return s;

      // Production prep stage (movie-parity) before episodes start airing
      const totalPrepWeeks = s.totalWeeks ?? 0;
      const elapsedPrep = s.weeksElapsed ?? 0;
      if (totalPrepWeeks > 0 && s.stage && s.stage !== 'Released' && elapsedPrep < totalPrepWeeks) {
        const nextElapsed = elapsedPrep + 1;
        const pct = nextElapsed / totalPrepWeeks;
        let nextStage: Series['stage'] = 'Pre-Production';
        if (nextElapsed >= totalPrepWeeks) nextStage = 'Released';
        else if (pct >= 0.72) nextStage = 'Marketing';
        else if (pct >= 0.45) nextStage = 'Post-Production';
        else nextStage = 'Shooting';

        let pendingDecision = s.pendingDecision;
        if (!pendingDecision && nextElapsed === Math.max(1, Math.ceil(totalPrepWeeks * 0.5)) && nextStage !== 'Released') {
          pendingDecision = {
            id: uid('dec'),
            prompt: `Writers’ room challenge on "${s.title}": the showrunner wants an expanded pilot set-piece and mystery hook.`,
            options: [
              {
                id: 'opt-s-invest',
                label: 'Fund Expanded Pilot Hook',
                description: 'Boosts critics buzz and early retention.',
                cost: Math.max(15000, Math.round(s.budgetPerEpisode * 0.25)),
                qualityDelta: 7,
                buzzDelta: 8,
                riskNote: 'Raises season cost',
              },
              {
                id: 'opt-s-keep',
                label: 'Keep Locked Script',
                description: 'Zero overrun with reliable episode pacing.',
                cost: 0,
                qualityDelta: 1,
                buzzDelta: 1,
                riskNote: 'Balanced & safe',
              },
              {
                id: 'opt-s-teaser',
                label: 'Drop Viral Character Teaser',
                description: 'Trade minor polish for strong ReelRush hype.',
                cost: 0,
                qualityDelta: -1,
                buzzDelta: 11,
                riskNote: 'Bigger premiere turnout',
              },
            ],
          };
        }
        if (nextStage === 'Released') {
          pendingDecision = undefined;
        }
        return { ...s, weeksElapsed: nextElapsed, stage: nextStage, pendingDecision };
      }

      const seasonEps = s.episodes.filter((e) => e.season === s.currentSeason);
      if (seasonEps.length >= s.episodesPerSeason) {
        completedSeriesIds.push(s.id);
        return { ...s, status: 'On Break' as const, hasCliffhangerFinale: true };
      }
      const ep = generateEpisode(s, next, seasonEps.length + 1);
      const rev = Math.round(
        ep.viewership *
          85000 *
          (s.platformName === 'StreamMax' || s.platformName === 'CinePlay' ? 1.35 : 1.0),
      );
      seriesIncome += rev;
      if (ep.viewership >= 1.5 || ep.rating >= 8.2) {
        const subBump = Number(Math.min(0.85, ep.viewership * 0.14 + (ep.rating >= 8.5 ? 0.18 : 0)).toFixed(2));
        episodePlatformBoosts.set(s.platformId, (episodePlatformBoosts.get(s.platformId) ?? 0) + subBump);
      }
      const allEps = [...s.episodes, ep];
      const avgRating = Number((allEps.reduce((sum, e) => sum + e.rating, 0) / allEps.length).toFixed(1));
      const finishedSeason = seasonEps.length + 1 >= s.episodesPerSeason;
      if (finishedSeason) {
        completedSeriesIds.push(s.id);
      }
      return {
        ...s,
        episodes: allEps,
        totalRevenue: s.totalRevenue + rev,
        avgRating,
        hasCliffhangerFinale: finishedSeason ? true : s.hasCliffhangerFinale,
        status: finishedSeason ? ('On Break' as const) : ('Airing' as const),
      };
    }),
  };
  if (episodePlatformBoosts.size > 0) {
    next.platforms = recalculateMarketShares(
      next.platforms.map((p) => {
        const bump = episodePlatformBoosts.get(p.id);
        if (!bump || p.status === 'Collapsed' || p.status === 'Merged') return p;
        return recalculatePlatformValuation({
          ...p,
          subscribers: Number((p.subscribers + bump).toFixed(2)),
          brandReputation: clamp(p.brandReputation + (bump >= 0.3 ? 1 : 0), 20, 99),
        });
      }),
    );
  }
  if (seriesIncome > 0) {
    next.studio.cash += seriesIncome;
    next.studio.lifetimeRevenue += seriesIncome;
  }
  for (const sId of completedSeriesIds) {
    const sr = next.series.find((x) => x.id === sId);
    if (sr && (!sr.report || sr.releaseWeek !== next.week || sr.releaseYear !== next.year)) {
      next = finalizeSeriesSeasonReport(next, sId);
    }
  }

  // 3. Monthly economics (every 4 weeks)
  if (nextWeek % 4 === 1) {
    const retainerCost = next.people.reduce((s, p) => s + (p.exclusiveContract?.monthlyRetainer ?? 0), 0);
    const interest = Math.round((next.studio.debt * (next.studio.interestRateAnnual / 100)) / 12);
    const monthlyExpense = next.studio.monthlyOverhead + retainerCost + interest;
    const personalUpkeep = next.assets.filter((a) => a.owned).reduce((s, a) => s + a.monthlyUpkeep, 0);

    // Rival & owned platform monthly dividend share
    const platformDividend = next.platforms.reduce((s, p) => {
      if (p.playerStakePct <= 0 || p.annualProfit <= 0) return s;
      return s + Math.round(((p.annualProfit * 0.25) / 12) * (p.playerStakePct / 100));
    }, 0);

    next.studio.cash = Math.max(-50 * LAKH, next.studio.cash - monthlyExpense + platformDividend);
    next.player.personalCash = Math.max(0, next.player.personalCash - personalUpkeep);

    // Decrement exclusive contract months
    next.people = next.people.map((p) => {
      if (!p.exclusiveContract) return p;
      const left = p.exclusiveContract.monthsRemaining - 1;
      return left <= 0 ? { ...p, exclusiveContract: undefined } : { ...p, exclusiveContract: { ...p.exclusiveContract, monthsRemaining: left } };
    });

    // Dynamic OTT market drift (leaders stay relatively dominant, rankings evolve!)
    const updatedPlatforms = next.platforms.map((p) => {
      if (p.status === 'Collapsed' || p.status === 'Merged') return p;
      const momentum = p.tier === 'Dominant' ? 0.35 : p.tier === 'Major' ? 0.15 : 0.0;
      const subDelta = ((p.growthRate / 12) / 100) * p.subscribers + (Math.random() - 0.45) * 0.35 + momentum * 0.08;
      const newSubs = Math.max(0.4, Number((p.subscribers + subDelta).toFixed(2)));
      return recalculatePlatformValuation({
        ...p,
        subscribers: newSubs,
        brandReputation: clamp(p.brandReputation + Math.round((Math.random() - 0.48) * 2), 30, 99),
      });
    });
    const totalSubs = updatedPlatforms.reduce((s, p) => s + p.subscribers, 0);
    next.platforms = updatedPlatforms.map((p) => ({
      ...p,
      marketShare: Number(((p.subscribers / totalSubs) * 100).toFixed(1)),
    }));

    // Shift genre trends slightly
    next.genreTrends = next.genreTrends.map((t) => ({
      ...t,
      demand: Number(clamp(t.demand + (Math.random() - 0.5) * 0.08, 0.72, 1.38).toFixed(2)),
    }));

    // Rotate 1 fresh movie script + 1 fresh series script monthly (preserving franchise IP scripts)
    const writers = next.people.filter((p) => p.role === 'Writer' && p.availability !== 'Retired');
    const franScripts = next.scripts.filter((s) => Boolean(s.franchiseId));
    const curMovies = next.scripts.filter((s) => !s.franchiseId && (s.medium ?? 'Movie') === 'Movie');
    const curSeries = next.scripts.filter((s) => !s.franchiseId && s.medium === 'Series');
    const newM = generateDynamicScripts(writers, 1, 'Movie');
    const newS = generateDynamicScripts(writers, 1, 'Series');
    next.scripts = [
      ...franScripts,
      ...newM,
      ...curMovies.slice(0, 9),
      ...newS,
      ...curSeries.slice(0, 7),
    ];

    // Occasionally bring a brand-new rising talent into the industry (with Prodigy/Average/Weak variance)
    if (next.people.length < 60 && Math.random() < 0.35) {
      const rookie = generateRisingTalent(next.totalWeeksPlayed, Math.random, nextYear);
      next.people = [...next.people, rookie];
      next = addNews(
        next,
        'Celebrity',
        `Newcomer ${rookie.name} signs with ${rookie.agencyName}`,
        `${rookie.talentTier === 'Prodigy' ? 'Buzzed prodigy' : rookie.talentTier === 'Weak' ? 'Untested wildcard' : 'Rising'} ${rookie.role.toLowerCase()} enters the industry market (Craft ${rookie.ability}).`,
      );
    }

    next.studio.valuation = recalculateStudioValuation(next.studio, next.movies, next.platforms, next.series);
    next.ledger = [
      ...next.ledger,
      {
        week: nextWeek,
        year: nextYear,
        studioCash: next.studio.cash,
        personalCash: next.player.personalCash,
        debt: next.studio.debt,
        revenue: platformDividend + seriesIncome,
        expenses: monthlyExpense,
        netProfit: platformDividend + seriesIncome - monthlyExpense,
        label: `Monthly Ops (${formatWeekLabel(nextWeek, nextYear)})`,
      },
    ].slice(-60);
  }

  // 4. Random world industry news (22% per week)
  if (Math.random() < 0.22) {
    const activePeople = next.people.filter((p) => p.availability !== 'Retired');
    const activePlats = next.platforms.filter((p) => p.status !== 'Collapsed');
    const actor = activePeople[Math.floor(Math.random() * activePeople.length)] ?? next.people[0];
    const platform = activePlats[Math.floor(Math.random() * activePlats.length)] ?? next.platforms[0];
    const trendGenre = ALL_GENRES[Math.floor(Math.random() * ALL_GENRES.length)];
    const templates = [
      { cat: 'Celebrity' as const, h: `${actor.name} inks major endorsement after soaring social numbers`, s: `Followers surged across InstaWorld as fan anticipation climbs.` },
      { cat: 'Streaming' as const, h: `${platform.name} expands originals budget amid subscriber race`, s: `Rival platforms respond with aggressive licensing offers for indie hits.` },
      { cat: 'Trend' as const, h: `${trendGenre} titles see sharp uptick in youth searches`, s: `Exhibitors expect stronger weekend opening legs for ${trendGenre.toLowerCase()} releases.` },
    ];
    const pick = templates[Math.floor(Math.random() * templates.length)];
    next = addNews(next, pick.cat, pick.h, pick.s);
  }

  // 5. Annual rollover, Awards Ceremony & 2–3 Year OTT / Actor Market Shakeups
  if (yearEnded) {
    next = runAnnualAwards(next);
    next.player.age += 1;
    next.player.children = next.player.children.map((c) => ({ ...c, age: c.age + 1 }));
    next.people = next.people.map((p) => {
      const nextAge = p.age + 1;
      const retire = nextAge >= 70 && Math.random() < 0.25;
      return {
        ...p,
        age: nextAge,
        availability: retire ? ('Retired' as const) : p.availability,
      };
    });

    const targetOttYear = next.nextOttShakeupYear ?? state.year + 2;
    if (nextYear >= targetOttYear) {
      next = runOttMarketShakeup(next).state;
      next.nextOttShakeupYear = nextYear + (Math.random() < 0.5 ? 2 : 3);
    } else if (!next.nextOttShakeupYear) {
      next.nextOttShakeupYear = targetOttYear;
    }

    const targetTalentYear = next.nextTalentShakeupYear ?? state.year + 2;
    if (nextYear >= targetTalentYear) {
      next = runTalentMarketShakeup(next).state;
      next.nextTalentShakeupYear = nextYear + (Math.random() < 0.5 ? 2 : 3);
    } else if (!next.nextTalentShakeupYear) {
      next.nextTalentShakeupYear = targetTalentYear;
    }
  }

  return next;
}
