import {
  AcquisitionNegotiation,
  CommercialVerdict,
  GenreTrend,
  Movie,
  MovieReport,
  OttDeal,
  Person,
  PlayerProfile,
  Series,
  SeriesReport,
  StreamingPlatform,
  StudioState,
} from './types';
import { CRORE, LAKH, clamp } from './format';

export interface BoxOfficeParams {
  movie: Movie;
  director?: Person;
  leads: Person[];
  supporting: Person[];
  cinematographer?: Person;
  composer?: Person;
  player: PlayerProfile;
  studio: StudioState;
  genreTrend?: GenreTrend;
  franchiseBonus?: number;
  franchiseFatigue?: number;
  randomFactor?: number; // 0.8 - 1.25 for determinism in tests
}

export function computeMovieBoxOffice(params: BoxOfficeParams): MovieReport {
  const {
    movie,
    director,
    leads,
    supporting,
    cinematographer,
    composer,
    player,
    studio,
    genreTrend,
    franchiseBonus = 0,
    franchiseFatigue = 0,
  } = params;

  const rand = params.randomFactor ?? 0.85 + Math.random() * 0.35;

  const leadAbilityAvg = leads.length
    ? leads.reduce((sum, p) => sum + p.ability, 0) / leads.length
    : 45;
  const leadPopAvg = leads.length
    ? leads.reduce((sum, p) => sum + p.popularity, 0) / leads.length
    : 20;
  const suppAvg = supporting.length
    ? supporting.reduce((sum, p) => sum + p.ability, 0) / supporting.length
    : 48;

  const dirAbility = director?.ability ?? 45;
  const craftAvg =
    ((cinematographer?.ability ?? 48) + (composer?.ability ?? 48)) / 2;

  const facilityBonus = studio.upgrades.reduce((s, u) => s + u.qualityBonus * u.level, 0);
  const mktUpgradeBonus = studio.upgrades.reduce((s, u) => s + u.marketingBonus * u.level, 0);

  const collabQualityBonus = movie.collaboration?.qualityBonus ?? 0;
  const collabHypeBonus = movie.collaboration?.hypeBonus ?? 0;
  const finaleQualityBonus = movie.entryType === 'Finale' ? 6 : 0;

  // Quality score (critics)
  const rawQuality =
    movie.scriptQuality * 0.32 +
    movie.originality * 0.12 +
    movie.emotionalDepth * 0.10 +
    dirAbility * 0.20 +
    leadAbilityAvg * 0.14 +
    suppAvg * 0.05 +
    craftAvg * 0.07 +
    player.creativity * 0.06 +
    movie.productionBoost +
    collabQualityBonus +
    finaleQualityBonus +
    facilityBonus * 0.45 -
    franchiseFatigue * 0.25;

  const criticsRating = Math.round(clamp(rawQuality + (rand - 1) * 18, 18, 99));

  // Audience appeal
  const audienceBase =
    rawQuality * 0.58 +
    movie.commercialAppeal * 0.32 +
    leadPopAvg * 0.10 +
    franchiseBonus * 0.15 +
    collabHypeBonus * 0.2 -
    franchiseFatigue * 0.30;
  const audienceRating = Number(clamp((audienceBase / 10) + (rand - 1) * 0.9, 2.2, 9.8).toFixed(1));

  const trendMult = genreTrend?.demand ?? 1.0;

  // Marketing reach & hype multiplier
  const budgetBase = Math.max(movie.productionBudget, LAKH);
  const mktRatio = Math.min(2.2, movie.marketingBudget / Math.max(budgetBase * 0.4, LAKH * 0.5));
  const hypeFactor = 0.65 + (movie.hype / 100) * 0.75 + mktUpgradeBonus * 0.025;
  const starPower = 0.72 + (leadPopAvg / 100) * 1.15 + (player.fame / 100) * 0.35;
  const qualityMult =
    audienceRating >= 8.2
      ? 2.85
      : audienceRating >= 7.2
      ? 1.95
      : audienceRating >= 6.2
      ? 1.25
      : audienceRating >= 5.0
      ? 0.78
      : 0.42;

  const franchiseMult =
    (1 + franchiseBonus / 100 - franchiseFatigue / 180) *
    (movie.entryType === 'Finale' ? 1.38 : 1.0);
  const directOttPenalty = movie.distribution === 'Direct to OTT' ? 0 : 1;

  // Theatrical revenue scales organically with budget, star power, hype, and word-of-mouth
  const totalBudget = movie.productionBudget + movie.castCost + movie.marketingBudget;
  const effectiveBase = Math.max(movie.productionBudget + movie.castCost * 0.55, LAKH);
  const rawWorldwide =
    directOttPenalty === 0
      ? 0
      : Math.round(
          Math.max(
            LAKH * 0.6,
            effectiveBase *
              (1.25 + mktRatio * 0.48) *
              hypeFactor *
              starPower *
              qualityMult *
              trendMult *
              Math.max(0.7, franchiseMult) *
              rand,
          ),
        );

  const intlShare =
    movie.targetAudience === 'Prestige' || leadPopAvg >= 60 || movie.genre === 'Science Fiction'
      ? 0.34
      : 0.22;
  const domesticBoxOffice = Math.round(rawWorldwide * (1 - intlShare));
  const internationalBoxOffice = rawWorldwide - domesticBoxOffice;
  const worldwideBoxOffice = domesticBoxOffice + internationalBoxOffice;

  const openingWeekendShare = clamp(0.42 - (audienceRating - 6) * 0.04, 0.22, 0.58);
  const openingWeekend = Math.round(domesticBoxOffice * openingWeekendShare);
  const openingDay = Math.round(openingWeekend * 0.36);

  // Distributor / exhibitor share (gross != producer net!)
  const distributorSharePct =
    movie.distribution === 'Festival First' ? 0.46 : movie.distribution === 'Theatrical Exclusive' ? 0.42 : 0.48;
  const distributorShare = Math.round(worldwideBoxOffice * distributorSharePct);
  const producerRevenue = worldwideBoxOffice - distributorShare;
  const partnerSharePaid = movie.collaboration
    ? Math.round(producerRevenue * (movie.collaboration.revenueSharePct / 100))
    : 0;
  const netStudioRevenue = producerRevenue - partnerSharePaid;

  // Pre-tax operating profit (OTT licensing added later when deal accepted)
  const operatingProfit = netStudioRevenue - totalBudget;
  const taxPaid = operatingProfit > 0 ? Math.round(operatingProfit * 0.18) : 0;
  const netProfit = operatingProfit - taxPaid;

  let verdict: CommercialVerdict = 'Average';
  const roi = totalBudget > 0 ? netProfit / totalBudget : 0;
  if (movie.distribution === 'Direct to OTT') {
    verdict = criticsRating >= 78 ? 'Hit' : criticsRating >= 58 ? 'Average' : 'Underperformer';
  } else if (roi >= 1.0) {
    verdict = 'Blockbuster';
  } else if (roi >= 0.28) {
    verdict = 'Hit';
  } else if (roi >= -0.15 || criticsRating >= 72) {
    verdict = 'Average';
  } else if (roi >= -0.5) {
    verdict = 'Underperformer';
  } else {
    verdict = 'Disaster';
  }

  const awardsNominated: string[] = [];
  if (criticsRating >= 78) awardsNominated.push('Best Film');
  if (criticsRating >= 75 && director) awardsNominated.push('Best Director');
  if (leadAbilityAvg >= 72 && criticsRating >= 72) awardsNominated.push('Best Lead Performance');
  if (movie.scriptQuality >= 78) awardsNominated.push('Best Screenplay');

  const buzzSummary =
    verdict === 'Blockbuster'
      ? 'Audiences flooded theatres across every territory as word of mouth exploded.'
      : verdict === 'Hit'
      ? 'Strong reviews and lively social buzz kept auditoriums packed for weeks.'
      : verdict === 'Average'
      ? 'Modest turnout balanced costs cleanly without setting records ablaze.'
      : verdict === 'Underperformer'
      ? 'Mixed reception cooled second-weekend legs despite initial curiosity.'
      : 'Tough reviews and soft turnout turned this theatrical run into a harsh lesson.';

  return {
    openingDay,
    openingWeekend,
    domesticBoxOffice,
    internationalBoxOffice,
    worldwideBoxOffice,
    audienceRating,
    criticsRating,
    productionExpenses: movie.productionBudget + movie.castCost,
    marketingExpenses: movie.marketingBudget,
    distributorShare,
    producerRevenue,
    partnerSharePaid,
    ottLicensingRevenue: 0,
    taxPaid,
    netProfit,
    verdict,
    buzzSummary,
    awardsNominated,
  };
}

