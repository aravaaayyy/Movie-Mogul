import { useState } from 'react';
import { GameState, NavSection } from '../sim/types';
import { formatCount, formatINR, formatWeekLabel } from '../sim/format';
import { ASSET_URLS, MoviePoster } from './PortraitSvg';
import { ArrowRight, Clapperboard, Megaphone, Tv, TrendingUp } from 'lucide-react';

export function HomeView({
  state,
  onNavigate,
  onAdvance,
  onQuickRelease,
  onOpenPress,
}: {
  state: GameState;
  onNavigate: (tab: NavSection) => void;
  onAdvance: (weeks: number) => void;
  onQuickRelease: (movieId: string) => void;
  onOpenPress: () => void;
}) {
  const [bannerFailed, setBannerFailed] = useState(false);
  const activeMovies = state.movies.filter((m) => m.stage !== 'Released');
  const releasedMovies = state.movies.filter((m) => m.stage === 'Released');
  const activeSeries = state.series.filter((s) => s.status === 'Airing');
  const topTrends = [...state.genreTrends].sort((a, b) => b.demand - a.demand).slice(0, 4);
  const ownedPlatforms = state.platforms.filter((p) => p.ownedByPlayer);
  const readyMovie = activeMovies.find((m) => m.stage === 'Ready for Release');

  return (
    <div className="space-y-6">
      {/* Studio Soundstage Hero Banner */}
      <section className="relative overflow-hidden rounded-xl border border-[#2A2E39] bg-[#16181E]">
        {!bannerFailed && (
          <img
            src={ASSET_URLS.soundstage}
            alt="Inside your production soundstage"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#101116]/95 via-[#101116]/80 to-[#101116]/45" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 p-6 md:p-8">
          <div className="max-w-xl">
            <div className="text-xs text-[#E5A93C] mb-1.5">
              {formatWeekLabel(state.week, state.year)} · Generation {state.player.generation}
            </div>
            <h1 className="font-display text-3xl md:text-4xl font-semibold text-[#F4F1EA] leading-tight">
              {state.studio.name}
            </h1>
            <p className="text-sm text-[#CFC9BC] mt-2 leading-relaxed">
              Led by {state.player.name} ({state.player.background}) · Valuation{' '}
              <span className="font-mono tabular-nums text-[#F4F1EA]">{formatINR(state.studio.valuation)}</span> ·{' '}
              {state.studio.staffCount} staff · {ownedPlatforms.length} owned OTT{' '}
              {ownedPlatforms.length === 1 ? 'platform' : 'platforms'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {readyMovie ? (
              <button
                type="button"
                onClick={() => onQuickRelease(readyMovie.id)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2.5 text-sm font-semibold text-[#111216] hover:bg-[#F0B94F] transition whitespace-nowrap"
              >
                <span>Release “{readyMovie.title}”</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('productions')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2.5 text-sm font-semibold text-[#111216] hover:bg-[#F0B94F] transition whitespace-nowrap"
              >
                <Clapperboard className="w-4 h-4" />
                <span>Develop New Movie</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onAdvance(4)}
              className="rounded-lg border border-[#3E4352] bg-[#16181E]/90 px-4 py-2.5 text-sm font-medium text-[#F4F1EA] hover:border-[#E5A93C]/70 transition whitespace-nowrap"
            >
              Advance 1 Month
            </button>
          </div>
        </div>
      </section>

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
          <div className="text-xs text-[#A5A095]">Studio Capital</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-[#F4F1EA] mt-1">
            {formatINR(state.studio.cash)}
          </div>
          <div className="text-xs text-[#8E8A80] mt-1 font-mono tabular-nums">
            Debt {formatINR(state.studio.debt)} · Ops {formatINR(state.studio.monthlyOverhead)}/mo
          </div>
        </div>
        <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
          <div className="text-xs text-[#A5A095]">Personal Wealth</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-[#F4F1EA] mt-1">
            {formatINR(state.player.personalCash)}
          </div>
          <div className="text-xs text-[#8E8A80] mt-1 font-mono tabular-nums">
            {formatCount(state.player.socialFollowers)} followers · {state.player.publicSentiment}% mood
          </div>
        </div>
        <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
          <div className="text-xs text-[#A5A095]">Fame &amp; Reputation</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-[#E5A93C] mt-1">
            {state.player.fame} / {state.player.reputation}
          </div>
          <div className="text-xs text-[#8E8A80] mt-1 font-mono tabular-nums">
            {state.player.awardsWon} Golden Reel trophies
          </div>
        </div>
        <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
          <div className="text-xs text-[#A5A095]">Slate &amp; Output</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-[#F4F1EA] mt-1">
            {releasedMovies.length} <span className="text-sm font-sans font-normal text-[#A5A095]">films</span>
          </div>
          <div className="text-xs text-[#8E8A80] mt-1 font-mono tabular-nums">
            {activeMovies.length}/{state.studio.maxConcurrentProjects} active · {activeSeries.length} airing series
          </div>
        </div>
      </section>

      {/* Main Split: Active Slate & News */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 space-y-6">
          {/* Active Projects */}
          <section className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F4F1EA] leading-tight">Active Production Slate</h2>
              <button
                type="button"
                onClick={() => onNavigate('productions')}
                className="text-xs font-medium text-[#E5A93C] hover:text-[#F0B94F] whitespace-nowrap shrink-0"
              >
                Open All
              </button>
            </div>

            {activeMovies.length === 0 && activeSeries.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#343846] bg-[#12141A] p-6 text-center">
                <p className="text-sm text-[#CFC9BC] mb-3">
                  Your soundstage is currently quiet. Pick a script and hire a cast to kick off your next feature film or streaming series.
                </p>
                <div className="flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('productions')}
                    className="rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#111216] hover:bg-[#F0B94F]"
                  >
                    Start First Movie
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('people')}
                    className="rounded-lg border border-[#3E4352] px-4 py-2 text-xs font-medium text-[#F4F1EA] hover:border-[#E5A93C]/60"
                  >
                    Scout Talent
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {activeMovies.map((m) => {
                  const pct = Math.min(100, Math.round((m.weeksElapsed / Math.max(1, m.totalWeeks)) * 100));
                  return (
                    <div
                      key={m.id}
                      className="flex flex-col sm:flex-row sm:items-center gap-4 border-b border-[#252833] pb-3.5 last:border-b-0 last:pb-0"
                    >
                      <MoviePoster movie={m} compact />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-medium text-[#F4F1EA] truncate">{m.title}</h3>
                          <span className="text-xs font-mono text-[#E5A93C] shrink-0">{m.stage}</span>
                        </div>
                        <div className="text-xs text-[#A5A095] mt-0.5">
                          {m.genre} · Budget {formatINR(m.productionBudget)} · Hype {m.hype}/100
                        </div>
                        <div className="mt-2 h-1.5 w-full rounded-full bg-[#242834] overflow-hidden">
                          <div className="h-full rounded-full bg-[#E5A93C] transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs text-[#8E8A80]">
                          <span className="font-mono tabular-nums">Week {m.weeksElapsed}/{m.totalWeeks}</span>
                          {m.stage === 'Ready for Release' ? (
                            <button
                              type="button"
                              onClick={() => onQuickRelease(m.id)}
                              className="rounded-md bg-[#E5A93C] px-3 py-1 text-xs font-semibold text-[#111216] hover:bg-[#F0B94F]"
                            >
                              Release Now
                            </button>
                          ) : m.pendingDecision ? (
                            <button
                              type="button"
                              onClick={() => onNavigate('productions')}
                              className="text-[#E5A93C] font-medium hover:underline"
                            >
                              On-set decision waiting
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {activeSeries.map((s) => {
                  const inPrep = (s.totalWeeks ?? 0) > 0 && s.stage && s.stage !== 'Released' && (s.weeksElapsed ?? 0) < (s.totalWeeks ?? 0);
                  const seasonEps = s.episodes.filter((e) => e.season === s.currentSeason).length;
                  const pct = inPrep
                    ? Math.min(100, Math.round(((s.weeksElapsed ?? 0) / Math.max(1, s.totalWeeks ?? 1)) * 100))
                    : Math.min(100, Math.round((seasonEps / Math.max(1, s.episodesPerSeason)) * 100));
                  const statusLabel = inPrep ? s.stage : `Airing S${s.currentSeason}`;
                  return (
                    <div
                      key={s.id}
                      className="flex flex-col sm:flex-row sm:items-center gap-4 border-b border-[#252833] pb-3.5 last:border-b-0 last:pb-0"
                    >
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
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-medium text-[#F4F1EA] truncate">{s.title}</h3>
                          <span className="text-xs font-mono text-[#E5A93C] shrink-0">{statusLabel}</span>
                        </div>
                        <div className="text-xs text-[#A5A095] mt-0.5">
                          {s.format} · {s.genre} · {s.platformName} · Hype {s.hype}/100
                        </div>
                        <div className="mt-2 h-1.5 w-full rounded-full bg-[#242834] overflow-hidden">
                          <div className="h-full rounded-full bg-[#E5A93C] transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs text-[#8E8A80]">
                          <span className="font-mono tabular-nums">
                            {inPrep ? `Prep W${s.weeksElapsed ?? 0}/${s.totalWeeks ?? 0}` : `Ep ${seasonEps}/${s.episodesPerSeason}`}
                          </span>
                          {s.pendingDecision ? (
                            <button
                              type="button"
                              onClick={() => onNavigate('productions')}
                              className="text-[#E5A93C] font-medium hover:underline"
                            >
                              Showrunner decision waiting
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onNavigate('productions')}
                              className="text-[#A5A095] hover:text-[#F4F1EA]"
                            >
                              View Series
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Quick Actions */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => onNavigate('productions')}
              className="flex items-center gap-3 rounded-xl border border-[#2A2E39] bg-[#16181E] p-4 text-left hover:border-[#E5A93C]/60 transition"
            >
              <Tv className="w-5 h-5 text-[#E5A93C] shrink-0" />
              <div>
                <div className="text-sm font-medium text-[#F4F1EA]">Create Series</div>
                <div className="text-xs text-[#A5A095]">Pitch to OTT platforms</div>
              </div>
            </button>
            <button
              type="button"
              onClick={onOpenPress}
              className="flex items-center gap-3 rounded-xl border border-[#2A2E39] bg-[#16181E] p-4 text-left hover:border-[#E5A93C]/60 transition"
            >
              <Megaphone className="w-5 h-5 text-[#E5A93C] shrink-0" />
              <div>
                <div className="text-sm font-medium text-[#F4F1EA]">Press Conference</div>
                <div className="text-xs text-[#A5A095]">Boost hype &amp; reputation</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('streaming')}
              className="flex items-center gap-3 rounded-xl border border-[#2A2E39] bg-[#16181E] p-4 text-left hover:border-[#E5A93C]/60 transition"
            >
              <TrendingUp className="w-5 h-5 text-[#E5A93C] shrink-0" />
              <div>
                <div className="text-sm font-medium text-[#F4F1EA]">OTT Market</div>
                <div className="text-xs text-[#A5A095]">10 platforms &amp; M&amp;A</div>
              </div>
            </button>
          </section>
        </div>

        {/* Right Column: Trends & Headlines */}
        <div className="space-y-6">
          <section className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-5">
            <h2 className="font-display text-lg font-semibold text-[#F4F1EA] mb-3">Audience Genre Demand</h2>
            <div className="space-y-2.5">
              {topTrends.map((t) => (
                <div key={t.genre} className="flex items-center justify-between text-sm">
                  <span className="text-[#CFC9BC]">{t.genre}</span>
                  <div className="flex items-center gap-2.5">
                    <div className="w-24 h-1.5 rounded-full bg-[#242834] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#E5A93C]"
                        style={{ width: `${Math.min(100, Math.round((t.demand / 1.45) * 100))}%` }}
                      />
                    </div>
                    <span className="font-mono tabular-nums text-xs text-[#E5A93C] w-10 text-right">
                      {t.demand.toFixed(2)}x
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-semibold text-[#F4F1EA]">Industry Wire</h2>
              <button
                type="button"
                onClick={() => onNavigate('press')}
                className="text-xs text-[#E5A93C] hover:underline"
              >
                All news
              </button>
            </div>
            <div className="divide-y divide-[#242833]">
              {state.news.slice(0, 4).map((n) => (
                <div key={n.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="text-[11px] text-[#E5A93C]">{n.category} · W{n.week} {n.year}</div>
                  <div className="text-sm font-medium text-[#F4F1EA] mt-0.5 leading-snug">{n.headline}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
