import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialGameState } from './seed';
import {
  acceptOttDeal,
  acceptSeriesOttDeal,
  advanceWeeks,
  answerPressQuestion,
  applyAiScripts,
  buildRivalCollaboration,
  createFranchiseFromMovie,
  createFranchiseFromSeries,
  hireExclusiveContract,
  launchFranchiseFinaleMovie,
  launchFranchiseFinaleSeason,
  openNegotiation,
  publishSocialPost,
  refreshInfluencerPool,
  refreshScriptMarket,
  releaseMovie,
  renewOrCancelSeries,
  resolveSeriesDecision,
  runOttMarketShakeup,
  runTalentMarketShakeup,
  scoutInfluencerAsActor,
  startNewMovie,
  startNewSeries,
  startPressConference,
  submitNegotiationOffer,
  trainInfluencerActing,
} from './engine';
import { computeMovieBoxOffice, evaluateAcquisitionOffer } from './economy';
import { CRORE, LAKH, formatINR, seededRand } from './format';
import {
  generateActorWithVariance,
  generateDynamicScripts,
  generateInfluencerPool,
  generateRandomOttPlatform,
  generateRisingTalent,
  randomMovieTitle,
  randomPersonName,
  randomSeriesTitle,
  randomStudioName,
} from './generator';

test('formatINR displays Lakhs and Crores accurately', () => {
  assert.equal(formatINR(2 * LAKH), '₹2.00 L');
  assert.equal(formatINR(3 * LAKH), '₹3.00 L');
  assert.equal(formatINR(1.5 * CRORE), '₹1.50 Cr');
  assert.equal(formatINR(12500 * CRORE), '₹12,500 Cr');
});

test('initial state matches balanced indie targets and 10 OTT platforms', () => {
  const s = createInitialGameState('Maya', 'Aurora Films', 'Indie Auteur');
  assert.equal(s.player.personalCash, 2 * LAKH);
  assert.equal(s.studio.cash, 3 * LAKH);
  assert.equal(s.player.fame, 1);
  assert.equal(s.platforms.length, 10);

  const leaders = s.platforms.filter((p) => p.tier === 'Dominant');
  assert.equal(leaders.length, 2);
  // Dominant OTT platforms must cost thousands of Crores, never trivial amounts!
  for (const leader of leaders) {
    assert.ok(leader.equityValue > 5000 * CRORE, `${leader.name} equityValue too low: ${leader.equityValue}`);
  }
});

test('full movie lifecycle computes distributor share != producer net and creates OTT offers', () => {
  let s = createInitialGameState('Arav', 'Silverline', 'Indie Auteur');
  const scr = s.scripts[2]; // affordable comedy
  const res = startNewMovie(s, {
    title: 'Flatmate Chaos',
    scriptId: scr.id,
    genre: scr.genre,
    logline: scr.logline,
    language: 'Hindi',
    runtime: 108,
    targetAudience: 'Youth',
    writerId: 'w-om',
    directorId: 'd-neel',
    leadActorIds: ['p-diya'],
    supportingActorIds: [],
    cinematographerId: 'cm-leena',
    composerId: 'c-nikhil',
    productionBudget: 100000,
    marketingBudget: 40000,
    distribution: 'Theatrical + OTT',
  });
  assert.equal(res.error, undefined);
  s = res.state;
  const movieId = s.movies[0].id;
  assert.ok(s.studio.cash < 3 * LAKH);

  // Advance until ready for release
  s = advanceWeeks(s, 6);
  assert.equal(s.movies[0].stage, 'Ready for Release');

  s = releaseMovie(s, movieId, 1.05);
  const released = s.movies[0];
  assert.equal(released.stage, 'Released');
  assert.ok(released.report);
  assert.ok(released.report.worldwideBoxOffice > released.report.producerRevenue);
  assert.ok(released.ottOffers && released.ottOffers.length >= 2);

  // Accept OTT deal
  const cashBeforeOtt = s.studio.cash;
  s = acceptOttDeal(s, movieId, released.ottOffers[0].id);
  assert.ok(s.studio.cash > cashBeforeOtt);
  assert.equal(s.movies[0].ottSold, true);

  // Create franchise
  s = createFranchiseFromMovie(s, movieId, 'Flatmate Universe');
  assert.equal(s.franchises.length, 1);
});