export function generateOttOffers(
  movie: Movie,
  platforms: StreamingPlatform[],
  negotiationSkill: number,
): OttDeal[] {
  const activePlatforms = platforms
    .filter((p) => p.status !== 'Collapsed' && p.status !== 'Merged')
    .sort((a, b) => b.subscribers - a.subscribers);

  const report = movie.report;
  const quality = report ? (report.criticsRating + report.audienceRating * 10) / 2 : movie.scriptQuality;
  const baseValue =
    (movie.productionBudget + movie.castCost) *
    (0.32 + quality / 120 + movie.hype / 220) *
    (movie.distribution === 'Direct to OTT' ? 2.15 : 1.0);

  const skillBonus = 1 + (negotiationSkill / 100) * 0.28;
  const candidates = activePlatforms.slice(0, 4);

  return candidates.map((p, idx) => {
    const aggressiveness = p.ownedByPlayer ? 1.05 : p.tier === 'Dominant' ? 1.25 : p.tier === 'Major' ? 1.08 : 0.88;
    const fee = Math.round(baseValue * aggressiveness * skillBonus * (0.9 + (idx % 2) * 0.14));
    const exclusive = idx % 2 === 0;
    return {
      id: `ott-${movie.id}-${p.id}`,
      platformId: p.id,
      platformName: p.name,
      licenseFee: Math.max(LAKH * 0.6, fee),
      exclusivityMonths: exclusive ? 18 : 6,
      territory: p.internationalPresence >= 65 ? 'Worldwide' : 'Domestic',
      exclusive,
      revenueSharePct: exclusive ? 12 : 6,
      releaseWindow: movie.distribution === 'Direct to OTT' ? 'Immediate' : idx === 0 ? '4 Weeks' : '8 Weeks',
    };
  });
}

