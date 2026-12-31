import { useMemo, useState } from 'react';
import {
  DistributionStrategy,
  GameState,
  Genre,
  Movie,
  Series,
  SeriesFormat,
} from '../sim/types';
import { formatINR } from '../sim/format';
import { buildRivalCollaboration, CreateMovieInput, CreateSeriesInput } from '../sim/engine';
import { MoviePoster } from './PortraitSvg';
import { ALL_GENRES } from '../sim/seed';
import { randomLogline, randomMovieTitle, randomSeriesTitle } from '../sim/generator';
import { Check, Crown, Film, Handshake, Loader2, RefreshCw, Shuffle, Sparkles, Tv, X } from 'lucide-react';

const SERIES_FORMATS: SeriesFormat[] = [
  'Web Series',
  'Television Show',
  'Drama Series',
  'Comedy Show',
  'Reality Show',
  'Documentary Series',
  'Animated Series',
];

const DISTRIBUTIONS: DistributionStrategy[] = [
  'Theatrical + OTT',
  'Theatrical Exclusive',
  'Direct to OTT',
  'Festival First',
];

const AUDIENCES: Array<Movie['targetAudience']> = ['General', 'Youth', 'Adult', 'Family', 'Prestige'];

export function ProductionsView({
  state,
  onCreateMovie,
  onResolveDecision,
  onReleaseMovie,
  onAcceptOtt,
  onCreateFranchise,
  onCreateSeries,
  onResolveSeriesDecision,
  onAcceptSeriesOtt,
  onCreateFranchiseFromSeries,
  onLaunchFinaleMovie,
  onLaunchFinaleSeason,
  onSeriesAction,
  onRefreshScripts,
  onAiPitchScripts,
  onAiGenerateReview,
  selectedReportId,
  onSelectReportId,
  selectedSeriesReportId,
  onSelectSeriesReportId,
}: {
  state: GameState;
  onCreateMovie: (input: CreateMovieInput) => string | undefined;
  onResolveDecision: (movieId: string, optionId: string) => void;
  onReleaseMovie: (movieId: string) => void;
  onAcceptOtt: (movieId: string, dealId: string) => void;
  onCreateFranchise: (movieId: string, name: string) => void;
  onCreateSeries: (input: CreateSeriesInput) => string | undefined;
  onResolveSeriesDecision: (seriesId: string, optionId: string) => void;
  onAcceptSeriesOtt: (seriesId: string, dealId: string) => void;
  onCreateFranchiseFromSeries: (seriesId: string, name: string) => void;
  onLaunchFinaleMovie: (
    franchiseId: string,
    opts?: { title?: string; collaboratorId?: string; instantRelease?: boolean },
  ) => string | undefined;
  onLaunchFinaleSeason: (
    franchiseId: string,
    opts?: { title?: string; collaboratorId?: string },
  ) => string | undefined;
  onSeriesAction: (seriesId: string, action: 'renew' | 'cancel' | 'spinoff') => void;
  onRefreshScripts: (medium: 'Movie' | 'Series' | 'All') => void;
  onAiPitchScripts: (medium: 'Movie' | 'Series', genre?: Genre, customIdea?: string) => Promise<string | undefined>;
  onAiGenerateReview: (kind: 'movie' | 'series', id: string) => Promise<string | undefined>;
  selectedReportId: string | null;
  onSelectReportId: (id: string | null) => void;
  selectedSeriesReportId: string | null;
  onSelectSeriesReportId: (id: string | null) => void;
}) {
  const [subTab, setSubTab] = useState<'slate' | 'new-movie' | 'series' | 'franchises'>('slate');
  const [formError, setFormError] = useState<string | null>(null);
  const [finaleModal, setFinaleModal] = useState<{ franchiseId: string; mode: 'movie' | 'series' } | null>(null);
  const [finaleTitle, setFinaleTitle] = useState('');
  const [finaleCollabId, setFinaleCollabId] = useState('');
  const [finaleInstantRelease, setFinaleInstantRelease] = useState(true);
  const [finaleError, setFinaleError] = useState<string | null>(null);
  const [aiScriptBusy, setAiScriptBusy] = useState(false);
  const [aiScriptError, setAiScriptError] = useState<string | null>(null);
  const [aiSeed, setAiSeed] = useState('');
  const [aiReviewBusy, setAiReviewBusy] = useState(false);
  const [aiReviewError, setAiReviewError] = useState<string | null>(null);

  const movieScripts = useMemo(
    () => state.scripts.filter((s) => (s.medium ?? 'Movie') === 'Movie'),
    [state.scripts],
  );
  const seriesScripts = useMemo(
    () => state.scripts.filter((s) => s.medium === 'Series'),
    [state.scripts],
  );

  // Movie wizard state
  const firstScript = movieScripts[0] ?? state.scripts[0];
  const [scriptId, setScriptId] = useState(firstScript?.id ?? '');
  const selectedScript = useMemo(
    () => movieScripts.find((s) => s.id === scriptId) ?? movieScripts[0] ?? state.scripts[0],
    [scriptId, movieScripts, state.scripts],
  );
  const [title, setTitle] = useState(firstScript?.title ?? 'Untitled Film');
  const [genre, setGenre] = useState<Genre>(firstScript?.genre ?? 'Drama');
  const [logline, setLogline] = useState(firstScript?.logline ?? '');
  const [language, setLanguage] = useState(firstScript?.language ?? 'Hindi / English');
  const [runtime, setRuntime] = useState(firstScript?.runtime ?? 118);
  const [targetAudience, setTargetAudience] = useState<Movie['targetAudience']>(firstScript?.targetAudience ?? 'General');
  const [directorId, setDirectorId] = useState('d-neel');
  const [leadActorId, setLeadActorId] = useState('p-diya');
  const [supportingId, setSupportingId] = useState('');
  const [cinematographerId, setCinematographerId] = useState('cm-leena');
  const [composerId, setComposerId] = useState('c-nikhil');
  const [productionBudget, setProductionBudget] = useState(90000);
  const [marketingBudget, setMarketingBudget] = useState(30000);
  const [distribution, setDistribution] = useState<DistributionStrategy>('Theatrical + OTT');
  const [movieCollabId, setMovieCollabId] = useState('');

  // Series wizard state (full movie parity)
  const firstSeriesScript = seriesScripts[0];
  const [sScriptId, setSScriptId] = useState(firstSeriesScript?.id ?? '');
  const selectedSeriesScript = useMemo(
    () => seriesScripts.find((s) => s.id === sScriptId) ?? seriesScripts[0],
    [sScriptId, seriesScripts],
  );
  const [sTitle, setSTitle] = useState(firstSeriesScript?.title ?? 'Harbour Lights');
  const [sFormat, setSFormat] = useState<SeriesFormat>('Web Series');
  const [sGenre, setSGenre] = useState<Genre>(firstSeriesScript?.genre ?? 'Thriller');
  const [sLogline, setSLogline] = useState(
    firstSeriesScript?.logline ?? 'An investigative reporter tracks a missing ferry signal across coastal towns.',
  );
  const [sLanguage, setSLanguage] = useState(firstSeriesScript?.language ?? 'Hindi / English');
  const [sTargetAudience, setSTargetAudience] = useState<Movie['targetAudience']>(firstSeriesScript?.targetAudience ?? 'General');
  const [sPlatformId, setSPlatformId] = useState(state.platforms[3]?.id ?? state.platforms[0]?.id ?? '');
  const [sShowrunnerId, setSShowrunnerId] = useState(firstSeriesScript?.writerId ?? 'w-riya');
  const [sDirectorId, setSDirectorId] = useState('d-neel');
  const [sLeadActorId, setSLeadActorId] = useState('p-diya');
  const [sSupportingId, setSSupportingId] = useState('');
  const [sCinematographerId, setSCinematographerId] = useState('cm-leena');
  const [sComposerId, setSComposerId] = useState('c-nikhil');
  const [sEpCount, setSEpCount] = useState(6);
  const [sRuntime, setSRuntime] = useState(firstSeriesScript?.runtime ?? 42);
  const [sEpBudget, setSEpBudget] = useState(60000);
  const [sMarketingBudget, setSMarketingBudget] = useState(20000);
  const [sStrategy, setSStrategy] = useState<Series['releaseStrategy']>('Weekly');
  const [seriesCollabId, setSeriesCollabId] = useState('');
  const [seriesError, setSeriesError] = useState<string | null>(null);

  const actors = state.people.filter((p) => p.role === 'Actor' && p.availability !== 'Retired');
  const directors = state.people.filter((p) => p.role === 'Director' && p.availability !== 'Retired');
  const writers = state.people.filter((p) => p.role === 'Writer' && p.availability !== 'Retired');
  const dps = state.people.filter((p) => p.role === 'Cinematographer' && p.availability !== 'Retired');
  const composers = state.people.filter((p) => p.role === 'Composer' && p.availability !== 'Retired');
  const collabStudios = state.rivals.filter((r) => !r.ownedByPlayer);

  const movieCollab = useMemo(() => {
    const rival = collabStudios.find((r) => r.id === movieCollabId);
    return rival ? buildRivalCollaboration(rival, genre) : undefined;
  }, [collabStudios, movieCollabId, genre]);

  const seriesCollab = useMemo(() => {
    const rival = collabStudios.find((r) => r.id === seriesCollabId);
    return rival ? buildRivalCollaboration(rival, sGenre) : undefined;
  }, [collabStudios, seriesCollabId, sGenre]);

  const getTalentFee = (id: string) => {
    const p = state.people.find((x) => x.id === id);
    if (!p) return 0;
    return p.exclusiveContract ? Math.round(p.salary * 0.45) : p.salary;
  };

  const estimatedCastCost = [directorId, leadActorId, supportingId, cinematographerId, composerId]
    .filter(Boolean)
    .reduce((sum, id) => sum + getTalentFee(id), 0);
  const scriptCost = selectedScript?.cost ?? 0;
  const moviePartnerSavings = movieCollab
    ? Math.round((productionBudget + marketingBudget) * (movieCollab.costSharePct / 100))
    : 0;
  const totalRequired = productionBudget + marketingBudget - moviePartnerSavings + estimatedCastCost + scriptCost;

  const seriesCrewIds = Array.from(
    new Set([sShowrunnerId, sDirectorId, sLeadActorId, sSupportingId, sCinematographerId, sComposerId].filter(Boolean)),
  );
  const seriesCastCost = seriesCrewIds.reduce((sum, id) => sum + getTalentFee(id), 0);
  const seriesScriptCost = selectedSeriesScript?.cost ?? 0;
  const seriesPilotUpfront = sEpBudget * 2;
  const seriesPartnerSavings = seriesCollab
    ? Math.round((seriesPilotUpfront + sMarketingBudget) * (seriesCollab.costSharePct / 100))
    : 0;
  const seriesTotalRequired = seriesPilotUpfront + sMarketingBudget - seriesPartnerSavings + seriesCastCost + seriesScriptCost;

  const activeMovies = state.movies.filter((m) => m.stage !== 'Released');
  const releasedMovies = state.movies.filter((m) => m.stage === 'Released');
  const reportMovie = state.movies.find((m) => m.id === selectedReportId) ?? null;
  const reportSeries = state.series.find((s) => s.id === selectedSeriesReportId) ?? null;

  const handleSelectScript = (id: string) => {
    setScriptId(id);
    const s = movieScripts.find((x) => x.id === id);
    if (s) {
      setTitle(s.title);
      setGenre(s.genre);
      setLogline(s.logline);
      setLanguage(s.language);
      setRuntime(s.runtime);
      setTargetAudience(s.targetAudience);
      setProductionBudget(Math.min(Math.max(60000, Math.round(state.studio.cash * 0.32)), s.suggestedBudget));
      setMarketingBudget(Math.min(Math.max(20000, Math.round(state.studio.cash * 0.1)), Math.round(s.suggestedBudget * 0.25)));
    }
  };

  const handleSelectSeriesScript = (id: string) => {
    setSScriptId(id);
    const s = seriesScripts.find((x) => x.id === id);
    if (s) {
      setSTitle(s.title);
      setSGenre(s.genre);
      setSLogline(s.logline);
      setSLanguage(s.language);
      setSRuntime(s.runtime);
      setSTargetAudience(s.targetAudience);
      setSShowrunnerId(s.writerId);
      setSEpBudget(Math.min(Math.max(50000, Math.round(state.studio.cash * 0.18)), s.suggestedBudget));
      setSMarketingBudget(Math.min(Math.max(15000, Math.round(state.studio.cash * 0.08)), Math.round(s.suggestedBudget * 0.4)));
    }
  };

  const getOptionLabelFee = (p: (typeof state.people)[number]) =>
    formatINR(p.exclusiveContract ? Math.round(p.salary * 0.45) : p.salary);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F1EA]">Productions</h1>
          <p className="text-sm text-[#A5A095] mt-0.5">
            Develop movies, direct TV &amp; web series, license OTT rights, and expand franchises.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#16181E] border border-[#2A2E39] p-1">
          {[
            { id: 'slate', label: 'Slate' },
            { id: 'new-movie', label: 'New Movie' },
            { id: 'series', label: 'TV & Series' },
            { id: 'franchises', label: 'Franchises' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                subTab === tab.id ? 'bg-[#E5A93C] text-[#111216]' : 'text-[#CFC9BC] hover:text-[#F4F1EA]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* SLATE */}
      {subTab === 'slate' && (
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-semibold text-[#F4F1EA]">
                In Production ({activeMovies.length}/{state.studio.maxConcurrentProjects})
              </h2>
              <button
                type="button"
                onClick={() => setSubTab('new-movie')}
                className="rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#111216] hover:bg-[#F0B94F] whitespace-nowrap"
              >
                Greenlight Movie
              </button>
            </div>

            {activeMovies.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#343846] bg-[#16181E] p-8 text-center">
                <Film className="w-7 h-7 text-[#E5A93C] mx-auto mb-2" />
                <p className="text-sm text-[#CFC9BC] mb-3">No films currently shooting. Start a new feature film to begin earning box office revenue.</p>
                <button
                  type="button"
                  onClick={() => setSubTab('new-movie')}
                  className="rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#111216]"
                >
                  Open Movie Creator
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {activeMovies.map((m) => {
                  const pct = Math.min(100, Math.round((m.weeksElapsed / Math.max(1, m.totalWeeks)) * 100));
                  return (
                    <div key={m.id} className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4 space-y-3">
                      <div className="flex gap-4">
                        <MoviePoster movie={m} compact />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-lg font-semibold text-[#F4F1EA] truncate">{m.title}</h3>
                            <span className="text-xs font-mono text-[#E5A93C] shrink-0">{m.stage}</span>
                          </div>
                          <div className="text-xs text-[#A5A095] mt-0.5">
                            {m.genre} · {m.entryType === 'Finale' ? 'Grand Finale · ' : ''}{m.distribution} · {m.runtime}m
                            {m.collaboration ? ` · w/ ${m.collaboration.partnerName}` : ''}
                          </div>
                          <div className="text-xs text-[#CFC9BC] mt-2 line-clamp-2">{m.logline}</div>
                          <div className="mt-3 flex items-center gap-3 text-xs font-mono tabular-nums text-[#A5A095]">
                            <span>Budget {formatINR(m.productionBudget)}</span>
                            <span>Hype {m.hype}</span>
                            <span>W{m.weeksElapsed}/{m.totalWeeks}</span>
                          </div>
                        </div>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#242834] overflow-hidden">
                        <div className="h-full bg-[#E5A93C] transition-all" style={{ width: `${pct}%` }} />
                      </div>

                      {m.pendingDecision && (
                        <div className="rounded-lg border border-[#E5A93C]/40 bg-[#221D14] p-3 space-y-2">
                          <div className="text-xs font-medium text-[#F4F1EA]">{m.pendingDecision.prompt}</div>
                          <div className="grid grid-cols-1 gap-2">
                            {m.pendingDecision.options.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => onResolveDecision(m.id, opt.id)}
                                className="flex items-center justify-between gap-2 rounded-md border border-[#3B3322] bg-[#16181E] px-3 py-2 text-left text-xs hover:border-[#E5A93C] transition"
                              >
                                <div>
                                  <div className="font-medium text-[#F4F1EA]">{opt.label}</div>
                                  <div className="text-[#A5A095]">{opt.description}</div>
                                </div>
                                <span className="font-mono tabular-nums text-[#E5A93C] shrink-0">
                                  {opt.cost > 0 ? formatINR(opt.cost) : 'Free'}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {m.stage === 'Ready for Release' && (
                        <button
                          type="button"
                          onClick={() => onReleaseMovie(m.id)}
                          className="w-full rounded-lg bg-[#E5A93C] py-2.5 text-sm font-semibold text-[#111216] hover:bg-[#F0B94F] transition"
                        >
                          Premiere &amp; Release Movie
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#F4F1EA]">
              Released Filmography ({releasedMovies.length})
            </h2>
            {releasedMovies.length === 0 ? (
              <p className="text-sm text-[#A5A095]">Your released movies and full box-office reports will appear here.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {releasedMovies.map((m) => (
                  <div key={m.id} className="rounded-xl border border-[#2A2E39] bg-[#16181E] overflow-hidden flex flex-col">
                    <div className="p-4 flex gap-3.5">
                      <MoviePoster movie={m} compact />
                      <div className="flex-1 min-w-0">
                        <h3 className="font-display text-base font-semibold text-[#F4F1EA] truncate">{m.title}</h3>
                        <div className="text-xs text-[#E5A93C] mt-0.5">
                          {m.report?.verdict} · {m.releaseYear}
                        </div>
                        <div className="mt-2 space-y-1 text-xs font-mono tabular-nums text-[#CFC9BC]">
                          <div>WW Gross: {formatINR(m.report?.worldwideBoxOffice ?? 0)}</div>
                          <div className={(m.report?.netProfit ?? 0) >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                            Net: {formatINR(m.report?.netProfit ?? 0, { signed: true })}
                          </div>
                          <div>Critics: {m.report?.criticsRating}/100 · Aud {m.report?.audienceRating}/10</div>
                        </div>
                      </div>
                    </div>
                    <div className="mt-auto border-t border-[#242833] px-4 py-2.5 flex items-center justify-between gap-2">
                      <span className="text-xs text-[#A5A095]">
                        {m.ottSold ? `OTT: ${m.selectedOttDeal?.platformName}` : `${m.ottOffers?.length ?? 0} OTT offers`}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectReportId(m.id)}
                        className="text-xs font-medium text-[#E5A93C] hover:underline"
                      >
                        Full Report &amp; Deals
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* NEW MOVIE WIZARD */}
      {subTab === 'new-movie' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          <div className="xl:col-span-2 rounded-xl border border-[#2A2E39] bg-[#16181E] p-6 space-y-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">1. Choose a Script</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={aiScriptBusy}
                    onClick={async () => {
                      setAiScriptBusy(true);
                      setAiScriptError(null);
                      const msg = await onAiPitchScripts('Movie', genre, aiSeed.trim() || undefined);
                      setAiScriptBusy(false);
                      if (msg) setAiScriptError(msg);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5A93C]/60 bg-[#221D14] px-3 py-1.5 text-xs font-medium text-[#E5A93C] hover:bg-[#2E2618] disabled:opacity-50 transition whitespace-nowrap"
                  >
                    {aiScriptBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>AI Pitch Scripts</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRefreshScripts('Movie')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#3E4352] bg-[#12141A] px-3 py-1.5 text-xs font-medium text-[#CFC9BC] hover:border-[#E5A93C] hover:text-[#E5A93C] transition whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Pitch New Scripts</span>
                  </button>
                </div>
              </div>
              <div className="mt-2">
                <input
                  type="text"
                  value={aiSeed}
                  onChange={(e) => setAiSeed(e.target.value)}
                  placeholder="Optional AI story seed (e.g. noir heist inside a vintage cinema)"
                  className="w-full rounded-lg border border-[#2A2E39] bg-[#0F1014] px-3 py-1.5 text-xs text-[#F4F1EA] placeholder:text-[#78746C]"
                />
              </div>
              {aiScriptError && (
                <div className="mt-2 rounded-lg border border-red-500/40 bg-red-950/35 px-3 py-2 text-xs text-red-200">{aiScriptError}</div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                {movieScripts.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectScript(s.id)}
                    className={`text-left rounded-lg border p-3.5 transition ${
                      (selectedScript?.id ?? '') === s.id
                        ? 'border-[#E5A93C] bg-[#221D14]'
                        : 'border-[#2A2E39] bg-[#12141A] hover:border-[#3E4352]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-medium text-sm text-[#F4F1EA]">{s.title}</div>
                      <span className="font-mono tabular-nums text-xs text-[#E5A93C] shrink-0">{formatINR(s.cost)}</span>
                    </div>
                    <div className="text-[11px] text-[#A5A095] mt-0.5">
                      {s.aiGenerated ? 'AI · ' : ''}{s.genre} · {s.runtime}m · {s.entryType ?? 'Original'}
                    </div>
                    <p className="text-xs text-[#CFC9BC] mt-1.5 line-clamp-2">{s.logline}</p>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-[#9C968A]">
                      <span>Story {s.storyQuality}</span>
                      <span>Orig {s.originality}</span>
                      <span>Comm {s.commercialAppeal}</span>
                      <span>Depth {s.emotionalDepth}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="mov-title" className="text-xs text-[#CFC9BC]">Movie Title</label>
                  <button
                    type="button"
                    onClick={() => {
                      setTitle(randomMovieTitle(genre));
                      setLogline(randomLogline(genre, false));
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-[#E5A93C] hover:text-[#F0B94F]"
                  >
                    <Shuffle className="w-3 h-3" />
                    <span>Randomize</span>
                  </button>
                </div>
                <input
                  id="mov-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]"
                />
              </div>
              <div>
                <label htmlFor="mov-genre" className="block text-xs text-[#CFC9BC] mb-1">Genre</label>
                <select
                  id="mov-genre"
                  value={genre}
                  onChange={(e) => setGenre(e.target.value as Genre)}
                  className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]"
                >
                  {ALL_GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="mov-lang" className="block text-xs text-[#CFC9BC] mb-1">Language</label>
                <input
                  id="mov-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]"
                />
              </div>
              <div>
                <label htmlFor="mov-dist" className="block text-xs text-[#CFC9BC] mb-1">Distribution Strategy</label>
                <select
                  id="mov-dist"
                  value={distribution}
                  onChange={(e) => setDistribution(e.target.value as DistributionStrategy)}
                  className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]"
                >
                  {DISTRIBUTIONS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>

            <div>
              <h2 className="font-display text-xl font-semibold text-[#F4F1EA] mb-3">2. Hire Cast &amp; Crew</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="mov-dir" className="block text-xs text-[#CFC9BC] mb-1">Director</label>
                  <select id="mov-dir" value={directorId} onChange={(e) => setDirectorId(e.target.value)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                    {directors.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · Skill {p.ability} · {getOptionLabelFee(p)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mov-lead" className="block text-xs text-[#CFC9BC] mb-1">Lead Actor</label>
                  <select id="mov-lead" value={leadActorId} onChange={(e) => setLeadActorId(e.target.value)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                    {actors.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · Pop {p.popularity} · {getOptionLabelFee(p)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mov-sup" className="block text-xs text-[#CFC9BC] mb-1">Supporting Cast (optional)</label>
                  <select id="mov-sup" value={supportingId} onChange={(e) => setSupportingId(e.target.value)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                    <option value="">None (save budget)</option>
                    {actors.filter((a) => a.id !== leadActorId).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · Skill {p.ability} · {getOptionLabelFee(p)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mov-dp" className="block text-xs text-[#CFC9BC] mb-1">Cinematographer</label>
                  <select id="mov-dp" value={cinematographerId} onChange={(e) => setCinematographerId(e.target.value)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                    {dps.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · Skill {p.ability} · {getOptionLabelFee(p)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mov-comp" className="block text-xs text-[#CFC9BC] mb-1">Composer</label>
                  <select id="mov-comp" value={composerId} onChange={(e) => setComposerId(e.target.value)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                    {composers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · Skill {p.ability} · {getOptionLabelFee(p)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mov-aud" className="block text-xs text-[#CFC9BC] mb-1">Target Audience</label>
                  <select id="mov-aud" value={targetAudience} onChange={(e) => setTargetAudience(e.target.value as Movie['targetAudience'])} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                    {AUDIENCES.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#F4F1EA]">3. Budget &amp; Marketing</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="mov-budget" className="text-[#CFC9BC]">Production Budget</label>
                    <span className="font-mono tabular-nums text-[#E5A93C]">{formatINR(productionBudget)}</span>
                  </div>
                  <input
                    id="mov-budget"
                    type="range"
                    min={50000}
                    max={Math.max(250000, Math.round(state.studio.cash * 0.9))}
                    step={10000}
                    value={Math.min(productionBudget, Math.max(250000, Math.round(state.studio.cash * 0.9)))}
                    onChange={(e) => setProductionBudget(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="mov-mkt" className="text-[#CFC9BC]">Marketing Budget</label>
                    <span className="font-mono tabular-nums text-[#E5A93C]">{formatINR(marketingBudget)}</span>
                  </div>
                  <input
                    id="mov-mkt"
                    type="range"
                    min={15000}
                    max={Math.max(120000, Math.round(state.studio.cash * 0.5))}
                    step={5000}
                    value={Math.min(marketingBudget, Math.max(120000, Math.round(state.studio.cash * 0.5)))}
                    onChange={(e) => setMarketingBudget(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>
              {collabStudios.length > 0 && (
                <div>
                  <label htmlFor="mov-collab" className="inline-flex items-center gap-1.5 text-xs text-[#CFC9BC] mb-1">
                    <Handshake className="w-3.5 h-3.5 text-[#E5A93C]" />
                    <span>Studio Co-Production / Collaboration (optional)</span>
                  </label>
                  <select
                    id="mov-collab"
                    value={movieCollabId}
                    onChange={(e) => setMovieCollabId(e.target.value)}
                    className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]"
                  >
                    <option value="">Solo Studio Production (keep 100% revenue)</option>
                    {collabStudios.map((r) => {
                      const t = buildRivalCollaboration(r, genre);
                      return (
                        <option key={r.id} value={r.id}>
                          {r.name} · Funds {t.costSharePct}% budget · +{t.qualityBonus} qual / +{t.hypeBonus} hype · {t.revenueSharePct}% rev share
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
            </div>
          </div>

          <aside className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-5 space-y-4">
            <h3 className="font-display text-xl font-semibold text-[#F4F1EA]">Greenlight Sheet</h3>
            <div className="space-y-2 text-xs font-mono tabular-nums">
              <div className="flex justify-between text-[#CFC9BC]">
                <span>Script License</span><span>{formatINR(scriptCost)}</span>
              </div>
              <div className="flex justify-between text-[#CFC9BC]">
                <span>Cast &amp; Crew Fees</span><span>{formatINR(estimatedCastCost)}</span>
              </div>
              <div className="flex justify-between text-[#CFC9BC]">
                <span>Production Budget</span><span>{formatINR(productionBudget)}</span>
              </div>
              <div className="flex justify-between text-[#CFC9BC]">
                <span>Marketing Campaign</span><span>{formatINR(marketingBudget)}</span>
              </div>
              {movieCollab && (
                <div className="flex justify-between text-emerald-400">
                  <span>Co-Prod ({movieCollab.partnerName})</span>
                  <span>-{formatINR(moviePartnerSavings)}</span>
                </div>
              )}
              <div className="border-t border-[#2A2E39] pt-2 flex justify-between text-sm font-semibold text-[#F4F1EA]">
                <span>Total Required</span>
                <span className={totalRequired <= state.studio.cash ? 'text-[#E5A93C]' : 'text-red-400'}>
                  {formatINR(totalRequired)}
                </span>
              </div>
              <div className="flex justify-between text-[#A5A095]">
                <span>Available Studio Cash</span><span>{formatINR(state.studio.cash)}</span>
              </div>
              {movieCollab && (
                <div className="pt-1 text-[11px] font-sans text-[#A5A095]">
                  Perks: +{movieCollab.qualityBonus} quality, +{movieCollab.hypeBonus} hype · Partner takes {movieCollab.revenueSharePct}% of producer revenue.
                </div>
              )}
            </div>

            {formError && (
              <div className="rounded-lg border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
                {formError}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                const err = onCreateMovie({
                  title,
                  scriptId: selectedScript?.id ?? scriptId,
                  genre,
                  logline,
                  language,
                  runtime,
                  targetAudience,
                  writerId: selectedScript?.writerId ?? writers[0]?.id ?? 'w-riya',
                  directorId,
                  leadActorIds: [leadActorId],
                  supportingActorIds: supportingId ? [supportingId] : [],
                  cinematographerId,
                  composerId,
                  productionBudget,
                  marketingBudget,
                  distribution,
                  franchiseId: selectedScript?.franchiseId,
                  entryType: selectedScript?.entryType ?? 'Original',
                  collaboration: movieCollab,
                });
                if (err) {
                  setFormError(err);
                } else {
                  setFormError(null);
                  setMovieCollabId('');
                  setSubTab('slate');
                }
              }}
              className="w-full rounded-lg bg-[#E5A93C] py-3 text-sm font-semibold text-[#111216] hover:bg-[#F0B94F] transition"
            >
              Start Production
            </button>
          </aside>
        </div>
      )}

      {/* TV & SERIES (FULL MOVIE PARITY) */}
      {subTab === 'series' && (
        <div className="space-y-6">
          {/* Active & Past Series */}
          <section className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#F4F1EA]">
              Active &amp; Past Series ({state.series.length})
            </h2>
            {state.series.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#343846] bg-[#16181E] p-6 text-center">
                <Tv className="w-6 h-6 text-[#E5A93C] mx-auto mb-1.5" />
                <p className="text-sm text-[#CFC9BC]">
                  Pick a dynamic series script below, hire your writers’ room, cast, and crew, and launch your first show.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {state.series.map((s) => {
                  const inPrep =
                    (s.totalWeeks ?? 0) > 0 &&
                    s.stage &&
                    s.stage !== 'Released' &&
                    (s.weeksElapsed ?? 0) < (s.totalWeeks ?? 0);
                  const seasonEps = s.episodes.filter((e) => e.season === s.currentSeason);
                  const pct = inPrep
                    ? Math.min(100, Math.round(((s.weeksElapsed ?? 0) / Math.max(1, s.totalWeeks ?? 1)) * 100))
                    : Math.min(100, Math.round((seasonEps.length / Math.max(1, s.episodesPerSeason)) * 100));

                  return (
                    <div key={s.id} className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-5 space-y-4">
                      <div className="flex flex-col sm:flex-row gap-4">
                        <MoviePoster
                          movie={{
                            title: s.title,
                            genre: s.genre,
                            posterArt: s.posterArt ?? 'drama',
                            studioName: s.studioName ?? state.studio.name,
                          }}
                          compact
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <h3 className="font-display text-xl font-semibold text-[#F4F1EA]">{s.title}</h3>
                              <div className="text-xs text-[#A5A095]">
                                {s.format} · {s.genre} · {s.entryType === 'Finale' ? 'Grand Finale · ' : ''}{s.language ?? 'Hindi / English'} · {s.platformName} · S{s.currentSeason} ·{' '}
                                {inPrep ? s.stage : s.status}
                                {s.collaboration ? ` · w/ ${s.collaboration.partnerName}` : ''}
                              </div>
                            </div>
                            <div className="text-right font-mono tabular-nums text-xs">
                              <div className="text-[#E5A93C]">
                                {s.report ? `${s.report.verdict} · ` : ''}Avg {s.avgRating || '—'}/10
                              </div>
                              <div className="text-emerald-400">Rev {formatINR(s.totalRevenue)}</div>
                            </div>
                          </div>
                          <p className="text-xs text-[#CFC9BC] mt-1.5 line-clamp-2">{s.logline}</p>
                          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-[#9C968A]">
                            <span>Hype {s.hype}/100</span>
                            <span>{s.releaseStrategy}</span>
                            <span>{s.episodeRuntime}m × {s.episodesPerSeason} eps</span>
                            <span>Cost {formatINR(s.totalCost + (s.marketingBudget ?? 0))}</span>
                          </div>
                          <div className="mt-2.5 h-1.5 rounded-full bg-[#242834] overflow-hidden">
                            <div className="h-full bg-[#E5A93C] transition-all" style={{ width: `${pct}%` }} />
                          </div>
                          <div className="mt-1 flex justify-between text-[11px] font-mono tabular-nums text-[#8E8A80]">
                            <span>
                              {inPrep ? `Prep Week ${s.weeksElapsed ?? 0}/${s.totalWeeks ?? 0}` : `Episodes ${seasonEps.length}/${s.episodesPerSeason}`}
                            </span>
                            {s.ottSold && s.selectedOttDeal ? (
                              <span className="text-emerald-400 font-sans">Syndicated: {s.selectedOttDeal.platformName}</span>
                            ) : s.ottOffers?.length ? (
                              <span className="text-[#E5A93C] font-sans">{s.ottOffers.length} syndication bids</span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      {s.pendingDecision && (
                        <div className="rounded-lg border border-[#E5A93C]/40 bg-[#221D14] p-3 space-y-2">
                          <div className="text-xs font-medium text-[#F4F1EA]">{s.pendingDecision.prompt}</div>
                          <div className="grid grid-cols-1 gap-2">
                            {s.pendingDecision.options.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => onResolveSeriesDecision(s.id, opt.id)}
                                className="flex items-center justify-between gap-2 rounded-md border border-[#3B3322] bg-[#16181E] px-3 py-2 text-left text-xs hover:border-[#E5A93C] transition"
                              >
                                <div>
                                  <div className="font-medium text-[#F4F1EA]">{opt.label}</div>
                                  <div className="text-[#A5A095]">{opt.description}</div>
                                </div>
                                <span className="font-mono tabular-nums text-[#E5A93C] shrink-0">
                                  {opt.cost > 0 ? formatINR(opt.cost) : 'Free'}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {s.episodes.length > 0 && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-[#252833] text-[#8E8A80]">
                                <th className="py-1.5 pr-3">Ep</th>
                                <th className="py-1.5 pr-3">Title</th>
                                <th className="py-1.5 pr-3 text-right">Rating</th>
                                <th className="py-1.5 pr-3 text-right">Views</th>
                                <th className="py-1.5 pr-3 text-right">Retention</th>
                                <th className="py-1.5">Social Reaction</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#20232D] font-mono tabular-nums">
                              {s.episodes.slice(-8).map((ep) => (
                                <tr key={`${ep.season}-${ep.number}`}>
                                  <td className="py-1.5 pr-3 text-[#A5A095]">S{ep.season}E{ep.number}</td>
                                  <td className="py-1.5 pr-3 font-sans text-[#F4F1EA]">
                                    {ep.title}
                                    {ep.guestStarName ? (
                                      <span className="text-[#8E8A80] text-[11px]"> · Guest: {ep.guestStarName}</span>
                                    ) : null}
                                  </td>
                                  <td className="py-1.5 pr-3 text-right text-[#E5A93C]">{ep.rating.toFixed(1)}</td>
                                  <td className="py-1.5 pr-3 text-right">{ep.viewership.toFixed(2)}M</td>
                                  <td className="py-1.5 pr-3 text-right">{ep.retentionPct}%</td>
                                  <td className="py-1.5 font-sans text-[#A5A095]">{ep.socialReaction}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {s.report && (
                          <button
                            type="button"
                            onClick={() => onSelectSeriesReportId(s.id)}
                            className="rounded-md bg-[#E5A93C] px-3 py-1.5 text-xs font-semibold text-[#111216] hover:bg-[#F0B94F]"
                          >
                            Season Report &amp; Deals
                          </button>
                        )}
                        {s.status === 'On Break' && (
                          <button
                            type="button"
                            onClick={() => onSeriesAction(s.id, 'renew')}
                            className="rounded-md border border-[#E5A93C]/60 px-3 py-1.5 text-xs font-medium text-[#E5A93C] hover:bg-[#221D14]"
                          >
                            Renew Season {s.currentSeason + 1}
                          </button>
                        )}
                        {s.avgRating >= 7.0 && (
                          <button
                            type="button"
                            onClick={() => onSeriesAction(s.id, 'spinoff')}
                            className="rounded-md border border-[#E5A93C]/40 px-3 py-1.5 text-xs font-medium text-[#E5A93C]"
                          >
                            Order Spin-Off
                          </button>
                        )}
                        {s.status !== 'Cancelled' && (
                          <button
                            type="button"
                            onClick={() => onSeriesAction(s.id, 'cancel')}
                            className="rounded-md border border-[#3E4352] px-3 py-1.5 text-xs text-[#A5A095] hover:text-red-300"
                          >
                            Cancel Series
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Full Movie-Parity Series Creator Wizard */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
            <div className="xl:col-span-2 rounded-xl border border-[#2A2E39] bg-[#16181E] p-6 space-y-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">1. Choose a Series Script</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={aiScriptBusy}
                      onClick={async () => {
                        setAiScriptBusy(true);
                        setAiScriptError(null);
                        const msg = await onAiPitchScripts('Series', sGenre, aiSeed.trim() || undefined);
                        setAiScriptBusy(false);
                        if (msg) setAiScriptError(msg);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5A93C]/60 bg-[#221D14] px-3 py-1.5 text-xs font-medium text-[#E5A93C] hover:bg-[#2E2618] disabled:opacity-50 transition whitespace-nowrap"
                    >
                      {aiScriptBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      <span>AI Pitch Scripts</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRefreshScripts('Series')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#3E4352] bg-[#12141A] px-3 py-1.5 text-xs font-medium text-[#CFC9BC] hover:border-[#E5A93C] hover:text-[#E5A93C] transition whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Pitch New Scripts</span>
                    </button>
                  </div>
                </div>
                <div className="mt-2">
                  <input
                    type="text"
                    value={aiSeed}
                    onChange={(e) => setAiSeed(e.target.value)}
                    placeholder="Optional AI series concept seed (e.g. coastal detective anthology)"
                    className="w-full rounded-lg border border-[#2A2E39] bg-[#0F1014] px-3 py-1.5 text-xs text-[#F4F1EA] placeholder:text-[#78746C]"
                  />
                </div>
                {aiScriptError && (
                  <div className="mt-2 rounded-lg border border-red-500/40 bg-red-950/35 px-3 py-2 text-xs text-red-200">{aiScriptError}</div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                  {seriesScripts.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSelectSeriesScript(s.id)}
                      className={`text-left rounded-lg border p-3.5 transition ${
                        (selectedSeriesScript?.id ?? '') === s.id
                          ? 'border-[#E5A93C] bg-[#221D14]'
                          : 'border-[#2A2E39] bg-[#12141A] hover:border-[#3E4352]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-medium text-sm text-[#F4F1EA]">{s.title}</div>
                        <span className="font-mono tabular-nums text-xs text-[#E5A93C] shrink-0">{formatINR(s.cost)}</span>
                      </div>
                      <div className="text-[11px] text-[#A5A095] mt-0.5">
                        {s.aiGenerated ? 'AI · ' : ''}{s.genre} · {s.runtime}m/ep · {s.entryType ?? 'Original'}
                      </div>
                      <p className="text-xs text-[#CFC9BC] mt-1.5 line-clamp-2">{s.logline}</p>
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-[#9C968A]">
                        <span>Story {s.storyQuality}</span>
                        <span>Orig {s.originality}</span>
                        <span>Comm {s.commercialAppeal}</span>
                        <span>Depth {s.emotionalDepth}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="ser-title" className="text-xs text-[#CFC9BC]">Series Title</label>
                    <button
                      type="button"
                      onClick={() => {
                        setSTitle(randomSeriesTitle(sGenre, sFormat));
                        setSLogline(randomLogline(sGenre, true));
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-[#E5A93C] hover:text-[#F0B94F]"
                    >
                      <Shuffle className="w-3 h-3" />
                      <span>Randomize</span>
                    </button>
                  </div>
                  <input
                    id="ser-title"
                    value={sTitle}
                    onChange={(e) => setSTitle(e.target.value)}
                    className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]"
                  />
                </div>
                <div>
                  <label htmlFor="ser-format" className="block text-xs text-[#CFC9BC] mb-1">Format</label>
                  <select id="ser-format" value={sFormat} onChange={(e) => setSFormat(e.target.value as SeriesFormat)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                    {SERIES_FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="ser-genre" className="block text-xs text-[#CFC9BC] mb-1">Genre</label>
                  <select id="ser-genre" value={sGenre} onChange={(e) => setSGenre(e.target.value as Genre)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                    {ALL_GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="ser-lang" className="block text-xs text-[#CFC9BC] mb-1">Language</label>
                  <input id="ser-lang" value={sLanguage} onChange={(e) => setSLanguage(e.target.value)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]" />
                </div>
                <div>
                  <label htmlFor="ser-plat" className="block text-xs text-[#CFC9BC] mb-1">Platform / Broadcaster</label>
                  <select id="ser-plat" value={sPlatformId} onChange={(e) => setSPlatformId(e.target.value)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                    {state.platforms
                      .filter((p) => p.status !== 'Collapsed' && p.status !== 'Merged')
                      .map((p) => <option key={p.id} value={p.id}>{p.name} ({p.subscribers.toFixed(1)}M subs)</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="ser-aud" className="block text-xs text-[#CFC9BC] mb-1">Target Audience</label>
                  <select id="ser-aud" value={sTargetAudience} onChange={(e) => setSTargetAudience(e.target.value as Movie['targetAudience'])} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                    {AUDIENCES.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="ser-eps" className="block text-xs text-[#CFC9BC] mb-1">Episodes per Season</label>
                  <select id="ser-eps" value={sEpCount} onChange={(e) => setSEpCount(Number(e.target.value))} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                    {[4, 6, 8, 10, 12].map((n) => <option key={n} value={n}>{n} episodes</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="ser-strat" className="block text-xs text-[#CFC9BC] mb-1">Release Strategy</label>
                  <select id="ser-strat" value={sStrategy} onChange={(e) => setSStrategy(e.target.value as Series['releaseStrategy'])} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                    <option value="Weekly">Weekly</option>
                    <option value="Binge Drop">Binge Drop</option>
                    <option value="Split Season">Split Season</option>
                  </select>
                </div>
              </div>

              <div>
                <h2 className="font-display text-xl font-semibold text-[#F4F1EA] mb-3">2. Hire Writers’ Room, Cast &amp; Crew</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="ser-sr" className="block text-xs text-[#CFC9BC] mb-1">Showrunner / Lead Writer</label>
                    <select id="ser-sr" value={sShowrunnerId} onChange={(e) => setSShowrunnerId(e.target.value)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                      {writers.map((w) => (
                        <option key={w.id} value={w.id}>{w.name} · Skill {w.ability} · {getOptionLabelFee(w)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ser-dir" className="block text-xs text-[#CFC9BC] mb-1">Director</label>
                    <select id="ser-dir" value={sDirectorId} onChange={(e) => setSDirectorId(e.target.value)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                      {directors.map((d) => (
                        <option key={d.id} value={d.id}>{d.name} · Skill {d.ability} · {getOptionLabelFee(d)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ser-lead" className="block text-xs text-[#CFC9BC] mb-1">Lead Actor</label>
                    <select id="ser-lead" value={sLeadActorId} onChange={(e) => setSLeadActorId(e.target.value)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                      {actors.map((a) => (
                        <option key={a.id} value={a.id}>{a.name} · Pop {a.popularity} · {getOptionLabelFee(a)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ser-sup" className="block text-xs text-[#CFC9BC] mb-1">Supporting Cast (optional)</label>
                    <select id="ser-sup" value={sSupportingId} onChange={(e) => setSSupportingId(e.target.value)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                      <option value="">None (save budget)</option>
                      {actors.filter((a) => a.id !== sLeadActorId).map((a) => (
                        <option key={a.id} value={a.id}>{a.name} · Skill {a.ability} · {getOptionLabelFee(a)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ser-dp" className="block text-xs text-[#CFC9BC] mb-1">Cinematographer</label>
                    <select id="ser-dp" value={sCinematographerId} onChange={(e) => setSCinematographerId(e.target.value)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                      {dps.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} · Skill {p.ability} · {getOptionLabelFee(p)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ser-comp" className="block text-xs text-[#CFC9BC] mb-1">Composer</label>
                    <select id="ser-comp" value={sComposerId} onChange={(e) => setSComposerId(e.target.value)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                      {composers.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} · Skill {p.ability} · {getOptionLabelFee(p)}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h2 className="font-display text-xl font-semibold text-[#F4F1EA]">3. Episode Budget &amp; Marketing</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <label htmlFor="ser-bep" className="text-[#CFC9BC]">Budget / Episode</label>
                      <span className="font-mono tabular-nums text-[#E5A93C]">{formatINR(sEpBudget)}</span>
                    </div>
                    <input
                      id="ser-bep"
                      type="range"
                      min={40000}
                      max={Math.max(300000, Math.round(state.studio.cash * 0.4))}
                      step={10000}
                      value={Math.min(sEpBudget, Math.max(300000, Math.round(state.studio.cash * 0.4)))}
                      onChange={(e) => setSEpBudget(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <label htmlFor="ser-mkt" className="text-[#CFC9BC]">Marketing Campaign</label>
                      <span className="font-mono tabular-nums text-[#E5A93C]">{formatINR(sMarketingBudget)}</span>
                    </div>
                    <input
                      id="ser-mkt"
                      type="range"
                      min={10000}
                      max={Math.max(150000, Math.round(state.studio.cash * 0.4))}
                      step={5000}
                      value={Math.min(sMarketingBudget, Math.max(150000, Math.round(state.studio.cash * 0.4)))}
                      onChange={(e) => setSMarketingBudget(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                </div>
                {collabStudios.length > 0 && (
                  <div>
                    <label htmlFor="ser-collab" className="inline-flex items-center gap-1.5 text-xs text-[#CFC9BC] mb-1">
                      <Handshake className="w-3.5 h-3.5 text-[#E5A93C]" />
                      <span>Co-Production / Collaboration Partner (optional)</span>
                    </label>
                    <select
                      id="ser-collab"
                      value={seriesCollabId}
                      onChange={(e) => setSeriesCollabId(e.target.value)}
                      className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]"
                    >
                      <option value="">Solo Series Production (keep 100% revenue)</option>
                      {collabStudios.map((r) => {
                        const t = buildRivalCollaboration(r, sGenre);
                        return (
                          <option key={r.id} value={r.id}>
                            {r.name} · Funds {t.costSharePct}% pilot+mkt · +{t.qualityBonus} qual / +{t.hypeBonus} hype · {t.revenueSharePct}% rev share
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>
            </div>

            <aside className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-5 space-y-4">
              <h3 className="font-display text-xl font-semibold text-[#F4F1EA]">Series Greenlight Sheet</h3>
              <div className="space-y-2 text-xs font-mono tabular-nums">
                <div className="flex justify-between text-[#CFC9BC]">
                  <span>Script License</span><span>{formatINR(seriesScriptCost)}</span>
                </div>
                <div className="flex justify-between text-[#CFC9BC]">
                  <span>Cast &amp; Crew Fees</span><span>{formatINR(seriesCastCost)}</span>
                </div>
                <div className="flex justify-between text-[#CFC9BC]">
                  <span>Pilot Upfront (2 eps)</span><span>{formatINR(seriesPilotUpfront)}</span>
                </div>
                <div className="flex justify-between text-[#CFC9BC]">
                  <span>Marketing Campaign</span><span>{formatINR(sMarketingBudget)}</span>
                </div>
                {seriesCollab && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Co-Prod ({seriesCollab.partnerName})</span>
                    <span>-{formatINR(seriesPartnerSavings)}</span>
                  </div>
                )}
                <div className="border-t border-[#2A2E39] pt-2 flex justify-between text-sm font-semibold text-[#F4F1EA]">
                  <span>Total Required</span>
                  <span className={seriesTotalRequired <= state.studio.cash ? 'text-[#E5A93C]' : 'text-red-400'}>
                    {formatINR(seriesTotalRequired)}
                  </span>
                </div>
                <div className="flex justify-between text-[#A5A095]">
                  <span>Available Studio Cash</span><span>{formatINR(state.studio.cash)}</span>
                </div>
                {seriesCollab && (
                  <div className="pt-1 text-[11px] font-sans text-[#A5A095]">
                    Perks: +{seriesCollab.qualityBonus} quality, +{seriesCollab.hypeBonus} hype · Partner takes {seriesCollab.revenueSharePct}% of broadcast revenue.
                  </div>
                )}
              </div>

              {seriesError && (
                <div className="rounded-lg border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
                  {seriesError}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  const err = onCreateSeries({
                    title: sTitle,
                    format: sFormat,
                    genre: sGenre,
                    logline: sLogline,
                    showrunnerId: sShowrunnerId,
                    directorId: sDirectorId,
                    castIds: [sLeadActorId, ...(sSupportingId ? [sSupportingId] : [])],
                    platformId: sPlatformId,
                    releaseStrategy: sStrategy,
                    episodesPerSeason: sEpCount,
                    episodeRuntime: sRuntime,
                    budgetPerEpisode: sEpBudget,
                    scriptId: selectedSeriesScript?.id,
                    writerId: sShowrunnerId,
                    language: sLanguage,
                    targetAudience: sTargetAudience,
                    leadActorIds: [sLeadActorId],
                    supportingActorIds: sSupportingId ? [sSupportingId] : [],
                    cinematographerId: sCinematographerId,
                    composerId: sComposerId,
                    marketingBudget: sMarketingBudget,
                    franchiseId: selectedSeriesScript?.franchiseId,
                    entryType: selectedSeriesScript?.entryType ?? 'Original',
                    collaboration: seriesCollab,
                  });
                  setSeriesError(err ?? null);
                  if (!err) setSeriesCollabId('');
                }}
                className="w-full rounded-lg bg-[#E5A93C] py-3 text-sm font-semibold text-[#111216] hover:bg-[#F0B94F] transition"
              >
                Order Pilot &amp; Season 1
              </button>
            </aside>
          </div>
        </div>
      )}

      {/* FRANCHISES */}
      {subTab === 'franchises' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.franchises.length === 0 ? (
              <div className="md:col-span-2 rounded-xl border border-dashed border-[#343846] bg-[#16181E] p-8 text-center">
                <Sparkles className="w-7 h-7 text-[#E5A93C] mx-auto mb-2" />
                <p className="text-sm text-[#CFC9BC]">
                  Release a hit movie or wrap a hit series season, open its report, and launch a franchise universe to unlock sequels and spin-off scripts.
                </p>
              </div>
            ) : (
              state.franchises.map((f) => (
                <div key={f.id} className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-xl font-semibold text-[#F4F1EA]">{f.name}</h3>
                      {f.concluded && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#E5A93C] shrink-0">
                          <Crown className="w-3.5 h-3.5" /> Grand Finale Concluded
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#A5A095]">
                      {f.genre} · {f.movieIds.length} {f.movieIds.length === 1 ? 'film' : 'films'} · {f.seriesIds.length} series
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2 font-mono tabular-nums text-xs">
                      <div>
                        <div className="text-[#8E8A80]">Loyalty</div>
                        <div className="text-[#E5A93C] text-base">{f.audienceLoyalty}%</div>
                      </div>
                      <div>
                        <div className="text-[#8E8A80]">Fatigue</div>
                        <div className="text-[#F4F1EA] text-base">{f.fatigue}%</div>
                      </div>
                      <div>
                        <div className="text-[#8E8A80]">IP Value</div>
                        <div className="text-emerald-400 text-base">{formatINR(f.ipValue)}</div>
                      </div>
                    </div>
                  </div>
                  {!f.concluded ? (
                    <div className="flex flex-wrap gap-2 pt-3 border-t border-[#252833]">
                      <button
                        type="button"
                        onClick={() => {
                          setFinaleModal({ franchiseId: f.id, mode: 'movie' });
                          setFinaleTitle(`${f.name.replace(/\s+Universe$/i, '')}: The Final Chapter`);
                          setFinaleCollabId('');
                          setFinaleInstantRelease(true);
                          setFinaleError(null);
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#E5A93C] px-3 py-2 text-xs font-semibold text-[#111216] hover:bg-[#F0B94F] transition whitespace-nowrap"
                      >
                        <Film className="w-3.5 h-3.5" />
                        <span>Finale Movie (Max)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFinaleModal({ franchiseId: f.id, mode: 'series' });
                          setFinaleTitle(`${f.name.replace(/\s+Universe$/i, '')}: The Final Season`);
                          setFinaleCollabId('');
                          setFinaleError(null);
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5A93C]/60 bg-[#221D14] px-3 py-2 text-xs font-medium text-[#E5A93C] hover:bg-[#2E2618] transition whitespace-nowrap"
                      >
                        <Tv className="w-3.5 h-3.5" />
                        <span>Finale Season (Max)</span>
                      </button>
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-[#252833] text-xs text-[#A5A095]">
                      Grand Finale released with maxed script stats &amp; fatigue cleared to 0%.
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* POST-RELEASE BOX OFFICE REPORT & OTT BIDDING MODAL (MOVIES) */}
      {reportMovie && reportMovie.report && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
          <div className="w-full max-w-3xl rounded-xl border border-[#2E3240] bg-[#14161C] p-6 space-y-5 my-8 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <MoviePoster movie={reportMovie} compact />
                <div>
                  <div className="text-xs uppercase tracking-[0.16em] text-[#E5A93C]">
                    Box Office Report · {reportMovie.entryType === 'Finale' ? 'Grand Finale · ' : ''}{reportMovie.report.verdict}
                  </div>
                  <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#F4F1EA]">
                    {reportMovie.title}
                  </h2>
                  <p className="text-xs text-[#CFC9BC] mt-1">{reportMovie.report.buzzSummary}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close report"
                onClick={() => onSelectReportId(null)}
                className="rounded-lg border border-[#2E3240] p-2 text-[#A5A095] hover:text-[#F4F1EA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums text-xs">
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Opening Day</div>
                <div className="text-base text-[#F4F1EA] mt-0.5">{formatINR(reportMovie.report.openingDay)}</div>
              </div>
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Opening Weekend</div>
                <div className="text-base text-[#F4F1EA] mt-0.5">{formatINR(reportMovie.report.openingWeekend)}</div>
              </div>
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Domestic Gross</div>
                <div className="text-base text-[#F4F1EA] mt-0.5">{formatINR(reportMovie.report.domesticBoxOffice)}</div>
              </div>
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">International</div>
                <div className="text-base text-[#F4F1EA] mt-0.5">{formatINR(reportMovie.report.internationalBoxOffice)}</div>
              </div>
            </div>

            <div className="rounded-lg border border-[#2A2E39] bg-[#101217] p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#A5A095]">Worldwide Gross</span>
                <span className="text-[#F4F1EA]">{formatINR(reportMovie.report.worldwideBoxOffice)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A5A095]">Distributor Share</span>
                <span className="text-red-300">-{formatINR(reportMovie.report.distributorShare)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A5A095]">Producer Theatrical Revenue</span>
                <span className="text-[#E5A93C]">{formatINR(reportMovie.report.producerRevenue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A5A095]">OTT Licensing Revenue</span>
                <span className="text-emerald-400">+{formatINR(reportMovie.report.ottLicensingRevenue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A5A095]">Production + Cast + Mkt</span>
                <span className="text-[#CFC9BC]">
                  {formatINR(reportMovie.report.productionExpenses + reportMovie.report.marketingExpenses)}
                </span>
              </div>
              {(reportMovie.report.partnerSharePaid ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#A5A095]">
                    Partner Share ({reportMovie.collaboration?.partnerName ?? 'Co-Producer'})
                  </span>
                  <span className="text-red-300">-{formatINR(reportMovie.report.partnerSharePaid ?? 0)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#A5A095]">Corporate Tax Paid</span>
                <span className="text-red-300">-{formatINR(reportMovie.report.taxPaid)}</span>
              </div>
              <div className="flex justify-between sm:col-span-2 border-t border-[#262A36] pt-2 text-sm font-semibold">
                <span className="text-[#F4F1EA]">Final Net Profit / Loss</span>
                <span className={reportMovie.report.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                  {formatINR(reportMovie.report.netProfit, { signed: true })}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#CFC9BC]">
              <div className="flex flex-wrap items-center gap-4">
                <span>Critics Score: <strong className="font-mono text-[#E5A93C]">{reportMovie.report.criticsRating}/100</strong></span>
                <span>Audience Rating: <strong className="font-mono text-[#E5A93C]">{reportMovie.report.audienceRating}/10</strong></span>
                {reportMovie.report.awardsNominated.length > 0 && (
                  <span>Awards Buzz: <strong className="text-[#F4F1EA]">{reportMovie.report.awardsNominated.join(', ')}</strong></span>
                )}
              </div>
              {!reportMovie.report.aiReview && (
                <button
                  type="button"
                  disabled={aiReviewBusy}
                  onClick={async () => {
                    setAiReviewBusy(true);
                    setAiReviewError(null);
                    const msg = await onAiGenerateReview('movie', reportMovie.id);
                    setAiReviewBusy(false);
                    if (msg) setAiReviewError(msg);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5A93C]/50 bg-[#221D14] px-3 py-1.5 text-[11px] font-medium text-[#E5A93C] hover:bg-[#2E2618] disabled:opacity-50 whitespace-nowrap"
                >
                  {aiReviewBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                  <span>AI Critics Review</span>
                </button>
              )}
            </div>
            {aiReviewError && (
              <div className="rounded-lg border border-red-500/40 bg-red-950/35 px-3 py-2 text-xs text-red-200">{aiReviewError}</div>
            )}
            {reportMovie.report.aiReview && (
              <div className="rounded-lg border border-[#E5A93C]/35 bg-[#1B1812] p-3.5 space-y-1.5 text-xs">
                <div className="font-medium text-[#E5A93C]">{reportMovie.report.aiReview.headline}</div>
                <p className="text-[#F4F1EA] italic">“{reportMovie.report.aiReview.criticQuote}”</p>
                <p className="text-[#A5A095]">Audience pulse: “{reportMovie.report.aiReview.audienceQuote}”</p>
              </div>
            )}

            {reportMovie.ottOffers && reportMovie.ottOffers.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="font-display text-lg font-semibold text-[#F4F1EA]">
                  Streaming Rights Bidding Desk
                </h3>
                {reportMovie.ottSold ? (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>
                      Sold to <strong>{reportMovie.selectedOttDeal?.platformName}</strong> for{' '}
                      {formatINR(reportMovie.selectedOttDeal?.licenseFee ?? 0)} ({reportMovie.selectedOttDeal?.territory},{' '}
                      {reportMovie.selectedOttDeal?.exclusivityMonths} mo).
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {reportMovie.ottOffers.map((offer) => (
                      <div key={offer.id} className="rounded-lg border border-[#2A2E39] bg-[#181B22] p-3 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-medium text-[#F4F1EA]">{offer.platformName}</div>
                          <div className="text-[11px] text-[#A5A095]">
                            {offer.exclusive ? 'Exclusive' : 'Non-exclusive'} · {offer.territory} · {offer.releaseWindow}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onAcceptOtt(reportMovie.id, offer.id)}
                          className="rounded-md bg-[#E5A93C] px-3 py-1.5 text-xs font-semibold text-[#111216] hover:bg-[#F0B94F] font-mono tabular-nums shrink-0"
                        >
                          {formatINR(offer.licenseFee)}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#252833]">
              {!reportMovie.franchiseId && reportMovie.report.netProfit >= 0 ? (
                <button
                  type="button"
                  onClick={() => onCreateFranchise(reportMovie.id, `${reportMovie.title} Universe`)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E5A93C]/50 px-4 py-2 text-xs font-medium text-[#E5A93C] hover:bg-[#221D14]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Launch Sequel Franchise</span>
                </button>
              ) : (
                <span className="text-xs text-[#8E8A80]">
                  {reportMovie.entryType === 'Finale'
                    ? 'Grand Finale — franchise concluded!'
                    : reportMovie.franchiseId
                    ? 'Part of active cinematic franchise.'
                    : 'Profitable films unlock franchise sequel rights.'}
                </span>
              )}

              <button
                type="button"
                onClick={() => onSelectReportId(null)}
                className="rounded-lg bg-[#242834] px-5 py-2 text-xs font-medium text-[#F4F1EA] hover:bg-[#2E3342]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SEASON REPORT & SYNDICATION BIDDING MODAL (SERIES) */}
      {reportSeries && reportSeries.report && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
          <div className="w-full max-w-3xl rounded-xl border border-[#2E3240] bg-[#14161C] p-6 space-y-5 my-8 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <MoviePoster
                  movie={{
                    title: reportSeries.title,
                    genre: reportSeries.genre,
                    posterArt: reportSeries.posterArt ?? 'drama',
                    studioName: reportSeries.studioName ?? state.studio.name,
                  }}
                  compact
                />
                <div>
                  <div className="text-xs uppercase tracking-[0.16em] text-[#E5A93C]">
                    Season {reportSeries.currentSeason} Report · {reportSeries.entryType === 'Finale' ? 'Grand Finale · ' : ''}{reportSeries.report.verdict}
                  </div>
                  <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#F4F1EA]">
                    {reportSeries.title}
                  </h2>
                  <p className="text-xs text-[#CFC9BC] mt-1">{reportSeries.report.buzzSummary}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close series report"
                onClick={() => onSelectSeriesReportId(null)}
                className="rounded-lg border border-[#2E3240] p-2 text-[#A5A095] hover:text-[#F4F1EA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums text-xs">
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Peak Viewers</div>
                <div className="text-base text-[#F4F1EA] mt-0.5">{reportSeries.report.peakViewership.toFixed(2)}M</div>
              </div>
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Avg Viewers</div>
                <div className="text-base text-[#F4F1EA] mt-0.5">{reportSeries.report.avgViewership.toFixed(2)}M</div>
              </div>
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Total Views</div>
                <div className="text-base text-[#F4F1EA] mt-0.5">{reportSeries.report.totalViews.toFixed(2)}M</div>
              </div>
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Avg Retention</div>
                <div className="text-base text-[#F4F1EA] mt-0.5">{reportSeries.report.avgRetention}%</div>
              </div>
            </div>

            <div className="rounded-lg border border-[#2A2E39] bg-[#101217] p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#A5A095]">Platform Broadcast Revenue</span>
                <span className="text-[#E5A93C]">{formatINR(reportSeries.report.platformRevenue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A5A095]">Syndication / OTT Licensing</span>
                <span className="text-emerald-400">+{formatINR(reportSeries.report.ottLicensingRevenue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A5A095]">Production + Cast + Mkt</span>
                <span className="text-[#CFC9BC]">
                  {formatINR(reportSeries.report.productionExpenses + reportSeries.report.marketingExpenses)}
                </span>
              </div>
              {(reportSeries.report.partnerSharePaid ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#A5A095]">
                    Partner Share ({reportSeries.collaboration?.partnerName ?? 'Co-Producer'})
                  </span>
                  <span className="text-red-300">-{formatINR(reportSeries.report.partnerSharePaid ?? 0)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#A5A095]">Corporate Tax Paid</span>
                <span className="text-red-300">-{formatINR(reportSeries.report.taxPaid)}</span>
              </div>
              <div className="flex justify-between sm:col-span-2 border-t border-[#262A36] pt-2 text-sm font-semibold">
                <span className="text-[#F4F1EA]">Final Net Profit / Loss</span>
                <span className={reportSeries.report.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                  {formatINR(reportSeries.report.netProfit, { signed: true })}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#CFC9BC]">
              <div className="flex flex-wrap items-center gap-4">
                <span>Critics Score: <strong className="font-mono text-[#E5A93C]">{reportSeries.report.criticsRating}/100</strong></span>
                <span>Audience Rating: <strong className="font-mono text-[#E5A93C]">{reportSeries.report.audienceRating}/10</strong></span>
                {reportSeries.report.awardsNominated.length > 0 && (
                  <span>Awards Buzz: <strong className="text-[#F4F1EA]">{reportSeries.report.awardsNominated.join(', ')}</strong></span>
                )}
              </div>
              {!reportSeries.report.aiReview && (
                <button
                  type="button"
                  disabled={aiReviewBusy}
                  onClick={async () => {
                    setAiReviewBusy(true);
                    setAiReviewError(null);
                    const msg = await onAiGenerateReview('series', reportSeries.id);
                    setAiReviewBusy(false);
                    if (msg) setAiReviewError(msg);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5A93C]/50 bg-[#221D14] px-3 py-1.5 text-[11px] font-medium text-[#E5A93C] hover:bg-[#2E2618] disabled:opacity-50 whitespace-nowrap"
                >
                  {aiReviewBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                  <span>AI Critics Review</span>
                </button>
              )}
            </div>
            {aiReviewError && (
              <div className="rounded-lg border border-red-500/40 bg-red-950/35 px-3 py-2 text-xs text-red-200">{aiReviewError}</div>
            )}
            {reportSeries.report.aiReview && (
              <div className="rounded-lg border border-[#E5A93C]/35 bg-[#1B1812] p-3.5 space-y-1.5 text-xs">
                <div className="font-medium text-[#E5A93C]">{reportSeries.report.aiReview.headline}</div>
                <p className="text-[#F4F1EA] italic">“{reportSeries.report.aiReview.criticQuote}”</p>
                <p className="text-[#A5A095]">Audience pulse: “{reportSeries.report.aiReview.audienceQuote}”</p>
              </div>
            )}

            {reportSeries.ottOffers && reportSeries.ottOffers.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="font-display text-lg font-semibold text-[#F4F1EA]">
                  Global Syndication &amp; Licensing Bids
                </h3>
                {reportSeries.ottSold ? (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>
                      Licensed to <strong>{reportSeries.selectedOttDeal?.platformName}</strong> for{' '}
                      {formatINR(reportSeries.selectedOttDeal?.licenseFee ?? 0)} ({reportSeries.selectedOttDeal?.territory},{' '}
                      {reportSeries.selectedOttDeal?.exclusivityMonths} mo).
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {reportSeries.ottOffers.map((offer) => (
                      <div key={offer.id} className="rounded-lg border border-[#2A2E39] bg-[#181B22] p-3 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-medium text-[#F4F1EA]">{offer.platformName}</div>
                          <div className="text-[11px] text-[#A5A095]">
                            {offer.exclusive ? 'Exclusive' : 'Non-exclusive'} · {offer.territory} · {offer.releaseWindow}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onAcceptSeriesOtt(reportSeries.id, offer.id)}
                          className="rounded-md bg-[#E5A93C] px-3 py-1.5 text-xs font-semibold text-[#111216] hover:bg-[#F0B94F] font-mono tabular-nums shrink-0"
                        >
                          {formatINR(offer.licenseFee)}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#252833]">
              {!reportSeries.franchiseId && (reportSeries.report.netProfit >= 0 || reportSeries.report.criticsRating >= 72) ? (
                <button
                  type="button"
                  onClick={() => onCreateFranchiseFromSeries(reportSeries.id, `${reportSeries.title} Universe`)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E5A93C]/50 px-4 py-2 text-xs font-medium text-[#E5A93C] hover:bg-[#221D14]"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Launch Spin-Off Franchise</span>
                </button>
              ) : (
                <span className="text-xs text-[#8E8A80]">
                  {reportSeries.entryType === 'Finale'
                    ? 'Grand Finale — franchise concluded!'
                    : reportSeries.franchiseId
                    ? 'Part of active series franchise.'
                    : 'Strong seasons unlock spin-off franchise universes.'}
                </span>
              )}

              <button
                type="button"
                onClick={() => onSelectSeriesReportId(null)}
                className="rounded-lg bg-[#242834] px-5 py-2 text-xs font-medium text-[#F4F1EA] hover:bg-[#2E3342]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
      {/* LAUNCH FRANCHISE GRAND FINALE MODAL */}
      {finaleModal && (() => {
        const fran = state.franchises.find((x) => x.id === finaleModal.franchiseId);
        if (!fran) return null;
        const selectedRival = collabStudios.find((r) => r.id === finaleCollabId);
        const collabTerms = selectedRival ? buildRivalCollaboration(selectedRival, fran.genre) : undefined;
        const grossBudget = Math.floor(
          state.studio.cash / Math.max(0.5, 1 - (collabTerms ? collabTerms.costSharePct / 100 : 0)),
        );
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="w-full max-w-lg rounded-xl border border-[#E5A93C]/50 bg-[#14161C] p-6 space-y-5 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] text-[#E5A93C]">
                    <Crown className="w-3.5 h-3.5" />
                    <span>{finaleModal.mode === 'movie' ? 'Grand Finale Movie' : 'Grand Finale Season'}</span>
                  </div>
                  <h2 className="font-display text-2xl font-semibold text-[#F4F1EA] mt-1">{fran.name}</h2>
                </div>
                <button
                  type="button"
                  aria-label="Close finale modal"
                  onClick={() => setFinaleModal(null)}
                  className="rounded-lg border border-[#2E3240] p-2 text-[#A5A095] hover:text-[#F4F1EA]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center rounded-lg bg-[#101217] border border-[#2A2E39] p-3 font-mono tabular-nums text-xs">
                <div><div className="text-[#8E8A80]">Story</div><div className="text-[#E5A93C] text-base">100</div></div>
                <div><div className="text-[#8E8A80]">Orig</div><div className="text-[#E5A93C] text-base">100</div></div>
                <div><div className="text-[#8E8A80]">Comm</div><div className="text-[#E5A93C] text-base">100</div></div>
                <div><div className="text-[#8E8A80]">Depth</div><div className="text-[#E5A93C] text-base">100</div></div>
              </div>

              <div className="space-y-3">
                <div>
                  <label htmlFor="finale-title" className="block text-xs text-[#CFC9BC] mb-1">Finale Title</label>
                  <input
                    id="finale-title"
                    value={finaleTitle}
                    onChange={(e) => setFinaleTitle(e.target.value)}
                    className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]"
                  />
                </div>

                {collabStudios.length > 0 && (
                  <div>
                    <label htmlFor="finale-collab" className="block text-xs text-[#CFC9BC] mb-1">Optional Rival Studio Collaboration</label>
                    <select
                      id="finale-collab"
                      value={finaleCollabId}
                      onChange={(e) => setFinaleCollabId(e.target.value)}
                      className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]"
                    >
                      <option value="">Solo Grand Finale (no partner share)</option>
                      {collabStudios.map((r) => {
                        const t = buildRivalCollaboration(r, fran.genre);
                        return (
                          <option key={r.id} value={r.id}>
                            {r.name} · +{t.costSharePct}% extra scale · +{t.qualityBonus} qual · {t.revenueSharePct}% rev share
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}

                {finaleModal.mode === 'movie' && (
                  <label className="inline-flex items-center gap-2 text-xs text-[#CFC9BC]">
                    <input
                      type="checkbox"
                      checked={finaleInstantRelease}
                      onChange={(e) => setFinaleInstantRelease(e.target.checked)}
                    />
                    <span>Release Finale Movie Immediately (Instant Premiere)</span>
                  </label>
                )}

                <div className="rounded-lg bg-[#1A1D26] p-3 text-xs font-mono tabular-nums space-y-1">
                  <div className="flex justify-between">
                    <span className="font-sans text-[#A5A095]">Max Studio Capital Deployed</span>
                    <span className="text-[#F4F1EA]">{formatINR(state.studio.cash)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans text-[#A5A095]">Effective Production Scale</span>
                    <span className="text-emerald-400">{formatINR(grossBudget)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans text-[#A5A095]">Opening Hype</span>
                    <span className="text-[#E5A93C]">100/100</span>
                  </div>
                </div>
              </div>

              {finaleError && (
                <div className="rounded-lg border border-red-500/40 bg-red-950/35 p-2.5 text-xs text-red-200">{finaleError}</div>
              )}

              <div className="flex justify-end gap-2.5 pt-2 border-t border-[#252833]">
                <button
                  type="button"
                  onClick={() => setFinaleModal(null)}
                  className="rounded-lg border border-[#3E4352] px-4 py-2 text-xs text-[#CFC9BC] hover:text-[#F4F1EA]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const err =
                      finaleModal.mode === 'movie'
                        ? onLaunchFinaleMovie(fran.id, {
                            title: finaleTitle,
                            collaboratorId: finaleCollabId || undefined,
                            instantRelease: finaleInstantRelease,
                          })
                        : onLaunchFinaleSeason(fran.id, {
                            title: finaleTitle,
                            collaboratorId: finaleCollabId || undefined,
                          });
                    if (err) {
                      setFinaleError(err);
                    } else {
                      setFinaleError(null);
                      setFinaleModal(null);
                      setSubTab(finaleModal.mode === 'movie' ? 'slate' : 'series');
                    }
                  }}
                  className="rounded-lg bg-[#E5A93C] px-5 py-2 text-xs font-semibold text-[#111216] hover:bg-[#F0B94F]"
                >
                  {finaleModal.mode === 'movie'
                    ? finaleInstantRelease
                      ? 'Premiere Finale Movie'
                      : 'Greenlight Finale Movie'
                    : 'Launch Finale Season'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