test('box office rewards higher script quality and marketing consistently', () => {
  const s = createInitialGameState();
  const baseMovie = {
    id: 'm1',
    title: 'Test',
    genre: 'Drama' as const,
    logline: 'x',
    language: 'Hindi',
    runtime: 110,
    targetAudience: 'General' as const,
    scriptId: 's1',
    writerId: 'w-riya',
    directorId: 'd-neel',
    leadActorIds: ['p-aarav'],
    supportingActorIds: [],
    cinematographerId: 'cm-leena',
    composerId: 'c-nikhil',
    scriptQuality: 45,
    originality: 40,
    commercialAppeal: 40,
    emotionalDepth: 40,
    productionDifficulty: 30,
    productionBudget: 150000,
    marketingBudget: 25000,
    castCost: 50000,
    totalWeeks: 4,
    weeksElapsed: 4,
    stage: 'Ready for Release' as const,
    distribution: 'Theatrical + OTT' as const,
    hype: 25,
    productionBoost: 0,
    posterArt: 'drama' as const,
    entryType: 'Original' as const,
    ownedByPlayer: true,
    studioName: 'Test',
    ottSold: false,
  };

  const weak = computeMovieBoxOffice({ movie: baseMovie, player: s.player, studio: s.studio, leads: [s.people[0]], supporting: [], randomFactor: 1.0 });
  const strong = computeMovieBoxOffice({
    movie: { ...baseMovie, scriptQuality: 90, commercialAppeal: 88, marketingBudget: 140000, hype: 85 },
    player: s.player,
    studio: s.studio,
    leads: [s.people[0]],
    supporting: [],
    randomFactor: 1.0,
  });

  assert.ok(strong.criticsRating > weak.criticsRating);
  assert.ok(strong.worldwideBoxOffice > weak.worldwideBoxOffice);
});

test('OTT acquisition owners reject underfunded lowball offers and counter realistically', () => {
  const s = createInitialGameState();
  const streamMax = s.platforms[0];
  let next = openNegotiation(s, streamMax.id, 'Full Acquisition');
  assert.ok(next.activeNegotiation);
  const lowball = evaluateAcquisitionOffer(
    { ...next.activeNegotiation, offerEquityPrice: 500 * CRORE },
    streamMax,
    25,
    10000 * CRORE,
    60,
  );
  assert.equal(lowball.status, 'Countered');
  assert.ok(lowball.ownerCounterOffer && lowball.ownerCounterOffer > streamMax.equityValue);

  // Even rich buyer gets rejected if cash cannot cover upfront pct
  next = submitNegotiationOffer(next, { offerEquityPrice: 100 * CRORE });
  assert.equal(next.activeNegotiation?.status, 'Countered');
});

test('TV series produces episodes weekly and updates ratings', () => {
  let s = createInitialGameState();
  s.studio.cash = 10 * LAKH;
  const res = startNewSeries(s, {
    title: 'Midnight Signal',
    format: 'Web Series',
    genre: 'Thriller',
    logline: 'Radio hosts decode forgotten tapes.',
    showrunnerId: 'w-manu',
    directorId: 'd-neel',
    castIds: ['p-aarav', 'p-kiara'],
    platformId: 'ott-dramaplus',
    releaseStrategy: 'Weekly',
    episodesPerSeason: 4,
    episodeRuntime: 42,
    budgetPerEpisode: 120000,
  });
  assert.equal(res.error, undefined);
  s = advanceWeeks(res.state, 4);
  assert.equal(s.series[0].episodes.length, 4);
  assert.equal(s.series[0].status, 'On Break');
  assert.ok(s.series[0].avgRating > 0);
});