export interface SeriesReportParams {
  series: Series;
  director?: Person;
  showrunner?: Person;
  leads: Person[];
  player: PlayerProfile;
  studio: StudioState;
  genreTrend?: GenreTrend;
  franchiseBonus?: number;
  franchiseFatigue?: number;
  randomFactor?: number;
}

export function computeSeriesSeasonReport(params: SeriesReportParams): SeriesReport {
  const {
    series,
    director,
    showrunner,
    leads,
    player,
    studio,
    genreTrend,
    franchiseBonus = 0,
    franchiseFatigue = 0,
  } = params;

  const rand = params.randomFactor ?? 0.9 + Math.random() * 0.25;
  const seasonEps = series.episodes.filter((e) => e.season === series.currentSeason);
  const eps = seasonEps.length ? seasonEps : series.episodes;

  const avgViewership = eps.length
    ? Number((eps.reduce((s, e) => s + e.viewership, 0) / eps.length).toFixed(2))
    : 0.4;
  const peakViewership = eps.length
    ? Number(Math.max(...eps.map((e) => e.viewership)).toFixed(2))
    : avgViewership;
  const totalViews = Number((eps.reduce((s, e) => s + e.viewership, 0)).toFixed(2));
  const avgRetention = eps.length
    ? Math.round(eps.reduce((s, e) => s + e.retentionPct, 0) / eps.length)
    : 75;

  const rawAvgRating = eps.length
    ? eps.reduce((s, e) => s + e.rating, 0) / eps.length
    : 6.5;
  const rawCritics = eps.length
    ? eps.reduce((s, e) => s + e.criticalScore, 0) / eps.length
    : 66;

  const dirBonus = ((director?.ability ?? 60) - 60) * 0.12;
  const srBonus = ((showrunner?.ability ?? 60) - 60) * 0.12;
  const leadAbility = leads.length
    ? leads.reduce((s, p) => s + p.ability, 0) / leads.length
    : 58;
  const facilityBonus = studio.upgrades.reduce((s, u) => s + u.qualityBonus * u.level, 0);
  const trendMult = genreTrend?.demand ?? 1.0;

  const collabBonus = series.collaboration?.qualityBonus ?? 0;
  const finaleBonus = series.entryType === 'Finale' ? 6 : 0;

  const criticsRating = Math.round(
    clamp(
      rawCritics +
        dirBonus +
        srBonus +
        (leadAbility - 60) * 0.08 +
        (series.productionBoost ?? 0) * 0.7 +
        collabBonus +
        finaleBonus +
        facilityBonus * 0.35 +
        (player.creativity - 30) * 0.05 -
        franchiseFatigue * 0.2 +
        (rand - 1) * 10,
      24,
      99,
    ),
  );
  const audienceRating = Number(
    clamp(
      rawAvgRating +
        (series.entryType === 'Finale' ? 0.35 : 0) +
        franchiseBonus * 0.01 -
        franchiseFatigue * 0.015 +
        (rand - 1) * 0.4,
      2.8,
      9.8,
    ).toFixed(1),
  );

  const productionExpenses = series.totalCost;
  const marketingExpenses = series.marketingBudget ?? 0;
  const totalOutlay = Math.max(LAKH * 0.5, productionExpenses + marketingExpenses);
  const finaleRevMult = series.entryType === 'Finale' ? 1.3 : 1.0;
  const platformRevenue = Math.round(series.totalRevenue * Math.max(0.85, trendMult * 0.96) * finaleRevMult);
  const partnerSharePaid = series.collaboration
    ? Math.round(platformRevenue * (series.collaboration.revenueSharePct / 100))
    : 0;
  const operatingProfit = platformRevenue - partnerSharePaid - totalOutlay;
  const taxPaid = operatingProfit > 0 ? Math.round(operatingProfit * 0.18) : 0;
  const netProfit = operatingProfit - taxPaid;

  const roi = netProfit / totalOutlay;
  let verdict: CommercialVerdict = 'Average';
  if (roi >= 0.95 || (avgViewership >= 4.0 && criticsRating >= 78)) {
    verdict = 'Blockbuster';
  } else if (roi >= 0.22 || criticsRating >= 80) {
    verdict = 'Hit';
  } else if (roi >= -0.22 || criticsRating >= 70) {
    verdict = 'Average';
  } else if (roi >= -0.55) {
    verdict = 'Underperformer';
  } else {
    verdict = 'Disaster';
  }

  const awardsNominated: string[] = [];
  if (criticsRating >= 75) awardsNominated.push('Best Series');
  if (criticsRating >= 74 && director) awardsNominated.push('Best Series Direction');
  if (leadAbility >= 70 && criticsRating >= 72) awardsNominated.push('Best Lead Performance (TV)');
  if ((series.scriptQuality ?? 68) >= 76) awardsNominated.push('Best Writing (Series)');

  const buzzSummary =
    verdict === 'Blockbuster'
      ? `Season ${series.currentSeason} became a cultural binge phenomenon with massive retention through the finale.`
      : verdict === 'Hit'
      ? `Strong word-of-mouth and loyal weekly viewers secured renewed buzz across streaming charts.`
      : verdict === 'Average'
      ? `Solid niche viewership kept completion steady and opened doors for global syndication bids.`
      : verdict === 'Underperformer'
      ? `Audience drop-off mid-season softened buzz despite promising pilot curiosity.`
      : `Low completion and tough reviews stalled momentum before the finale.`;

  return {
    peakViewership,
    avgViewership,
    totalViews,
    avgRetention,
    audienceRating,
    criticsRating,
    productionExpenses,
    marketingExpenses,
    platformRevenue,
    partnerSharePaid,
    ottLicensingRevenue: 0,
    taxPaid,
    netProfit,
    verdict,
    buzzSummary,
    awardsNominated,
  };
}

