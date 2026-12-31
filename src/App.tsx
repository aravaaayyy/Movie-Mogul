/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import {
  Award,
  Building2,
  Calendar,
  Clapperboard,
  Film,
  Home,
  Menu,
  Newspaper,
  Save,
  Share2,
  Tv,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AcquisitionType, GameState, NavSection, PressConference, ResponseTone, SocialNetwork } from './sim/types';
import { createInitialGameState } from './sim/seed';
import { loadGameState, saveGameState } from './sim/save';
import {
  acceptOttDeal,
  acceptSeriesOttDeal,
  acquireRivalCompany,
  advanceWeeks,
  answerPressQuestion,
  applyAiIndustryPulse,
  applyAiPressAnswer,
  applyAiReview,
  applyAiScripts,
  bondWithPerson,
  borrowOrRepayLoan,
  buyLifestyleAsset,
  createFranchiseFromMovie,
  createFranchiseFromSeries,
  hireExclusiveContract,
  launchAwardCampaign,
  launchFranchiseFinaleMovie,
  launchFranchiseFinaleSeason,
  manageOwnedPlatform,
  nurtureRelationship,
  openNegotiation,
  publishSocialPost,
  purchaseStudioUpgrade,
  refreshInfluencerPool,
  refreshScriptMarket,
  releaseMovie,
  renewOrCancelSeries,
  resolveProductionDecision,
  resolveSeriesDecision,
  retireToNextGeneration,
  scoutInfluencerAsActor,
  startAiPressConference,
  startNewMovie,
  startNewSeries,
  startPressConference,
  submitNegotiationOffer,
  trainInfluencerActing,
  trainPlayerSkill,
  transferPersonalStudio,
} from './sim/engine';
import {
  requestAiIndustryPulse,
  requestAiPressQuestions,
  requestAiPressReaction,
  requestAiReview,
  requestAiScripts,
} from './sim/aiClient';
import { formatINR, formatWeekLabel } from './sim/format';
import { TitleScreen } from './components/TitleScreen';
import { HomeView } from './components/HomeView';
import { ProductionsView } from './components/ProductionsView';
import { PeopleView } from './components/PeopleView';
import { StudioView } from './components/StudioView';
import { StreamingView } from './components/StreamingView';
import { PressView, SocialView } from './components/SocialPressView';
import { AwardsView, FinanceView, LifestyleView } from './components/LifestyleAwardsFinanceView';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'productions', label: 'Productions', icon: Clapperboard },
  { id: 'people', label: 'People', icon: Users },
  { id: 'studio', label: 'Studio', icon: Building2 },
  { id: 'streaming', label: 'Streaming', icon: Tv },
  { id: 'social', label: 'Social Media', icon: Share2 },
  { id: 'press', label: 'News & Press', icon: Newspaper },
  { id: 'awards', label: 'Awards', icon: Award },
  { id: 'lifestyle', label: 'Lifestyle', icon: UserCheck },
  { id: 'finance', label: 'Finance', icon: Wallet },
];