test('press conference modifies player reputation and closes cleanly', () => {
  let s = createInitialGameState();
  const repBefore = s.player.reputation;
  s = startPressConference(s, 'Movie Announcement', 'Monsoon Postcards');
  assert.ok(s.activePressConference);
  s = answerPressQuestion(s, 'Honest');
  s = answerPressQuestion(s, 'Humble');
  s = answerPressQuestion(s, 'Diplomatic');
  assert.equal(s.activePressConference?.completed, true);
  assert.ok(s.player.reputation > repBefore);
});

test('generator creates dynamic movie and series scripts and randomized names', () => {
  const s = createInitialGameState();
  const writers = s.people.filter((p) => p.role === 'Writer');
  const rng = seededRand(999);
  const name1 = randomPersonName('F', rng);
  const name2 = randomPersonName('M', rng);
  const studio = randomStudioName(rng);
  const mTitle = randomMovieTitle('Thriller', rng);
  const sTitle = randomSeriesTitle('Science Fiction', 'Web Series', rng);

  assert.ok(name1.includes(' '));
  assert.ok(name2.includes(' '));
  assert.ok(studio.includes(' '));
  assert.ok(mTitle.length >= 4);
  assert.ok(sTitle.length >= 4);

  const generated = generateDynamicScripts(writers, 6, 'Mix', seededRand(1234));
  assert.equal(generated.length, 6);
  assert.ok(generated.some((g) => g.medium === 'Movie'));
  assert.ok(generated.some((g) => g.medium === 'Series'));
  assert.ok(generated.every((g) => g.storyQuality >= 48 && g.cost > 0 && g.suggestedBudget > 0));

  const rookie = generateRisingTalent(42, seededRand(42));
  assert.equal(rookie.availability, 'Available');
  assert.ok(rookie.name.includes(' '));
  assert.ok(rookie.salary > 0);
});

test('refreshScriptMarket rotates scripts while preserving franchise IP scripts', () => {
  let s = createInitialGameState();
  const franchiseScript = {
    ...s.scripts[0],
    id: 'scr-fran-keep',
    title: 'Saga II',
    franchiseId: 'fran-1',
    entryType: 'Sequel' as const,
  };
  s = { ...s, scripts: [franchiseScript, ...s.scripts] };
  const refreshed = refreshScriptMarket(s, 'All');
  assert.ok(refreshed.scripts.some((sc) => sc.id === 'scr-fran-keep'));
  assert.ok(refreshed.scripts.filter((sc) => sc.medium === 'Movie' && !sc.franchiseId).length >= 6);
  assert.ok(refreshed.scripts.filter((sc) => sc.medium === 'Series' && !sc.franchiseId).length >= 6);
});