export function generateSeriesOttOffers(
  series: Series,
  platforms: StreamingPlatform[],
  negotiationSkill: number,
): OttDeal[] {
  const candidates = platforms
    .filter((p) => p.status !== 'Collapsed' && p.status !== 'Merged' && p.id !== series.platformId)
    .sort((a, b) => b.subscribers - a.subscribers)
    .slice(0, 4);

  const report = series.report;
  const quality = report ? (report.criticsRating + report.audienceRating * 10) / 2 : (series.scriptQuality ?? 68);
  const seasonBase = Math.max(series.totalCost, series.budgetPerEpisode * 3);
  const baseValue = seasonBase * (0.28 + quality / 115 + series.hype / 210);
  const skillBonus = 1 + (negotiationSkill / 100) * 0.25;

  return candidates.map((p, idx) => {
    const mult = p.ownedByPlayer ? 1.08 : p.tier === 'Dominant' ? 1.24 : p.tier === 'Major' ? 1.05 : 0.86;
    const fee = Math.round(baseValue * mult * skillBonus * (0.9 + (idx % 2) * 0.14));
    const exclusive = idx % 2 === 0;
    return {
      id: `ott-ser-${series.id}-s${series.currentSeason}-${p.id}`,
      platformId: p.id,
      platformName: p.name,
      licenseFee: Math.max(LAKH * 0.5, fee),
      exclusivityMonths: exclusive ? 18 : 12,
      territory: p.internationalPresence >= 65 ? 'Worldwide' : 'Domestic',
      exclusive,
      revenueSharePct: exclusive ? 10 : 5,
      releaseWindow: idx === 0 ? '4 Weeks' : '8 Weeks',
    };
  });
}