export default function App() {
  const [state, setState] = useState<GameState>(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const loaded = loadGameState();
    if (autostart) {
      if (loaded) return { ...loaded, started: true };
      const fresh = createInitialGameState();
      return { ...fresh, started: true };
    }
    return loaded ? { ...loaded, started: false } : createInitialGameState();
  });
  const [activeTab, setActiveTab] = useState<NavSection>('home');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [selectedSeriesReportId, setSelectedSeriesReportId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Sync game state attribute for verification & keyboard hygiene
  useEffect(() => {
    document.body.dataset.state = state.started ? 'playing' : 'title';
  }, [state.started]);

  // Autosave whenever started state updates
  useEffect(() => {
    if (state.started) {
      saveGameState(state);
    }
  }, [state]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  const handleStartNew = (playerName: string, studioName: string, bg: GameState['player']['background']) => {
    const fresh = { ...createInitialGameState(playerName, studioName, bg), started: true };
    setState(fresh);
    saveGameState(fresh);
    setActiveTab('home');
    showToast(`Founded ${studioName}!`);
  };

  const handleContinue = () => {
    const loaded = loadGameState();
    if (loaded) {
      setState({ ...loaded, started: true });
      setActiveTab('home');
    } else {
      const fresh = { ...createInitialGameState(), started: true };
      setState(fresh);
    }
  };

  const handleReleaseMovie = (movieId: string) => {
    setState((cur) => releaseMovie(cur, movieId));
    setActiveTab('productions');
    setSelectedReportId(movieId);
  };

  const handleAiPitchScripts = async (
    medium: 'Movie' | 'Series',
    genre?: GameState['movies'][number]['genre'],
    customIdea?: string,
  ): Promise<string | undefined> => {
    try {
      const hotTrends = [...state.genreTrends]
        .sort((a, b) => b.demand - a.demand)
        .slice(0, 3)
        .map((t) => t.genre);
      const scale = state.studio.cash >= 2_50_00_000 ? 'blockbuster' : state.studio.cash >= 40_00_000 ? 'mid' : 'indie';
      const pitches = await requestAiScripts({
        medium,
        genre,
        scale,
        studioName: state.studio.name,
        hotTrends,
        customIdea,
      });
      setState((cur) => applyAiScripts(cur, pitches, medium));
      showToast(`AI pitched ${pitches.length} fresh ${medium.toLowerCase()} scripts!`);
      return undefined;
    } catch (err) {
      return err instanceof Error ? err.message : 'Failed to pitch AI scripts.';
    }
  };

  const handleAiGenerateReview = async (kind: 'movie' | 'series', id: string): Promise<string | undefined> => {
    const item = kind === 'movie'
      ? state.movies.find((m) => m.id === id)
      : state.series.find((s) => s.id === id);
    if (!item || !item.report) return 'Report not ready.';
    try {
      const review = await requestAiReview({
        kind,
        title: item.title,
        genre: item.genre,
        verdict: item.report.verdict,
        logline: item.logline,
        criticsRating: item.report.criticsRating,
        audienceRating: item.report.audienceRating,
        entryType: item.entryType,
      });
      setState((cur) => applyAiReview(cur, kind, id, review));
      showToast('AI critics review published!');
      return undefined;
    } catch (err) {
      return err instanceof Error ? err.message : 'Failed to generate AI review.';
    }
  };

  const handleAiIndustryPulse = async (): Promise<string | undefined> => {
    try {
      const topPlatforms = state.platforms
        .filter((p) => p.status !== 'Collapsed')
        .sort((a, b) => b.subscribers - a.subscribers)
        .slice(0, 4)
        .map((p) => p.name);
      const actors = state.people
        .filter((p) => p.role === 'Actor' && p.availability !== 'Retired')
        .sort((a, b) => b.popularity - a.popularity)
        .slice(0, 4)
        .map((p) => p.name);
      const hotGenre = [...state.genreTrends].sort((a, b) => b.demand - a.demand)[0]?.genre;
      const recentTitle = state.movies[0]?.title ?? state.series[0]?.title;
      const pulse = await requestAiIndustryPulse({
        studioName: state.studio.name,
        playerName: state.player.name,
        year: state.year,
        platforms: topPlatforms,
        actors,
        recentTitle,
        hotGenre,
      });
      setState((cur) => applyAiIndustryPulse(cur, pulse));
      showToast('AI industry pulse refreshed!');
      return undefined;
    } catch (err) {
      return err instanceof Error ? err.message : 'Failed to refresh AI pulse.';
    }
  };

  const handleStartAiConference = async (
    topic: PressConference['topic'],
    subjectTitle: string,
    movieId?: string,
    seriesId?: string,
  ): Promise<string | undefined> => {
    try {
      const topPlatform = [...state.platforms]
        .filter((p) => p.status !== 'Collapsed')
        .sort((a, b) => b.subscribers - a.subscribers)[0]?.name;
      const qs = await requestAiPressQuestions({
        topic,
        subjectTitle,
        studioName: state.studio.name,
        playerName: state.player.name,
        studioReputation: state.studio.reputation,
        recentHeadline: state.news[0]?.headline,
        topPlatform,
      });
      setState((cur) => startAiPressConference(cur, topic, subjectTitle, qs, movieId, seriesId));
      showToast('Live AI press conference started!');
      return undefined;
    } catch (err) {
      return err instanceof Error ? err.message : 'Failed to launch AI press room.';
    }
  };

  const handleAnswerAiQuestion = async (tone: ResponseTone, customQuote?: string): Promise<string | undefined> => {
    const pc = state.activePressConference;
    if (!pc || pc.completed) return undefined;
    const q = pc.questions[pc.currentIndex];
    try {
      const res = await requestAiPressReaction({
        journalistName: q.journalistName,
        outlet: q.outlet,
        personality: q.personality,
        question: q.question,
        subjectTitle: pc.subjectTitle,
        tone,
        customQuote,
      });
      setState((cur) =>
        applyAiPressAnswer(cur, tone, res.reaction, res.headline, res.reputationDelta, res.sentimentDelta, res.hypeDelta),
      );
      return undefined;
    } catch (err) {
      return err instanceof Error ? err.message : 'Failed to get journalist reaction.';
    }
  };

  if (!state.started) {
    return <TitleScreen onStartNew={handleStartNew} onContinue={handleContinue} />;
  }

  return (
    <div className="min-h-screen bg-[#0F1014] text-[#F4F1EA] flex flex-col lg:flex-row">
      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-60 shrink-0 flex flex-col border-r border-[#242834] bg-[#12141A] transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-[#20232E]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Film className="w-5 h-5 text-[#E5A93C] shrink-0" />
            <span className="font-display text-xl font-semibold tracking-wide text-[#F4F1EA] truncate">
              Movie Mogul
            </span>
          </div>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden text-[#A5A095] hover:text-[#F4F1EA]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav aria-label="Primary game sections" className="flex-1 overflow-y-auto px-3 py-4 space-y-1 scrollbar-thin">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-[#221D14] text-[#E5A93C]'
                    : 'text-[#BDB8AC] hover:bg-[#1A1D26] hover:text-[#F4F1EA]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#20232E] p-4 space-y-2.5">
          <div className="text-xs">
            <div className="font-medium text-[#F4F1EA] truncate">{state.studio.name}</div>
            <div className="text-[#8E8A80] truncate">{state.player.name} · Fame {state.player.fame}</div>
          </div>
          <button
            type="button"
            onClick={() => setState((cur) => ({ ...cur, started: false }))}
            className="w-full rounded-lg border border-[#2E3240] py-1.5 text-xs text-[#A5A095] hover:text-[#F4F1EA] hover:border-[#3E4352]"
          >
            Main Menu
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Status & Time Bar */}
        <header className="sticky top-0 z-30 border-b border-[#242834] bg-[#12141A] px-3 sm:px-4 lg:px-8 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-lg border border-[#2E3240] p-1.5 text-[#CFC9BC] shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-mono tabular-nums text-[#F4F1EA] whitespace-nowrap truncate">
              <Calendar className="w-3.5 h-3.5 text-[#E5A93C] shrink-0 hidden sm:block" />
              <span>{formatWeekLabel(state.week, state.year)}</span>
            </div>
            <div className="hidden md:flex items-center gap-4 text-xs font-mono tabular-nums text-[#A5A095] pl-3 border-l border-[#262A36]">
              <span>Studio <strong className="text-[#F4F1EA]">{formatINR(state.studio.cash)}</strong></span>
              <span>Personal <strong className="text-[#E5A93C]">{formatINR(state.player.personalCash)}</strong></span>
              <span>Rep <strong className="text-[#F4F1EA]">{state.player.reputation}</strong></span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setState((cur) => advanceWeeks(cur, 1));
                showToast('Advanced 1 week');
              }}
              className="rounded-lg border border-[#323646] bg-[#1A1D26] px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium text-[#F4F1EA] hover:border-[#E5A93C] whitespace-nowrap"
            >
              +1 Wk
            </button>
            <button
              type="button"
              onClick={() => {
                setState((cur) => advanceWeeks(cur, 4));
                showToast('Advanced 1 month');
              }}
              className="rounded-lg bg-[#E5A93C] px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-[#111216] hover:bg-[#F0B94F] whitespace-nowrap"
            >
              +1 Mo
            </button>
            <button
              type="button"
              aria-label="Save career"
              onClick={() => {
                saveGameState(state);
                showToast('Career saved locally');
              }}
              className="rounded-lg border border-[#323646] p-1.5 text-[#CFC9BC] hover:border-[#E5A93C]"
            >
              <Save className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Active Notification Toast */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 rounded-lg border border-[#E5A93C]/50 bg-[#1B1812] px-4 py-2.5 text-xs font-medium text-[#F4F1EA] shadow-xl">
            {toast}
          </div>
        )}

        {/* Active Section */}
        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'home' && (
            <HomeView
              state={state}
              onNavigate={setActiveTab}
              onAdvance={(w) => {
                setState((cur) => advanceWeeks(cur, w));
                showToast(`Advanced ${w} weeks`);
              }}
              onQuickRelease={handleReleaseMovie}
              onOpenPress={() => setActiveTab('press')}
            />
          )}

          {activeTab === 'productions' && (
            <ProductionsView
              state={state}
              selectedReportId={selectedReportId}
              onSelectReportId={setSelectedReportId}
              selectedSeriesReportId={selectedSeriesReportId}
              onSelectSeriesReportId={setSelectedSeriesReportId}
              onCreateMovie={(input) => {
                const res = startNewMovie(state, input);
                if (res.error) return res.error;
                setState(res.state);
                showToast(`Greenlit "${input.title}"`);
                return undefined;
              }}
              onResolveDecision={(movieId, optId) => setState((cur) => resolveProductionDecision(cur, movieId, optId))}
              onReleaseMovie={handleReleaseMovie}
              onAcceptOtt={(movieId, dealId) => {
                setState((cur) => acceptOttDeal(cur, movieId, dealId));
                showToast('OTT rights deal closed!');
              }}
              onCreateFranchise={(movieId, name) => {
                setState((cur) => createFranchiseFromMovie(cur, movieId, name));
                showToast(`Franchise "${name}" created!`);
              }}
              onCreateSeries={(input) => {
                const res = startNewSeries(state, input);
                if (res.error) return res.error;
                setState(res.state);
                showToast(`Series "${input.title}" ordered!`);
                return undefined;
              }}
              onResolveSeriesDecision={(seriesId, optId) =>
                setState((cur) => resolveSeriesDecision(cur, seriesId, optId))
              }
              onAcceptSeriesOtt={(seriesId, dealId) => {
                setState((cur) => acceptSeriesOttDeal(cur, seriesId, dealId));
                showToast('Series syndication deal closed!');
              }}
              onCreateFranchiseFromSeries={(seriesId, name) => {
                setState((cur) => createFranchiseFromSeries(cur, seriesId, name));
                showToast(`Series franchise "${name}" created!`);
              }}
              onLaunchFinaleMovie={(franchiseId, opts) => {
                const res = launchFranchiseFinaleMovie(state, franchiseId, opts);
                if (res.error) return res.error;
                setState(res.state);
                if (opts?.instantRelease && res.movieId) {
                  setSelectedReportId(res.movieId);
                  showToast('Grand Finale Movie premiered!');
                } else {
                  showToast('Grand Finale Movie greenlit!');
                }
                return undefined;
              }}
              onLaunchFinaleSeason={(franchiseId, opts) => {
                const res = launchFranchiseFinaleSeason(state, franchiseId, opts);
                if (res.error) return res.error;
                setState(res.state);
                showToast('Grand Finale Season launched!');
                return undefined;
              }}
              onSeriesAction={(seriesId, action) => setState((cur) => renewOrCancelSeries(cur, seriesId, action))}
              onRefreshScripts={(medium) => {
                setState((cur) => refreshScriptMarket(cur, medium));
                showToast(`New ${medium === 'All' ? 'movie & series' : medium.toLowerCase()} scripts pitched!`);
              }}
              onAiPitchScripts={handleAiPitchScripts}
              onAiGenerateReview={handleAiGenerateReview}
            />
          )}

          {activeTab === 'people' && (
            <PeopleView
              state={state}
              onSignExclusive={(personId) => {
                const res = hireExclusiveContract(state, personId);
                if (res.error) return res.error;
                setState(res.state);
                showToast('Exclusive contract signed!');
                return undefined;
              }}
              onBond={(personId) => {
                setState((cur) => bondWithPerson(cur, personId));
                showToast('Relationship warmed');
              }}
              onRefreshInfluencers={() => {
                setState((cur) => refreshInfluencerPool(cur));
                showToast('Scouted fresh influencers!');
              }}
              onScoutInfluencer={(influencerId) => {
                const res = scoutInfluencerAsActor(state, influencerId);
                if (res.error) return res.error;
                setState(res.state);
                showToast('Influencer signed as actor!');
                return undefined;
              }}
              onTrainInfluencer={(personId) => {
                const res = trainInfluencerActing(state, personId);
                if (res.error) return res.error;
                setState(res.state);
                showToast('Acting skill trained (+8)!');
                return undefined;
              }}
            />
          )}

          {activeTab === 'studio' && (
            <StudioView
              state={state}
              onUpgrade={(id) => {
                const res = purchaseStudioUpgrade(state, id);
                if (res.error) return res.error;
                setState(res.state);
                showToast('Studio upgraded!');
                return undefined;
              }}
              onAcquireRival={(id) => {
                const res = acquireRivalCompany(state, id);
                if (res.error) return res.error;
                setState(res.state);
                showToast('Subsidiary acquired!');
                return undefined;
              }}
            />
          )}

          {activeTab === 'streaming' && (
            <StreamingView
              state={state}
              onOpenNegotiation={(platformId: string, dealType: AcquisitionType) =>
                setState((cur) => openNegotiation(cur, platformId, dealType))
              }
              onSubmitOffer={(update) => setState((cur) => submitNegotiationOffer(cur, update))}
              onCloseNegotiation={() => setState((cur) => ({ ...cur, activeNegotiation: null }))}
              onManagePlatform={(platformId, action, newName) =>
                setState((cur) => manageOwnedPlatform(cur, platformId, action, newName))
              }
            />
          )}

          {activeTab === 'social' && (
            <SocialView
              state={state}
              onPost={(network: SocialNetwork, content: string, category, paidBoost, movieId, seriesId, collabPersonId) => {
                const res = publishSocialPost(state, network, content, category, paidBoost, movieId, seriesId, collabPersonId);
                if (res.error) return res.error;
                setState(res.state);
                showToast(collabPersonId ? `Collab published on ${network}` : `Published on ${network}`);
                return undefined;
              }}
              onAiIndustryPulse={handleAiIndustryPulse}
            />
          )}

          {activeTab === 'press' && (
            <PressView
              state={state}
              onStartConference={(topic: PressConference['topic'], subjectTitle: string, movieId?: string, seriesId?: string) =>
                setState((cur) => startPressConference(cur, topic, subjectTitle, movieId, seriesId))
              }
              onStartAiConference={handleStartAiConference}
              onAnswerQuestion={(tone: ResponseTone) => setState((cur) => answerPressQuestion(cur, tone))}
              onAnswerAiQuestion={handleAnswerAiQuestion}
              onAiIndustryPulse={handleAiIndustryPulse}
              onCloseConference={() => setState((cur) => ({ ...cur, activePressConference: null }))}
            />
          )}

          {activeTab === 'awards' && (
            <AwardsView
              state={state}
              onCampaign={() => {
                const res = launchAwardCampaign(state);
                if (res.error) return res.error;
                setState(res.state);
                showToast('Awards campaign launched!');
                return undefined;
              }}
              onRetireLegacy={() => {
                setState((cur) => retireToNextGeneration(cur));
                showToast('Next generation has taken the helm!');
              }}
            />
          )}

          {activeTab === 'lifestyle' && (
            <LifestyleView
              state={state}
              onTrain={(skill) => {
                const res = trainPlayerSkill(state, skill);
                if (res.error) return res.error;
                setState(res.state);
                showToast('Skill trained (+4)');
                return undefined;
              }}
              onBuyAsset={(assetId) => {
                const res = buyLifestyleAsset(state, assetId);
                if (res.error) return res.error;
                setState(res.state);
                showToast('Asset purchased!');
                return undefined;
              }}
              onNurtureRel={(relId, action) => setState((cur) => nurtureRelationship(cur, relId, action))}
            />
          )}

          {activeTab === 'finance' && (
            <FinanceView
              state={state}
              onLoan={(amount, kind) => {
                const res = borrowOrRepayLoan(state, amount, kind);
                if (res.error) return res.error;
                setState(res.state);
                showToast(kind === 'borrow' ? 'Loan approved' : 'Debt repaid');
                return undefined;
              }}
              onTransfer={(amount, dir) => {
                const res = transferPersonalStudio(state, amount, dir);
                if (res.error) return res.error;
                setState(res.state);
                showToast(dir === 'invest' ? 'Capital invested' : 'Dividend paid');
                return undefined;
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