test('full movie-parity series lifecycle: script, crew, decision, report, syndication, franchise, renew', () => {
  let s = createInitialGameState();
  s.studio.cash = 20 * LAKH;

  // Sign exclusive lead to verify 55% discount path runs cleanly
  const signRes = hireExclusiveContract(s, 'p-diya');
  assert.equal(signRes.error, undefined);
  s = signRes.state;

  const seriesScript = s.scripts.find((sc) => sc.medium === 'Series');
  assert.ok(seriesScript);

  const res = startNewSeries(s, {
    title: seriesScript.title,
    format: 'Drama Series',
    genre: seriesScript.genre,
    logline: seriesScript.logline,
    showrunnerId: seriesScript.writerId,
    directorId: 'd-neel',
    castIds: ['p-diya'],
    leadActorIds: ['p-diya'],
    supportingActorIds: ['p-aarav'],
    cinematographerId: 'cm-leena',
    composerId: 'c-nikhil',
    platformId: 'ott-dramaplus',
    releaseStrategy: 'Binge Drop',
    episodesPerSeason: 4,
    episodeRuntime: seriesScript.runtime,
    budgetPerEpisode: 120000,
    scriptId: seriesScript.id,
    writerId: seriesScript.writerId,
    language: seriesScript.language,
    targetAudience: seriesScript.targetAudience,
    marketingBudget: 40000,
  });
  assert.equal(res.error, undefined);
  s = res.state;
  const serId = s.series[0].id;
  assert.equal(s.series[0].stage, 'Pre-Production');
  assert.equal(s.people.find((p) => p.id === 'p-diya')?.availability, 'Busy');

  // Advance 1 week into Shooting -> triggers showrunner decision
  s = advanceWeeks(s, 1);
  assert.ok(s.series[0].pendingDecision);
  const optId = s.series[0].pendingDecision.options[0].id;
  s = resolveSeriesDecision(s, serId, optId);
  assert.equal(s.series[0].pendingDecision, undefined);

  // Social post & press tour boost series hype
  const hypeBefore = s.series[0].hype;
  const postRes = publishSocialPost(s, 'Chirper', 'New teaser dropping!', 'Trailer', false, undefined, serId);
  assert.equal(postRes.error, undefined);
  s = postRes.state;
  assert.ok(s.series[0].hype > hypeBefore);

  s = startPressConference(s, 'Series Launch', s.series[0].title, undefined, serId);
  s = answerPressQuestion(s, 'Confident');
  s = answerPressQuestion(s, 'Honest');
  s = answerPressQuestion(s, 'Funny');
  assert.equal(s.activePressConference?.completed, true);

  // Finish prep + all 4 episodes -> generates Season Report + syndication bids + frees cast
  s = advanceWeeks(s, 6);
  const finished = s.series[0];
  assert.equal(finished.episodes.length, 4);
  assert.equal(finished.status, 'On Break');
  assert.ok(finished.report);
  assert.ok(finished.ottOffers && finished.ottOffers.length >= 2);
  assert.equal(s.people.find((p) => p.id === 'p-diya')?.availability, 'Available');

  // Accept syndication deal
  const cashBeforeDeal = s.studio.cash;
  s = acceptSeriesOttDeal(s, serId, finished.ottOffers[0].id);
  assert.ok(s.studio.cash > cashBeforeDeal);
  assert.equal(s.series[0].ottSold, true);

  // Create franchise from series
  s = createFranchiseFromSeries(s, serId, `${finished.title} Universe`);
  assert.equal(s.franchises.length, 1);
  assert.deepEqual(s.franchises[0].seriesIds, [serId]);
  assert.ok(s.scripts.some((sc) => sc.franchiseId === s.franchises[0].id && sc.medium === 'Series'));

  // Renew Season 2
  s = renewOrCancelSeries(s, serId, 'renew');
  assert.equal(s.series[0].currentSeason, 2);
  assert.equal(s.series[0].stage, 'Pre-Production');
  assert.equal(s.series[0].ottSold, false);
});