/**
 * Financially coherent Enterprise Value & Equity Value formula for OTT platforms.
 * Ensures dominant market leaders cost thousands to tens of thousands of Crores!
 */
export function recalculatePlatformValuation(platform: StreamingPlatform): StreamingPlatform {
  const annualRevenue = Math.round(platform.subscribers * 1_000_000 * platform.monthlyPrice * 12);
  const annualProfit = annualRevenue - platform.operatingExpenses - platform.originalsBudget;

  // Revenue multiple driven by tier, growth, retention (low churn), and brand reputation
  const retentionScore = clamp((8 - platform.churnRate) / 5, 0.35, 1.35);
  const brandMult = 0.75 + (platform.brandReputation / 100) * 0.85;
  const growthMult = clamp(1 + platform.growthRate / 45, 0.75, 1.8);
  const revMultiple = (1.65 + (platform.tier === 'Dominant' ? 1.4 : platform.tier === 'Major' ? 0.75 : platform.tier === 'Challenger' ? 0.25 : -0.35)) * retentionScore * brandMult * growthMult;

  const profitFloor = annualProfit > 0 ? annualProfit * 12 : 0;
  const libraryFloor = platform.contentLibraryValue * 0.9;
  const ev = Math.max(CRORE * 15, Math.round(annualRevenue * revMultiple * 0.65 + profitFloor * 0.2 + libraryFloor * 0.15));
  const equityValue = Math.max(CRORE * 8, ev - platform.debt + platform.cashReserves);

  return {
    ...platform,
    annualRevenue,
    annualProfit,
    enterpriseValue: ev,
    equityValue,
  };
}