test('rival studio collaboration reduces upfront cost and deducts partnerSharePaid on release', () => {
  let s = createInitialGameState();
  s.studio.cash = 15 * LAKH;
  const scr = s.scripts.find((sc) => (sc.medium ?? 'Movie') === 'Movie')!;
  const rival = s.rivals.find((r) => !r.ownedByPlayer)!;
  const collab = buildRivalCollaboration(rival, scr.genre);

  assert.ok(collab.costSharePct >= 35 && collab.costSharePct <= 45);
  assert.ok(collab.revenueSharePct >= 24 && collab.revenueSharePct <= 34);

  const soloRes = startNewMovie(s, {
    title: 'Solo Run',
    scriptId: scr.id,
    genre: scr.genre,
    logline: scr.logline,
    language: 'Hindi',
    runtime: 112,
    targetAudience: 'General',
    writerId: scr.writerId,
    directorId: 'd-neel',
    leadActorIds: ['p-diya'],
    supportingActorIds: [],
    cinematographerId: 'cm-leena',
    composerId: 'c-nikhil',
    productionBudget: 200000,
    marketingBudget: 50000,
    distribution: 'Theatrical + OTT',
  });
  const collabRes = startNewMovie(s, {
    title: 'CoProd Run',
    scriptId: scr.id,
    genre: scr.genre,
    logline: scr.logline,
    language: 'Hindi',
    runtime: 112,
    targetAudience: 'General',
    writerId: scr.writerId,
    directorId: 'd-neel',
    leadActorIds: ['p-diya'],
    supportingActorIds: [],
    cinematographerId: 'cm-leena',
    composerId: 'c-nikhil',
    productionBudget: 200000,
    marketingBudget: 50000,
    distribution: 'Theatrical + OTT',
    collaboration: collab,
  });

  assert.equal(soloRes.error, undefined);
  assert.equal(collabRes.error, undefined);
  assert.ok(collabRes.state.studio.cash > soloRes.state.studio.cash);
  assert.ok(collabRes.state.movies[0].hype > soloRes.state.movies[0].hype);

  const afterRelease = releaseMovie(advanceWeeks(collabRes.state, 6), collabRes.state.movies[0].id, 1.0);
  const report = afterRelease.movies[0].report!;
  assert.ok((report.partnerSharePaid ?? 0) > 0);

  // Social collab post boosts followers and tags partner
  const socialRes = publishSocialPost(afterRelease, 'ReelRush', 'BTS drop!', 'Behind the Scenes', false, undefined, undefined, 'p-diya');
  assert.equal(socialRes.error, undefined);
  assert.ok(socialRes.state.socialPosts[0].content.includes('Collab w/'));
});

test('franchise finale movie and finale season deploy max budget and 100/100 script stats', () => {
  let s = createInitialGameState();
  s.studio.cash = 12 * LAKH;
  const scr = s.scripts.find((sc) => (sc.medium ?? 'Movie') === 'Movie')!;
  const mRes = startNewMovie(s, {
    title: 'Horizon One',
    scriptId: scr.id,
    genre: 'Action',
    logline: 'First chapter.',
    language: 'Hindi',
    runtime: 118,
    targetAudience: 'General',
    writerId: scr.writerId,
    directorId: 'd-neel',
    leadActorIds: ['p-diya'],
    supportingActorIds: [],
    cinematographerId: 'cm-leena',
    composerId: 'c-nikhil',
    productionBudget: 120000,
    marketingBudget: 30000,
    distribution: 'Theatrical + OTT',
  });
  s = releaseMovie(advanceWeeks(mRes.state, 6), mRes.state.movies[0].id, 1.1);
  s = createFranchiseFromMovie(s, mRes.state.movies[0].id, 'Horizon Universe');
  const franId = s.franchises[0].id;
  s.studio.cash = 20 * LAKH;

  // Test instant Finale Movie
  const rival = s.rivals.find((r) => !r.ownedByPlayer)!;
  const finM = launchFranchiseFinaleMovie(s, franId, {
    title: 'Horizon: Final Chapter',
    collaboratorId: rival.id,
    instantRelease: true,
  });
  assert.equal(finM.error, undefined);
  const fMovie = finM.state.movies.find((m) => m.id === finM.movieId)!;
  assert.equal(fMovie.entryType, 'Finale');
  assert.equal(fMovie.scriptQuality, 100);
  assert.equal(fMovie.originality, 100);
  assert.equal(fMovie.commercialAppeal, 100);
  assert.equal(fMovie.emotionalDepth, 100);
  assert.equal(fMovie.hype, 100);
  assert.ok(fMovie.report);
  const concludedFran = finM.state.franchises.find((f) => f.id === franId)!;
  assert.equal(concludedFran.concluded, true);
  assert.equal(concludedFran.fatigue, 0);

  // Test Finale Season on the unconcluded franchise copy
  const finS = launchFranchiseFinaleSeason(s, franId, {
    title: 'Horizon: Final Season',
    collaboratorId: rival.id,
  });
  assert.equal(finS.error, undefined);
  const fSeries = finS.state.series.find((sr) => sr.id === finS.seriesId)!;
  assert.equal(fSeries.entryType, 'Finale');
  assert.equal(fSeries.scriptQuality, 100);
  assert.equal(fSeries.hype, 100);
  const doneSeries = advanceWeeks(finS.state, 6);
  assert.equal(doneSeries.franchises.find((f) => f.id === franId)?.concluded, true);
  assert.equal(doneSeries.series.find((sr) => sr.id === finS.seriesId)?.status, 'Ended');
});

test('influencer scouting pool refreshes, signs creators as castable actors, and trains acting skill', () => {
  let s = createInitialGameState();
  s.studio.cash = 10 * LAKH;
  assert.ok((s.influencerPool ?? []).length >= 4);

  const generated = generateInfluencerPool(5, seededRand(777));
  assert.equal(generated.length, 5);
  assert.ok(generated.every((inf) => inf.isInfluencer && inf.followers >= 400000 && inf.role === 'Actor'));

  const refreshed = refreshInfluencerPool(s);
  assert.equal(refreshed.influencerPool?.length, 6);

  const target = refreshed.influencerPool![0];
  const peopleBefore = refreshed.people.length;
  const scoutRes = scoutInfluencerAsActor(refreshed, target.id);
  assert.equal(scoutRes.error, undefined);
  assert.equal(scoutRes.state.people.length, peopleBefore + 1);
  assert.ok(!scoutRes.state.influencerPool?.some((x) => x.id === target.id));

  const signed = scoutRes.state.people.find((p) => p.id === target.id)!;
  assert.equal(signed.role, 'Actor');
  assert.equal(signed.isInfluencer, true);

  const trainRes = trainInfluencerActing(scoutRes.state, signed.id);
  assert.equal(trainRes.error, undefined);
  const trained = trainRes.state.people.find((p) => p.id === signed.id)!;
  assert.equal(trained.ability, Math.min(100, signed.ability + 8));
  assert.equal(trained.actingTrained, true);
});

test('big series release significantly boosts host OTT platform popularity and market share', () => {
  let s = createInitialGameState();
  s.studio.cash = 40 * LAKH;
  const hostId = 'ott-dramaplus';
  const hostBefore = s.platforms.find((p) => p.id === hostId)!;
  const subsBefore = hostBefore.subscribers;
  const repBefore = hostBefore.brandReputation;

  const res = startNewSeries(s, {
    title: 'Harbour Kings',
    format: 'Drama Series',
    genre: 'Crime',
    logline: 'A soaring crime saga gripping the city.',
    showrunnerId: 'w-riya',
    directorId: 'd-neel',
    castIds: ['p-diya'],
    platformId: hostId,
    releaseStrategy: 'Binge Drop',
    episodesPerSeason: 4,
    episodeRuntime: 52,
    budgetPerEpisode: 400000,
    marketingBudget: 200000,
    entryType: 'Finale',
  });
  assert.equal(res.error, undefined);
  const done = advanceWeeks(res.state, 8);
  const hostAfter = done.platforms.find((p) => p.id === hostId)!;
  assert.ok(hostAfter.subscribers > subsBefore + 1.0, `Expected strong subscriber surge: ${subsBefore} -> ${hostAfter.subscribers}`);
  assert.ok(hostAfter.brandReputation >= repBefore);
});