export function evaluateAcquisitionOffer(
  neg: AcquisitionNegotiation,
  platform: StreamingPlatform,
  negotiationSkill: number,
  studioCash: number,
  studioReputation: number,
): AcquisitionNegotiation {
  const targetFraction = neg.targetStakePct / 100;
  const stakeFairValue = platform.equityValue * targetFraction;

  // Control premium for majority/full/hostile deals
  const controlPremium =
    neg.dealType === 'Full Acquisition'
      ? 1.24
      : neg.dealType === 'Hostile Takeover'
      ? 1.38
      : neg.dealType === 'Majority Stake'
      ? 1.15
      : neg.dealType === 'Merger'
      ? 1.08
      : neg.dealType === 'Strategic Partnership'
      ? 0.95
      : 1.02;

  const ownerFactor =
    platform.owner.minMultiple +
    (platform.owner.attachment / 100) * 0.22 -
    (platform.owner.willingnessToSell / 100) * 0.18 -
    (negotiationSkill / 100) * 0.11;

  const requiredPrice = Math.round(stakeFairValue * controlPremium * Math.max(0.88, ownerFactor));

  // Cash certainty bonus/penalty
  const cashCredibility = neg.cashPct >= 60 ? 1.04 : neg.cashPct >= 30 ? 0.98 : 0.90;
  const earnoutBonus = neg.earnoutPct >= 15 && platform.owner.preferredStructure === 'Earnout' ? 1.05 : 1.0;
  const effectiveOffer = neg.offerEquityPrice * cashCredibility * earnoutBonus;
  const affordability = studioCash >= neg.offerEquityPrice * (neg.cashPct / 100);

  if (!affordability) {
    return {
      ...neg,
      status: 'Countered',
      ownerMessage: `Proof of funds check failed: your studio needs ${Math.round(neg.offerEquityPrice * (neg.cashPct / 100) / CRORE)} Cr cash upfront to close this structure.`,
      ownerCounterOffer: requiredPrice,
      round: neg.round + 1,
    };
  }

  // Sentimental dominant owners can reject even fair offers unless overwhelmingly strong
  if (
    effectiveOffer >= requiredPrice &&
    (platform.tier !== 'Dominant' || effectiveOffer >= requiredPrice * 1.05 || studioReputation >= 70)
  ) {
    const shareholderPass =
      neg.dealType === 'Hostile Takeover' ? effectiveOffer >= requiredPrice * 1.06 : true;
    const regPass =
      platform.marketShare >= 22 && neg.dealType === 'Full Acquisition'
        ? studioReputation >= 45
        : true;

    return {
      ...neg,
      status: shareholderPass && regPass ? 'Accepted' : 'Rejected',
      shareholderApproval: shareholderPass ? 'Approved' : 'Rejected',
      regulatoryApproval: regPass ? 'Approved' : 'Blocked',
      ownerMessage:
        shareholderPass && regPass
          ? `${platform.owner.name} agreed to sign! Board and regulators cleared the ${neg.targetStakePct}% ${neg.dealType.toLowerCase()}.`
          : !regPass
          ? 'Regulators blocked the merger on anti-trust concentration concerns. Raise studio reputation or pursue a smaller stake.'
          : 'Shareholders narrowly voted down the hostile bid despite management review.',
    };
  }

  if (neg.round >= neg.maxRounds) {
    return {
      ...neg,
      status: 'Rejected',
      ownerMessage: `${platform.owner.name} ended talks: "We are far apart on valuation. Come back when you can lead with serious capital."`,
    };
  }

  const gapRatio = effectiveOffer / requiredPrice;
  const counterPrice = Math.round(
    requiredPrice * (gapRatio > 0.85 ? 1.02 : 1.08),
  );

  return {
    ...neg,
    round: neg.round + 1,
    status: 'Countered',
    ownerCounterOffer: counterPrice,
    ownerMessage:
      gapRatio < 0.65
        ? `${platform.owner.name} scoffed at the bid: "That values ${platform.name} like a distressed catalogue. Raise the price substantially."`
        : gapRatio < 0.88
        ? `${platform.owner.name} countered firmly: "We see momentum ahead. Increase your cash certainty or meet our equity valuation."`
        : `${platform.owner.name} is close to signing: "Just a final bridge on price and governance terms and the board will endorse it."`,
  };
}

export function recalculateStudioValuation(
  studio: StudioState,
  movies: Movie[],
  platforms: StreamingPlatform[],
  series: Series[] = [],
): number {
  const upgradeVal = studio.upgrades.reduce((s, u) => s + u.cost * u.level * 1.15, 0);
  const catalogueVal = movies
    .filter((m) => m.report)
    .reduce((s, m) => s + Math.max(LAKH, (m.report?.worldwideBoxOffice ?? 0) * 0.35), 0);
  const seriesCatalogueVal = series
    .filter((sr) => sr.report || sr.totalRevenue > 0)
    .reduce((s, sr) => s + Math.max(LAKH * 0.5, sr.totalRevenue * 0.45), 0);
  const stakeVal = platforms.reduce((s, p) => s + (p.equityValue * p.playerStakePct) / 100, 0);
  const repMult = 1 + (studio.reputation / 100) * 0.9;
  return Math.max(
    LAKH * 3,
    Math.round((studio.cash - studio.debt + upgradeVal + catalogueVal + seriesCatalogueVal + stakeVal) * repMult),
  );
}