test('runOttMarketShakeup launches 1-2 random apps, exits 1-2 weak unowned apps, and protects player-owned apps', () => {
  let s = createInitialGameState();
  // Mark weakest unowned platform as owned by player to ensure protection
  const sorted = [...s.platforms].sort((a, b) => a.subscribers - b.subscribers);
  const protectedId = sorted[0].id;
  s = {
    ...s,
    platforms: s.platforms.map((p) => (p.id === protectedId ? { ...p, ownedByPlayer: true, playerStakePct: 100 } : p)),
  };

  const single = generateRandomOttPlatform(1, new Set(s.platforms.map((p) => p.name)), 2028, seededRand(11));
  assert.ok(single.name.length >= 4);
  assert.ok(single.equityValue > 0);
  assert.equal(single.launchedYear, 2028);

  const shake = runOttMarketShakeup(s, seededRand(77));
  assert.ok(shake.added.length >= 1 && shake.added.length <= 2);
  assert.ok(shake.exited.length >= 1 && shake.exited.length <= 2);
  assert.equal(shake.state.platforms.find((p) => p.id === protectedId)?.status !== 'Collapsed', true);
  assert.ok(shake.state.platforms.filter((p) => p.status === 'Collapsed').length === shake.exited.length);

  const totalShare = shake.state.platforms
    .filter((p) => p.status !== 'Collapsed')
    .reduce((sum, p) => sum + p.marketShare, 0);
  assert.ok(totalShare > 98 && totalShare < 102, `Market share sum out of range: ${totalShare}`);
});

test('runTalentMarketShakeup retires 1-2 actors and adds varied Prodigy/Average/Weak actors', () => {
  const s = createInitialGameState();
  const prodigy = generateActorWithVariance(1, 'Prodigy', 2028, seededRand(1));
  const avg = generateActorWithVariance(2, 'Average', 2028, seededRand(2));
  const weak = generateActorWithVariance(3, 'Weak', 2028, seededRand(3));

  assert.ok(prodigy.ability >= 86 && prodigy.ability <= 98);
  assert.ok(avg.ability >= 50 && avg.ability <= 70);
  assert.ok(weak.ability >= 22 && weak.ability <= 42);
  assert.equal(prodigy.talentTier, 'Prodigy');
  assert.equal(weak.talentTier, 'Weak');

  const shake = runTalentMarketShakeup(s, seededRand(42));
  assert.ok(shake.added.length >= 1 && shake.added.length <= 2);
  assert.ok(shake.exited.length >= 1 && shake.exited.length <= 2);
  assert.ok(shake.state.people.some((p) => p.availability === 'Retired'));
});

test('advancing 2 years automatically triggers OTT and actor shakeups on the 2-3 year cycle', () => {
  let s = createInitialGameState();
  const initialYear = s.year;
  s = advanceWeeks(s, 104); // 2 full years
  assert.equal(s.year, initialYear + 2);
  assert.ok(s.platforms.some((p) => p.launchedYear === initialYear + 2), 'Expected new OTT platform on 2-year mark');
  assert.ok(s.platforms.some((p) => p.status === 'Collapsed'), 'Expected exited OTT platform on 2-year mark');
  assert.ok(s.people.some((p) => p.debutYear === initialYear + 2), 'Expected newly debuted actor on 2-year mark');
  assert.ok((s.nextOttShakeupYear ?? 0) >= initialYear + 4);
  assert.ok((s.nextTalentShakeupYear ?? 0) >= initialYear + 4);
});

test('applyAiScripts scales license fees to studio cash tier so indie players can afford pitches', () => {
  const indie = createInitialGameState();
  const samplePitch = [
    {
      title: 'Salt and Ash',
      genre: 'Drama' as const,
      logline: 'A quiet cook uncovers a harbour secret.',
      language: 'Malayalam',
      runtime: 122,
      targetAudience: 'Prestige' as const,
      storyQuality: 88,
      originality: 84,
      commercialAppeal: 72,
      emotionalDepth: 90,
      audienceSuitability: 76,
      productionDifficulty: 58,
    },
  ];
  const indieNext = applyAiScripts(indie, samplePitch, 'Movie');
  const indieCard = indieNext.scripts[0];
  assert.equal(indieCard.aiGenerated, true);
  assert.ok(indieCard.cost <= 48000, `Expected indie AI script fee <= 48000, got ${indieCard.cost}`);
  assert.ok(indieCard.cost < indie.studio.cash);

  const rich = { ...indie, studio: { ...indie.studio, cash: 5 * CRORE } };
  const richCard = applyAiScripts(rich, samplePitch, 'Movie').scripts[0];
  assert.ok(richCard.cost > indieCard.cost * 5);
});

