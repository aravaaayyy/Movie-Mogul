import { useState } from 'react';
import { GameState, PressConference, ResponseTone, SocialNetwork } from '../sim/types';
import { formatCount } from '../sim/format';
import { ASSET_URLS } from './PortraitSvg';
import { BadgeCheck, Loader2, Megaphone, Newspaper, Send, Sparkles } from 'lucide-react';

const NETWORKS: SocialNetwork[] = ['InstaWorld', 'Chirper', 'ReelRush', 'TubeStar', 'FanSpace'];
const TONES: ResponseTone[] = ['Confident', 'Humble', 'Diplomatic', 'Aggressive', 'Funny', 'Evasive', 'Honest'];

export function SocialView({
  state,
  onPost,
  onAiIndustryPulse,
}: {
  state: GameState;
  onPost: (
    network: SocialNetwork,
    content: string,
    category: GameState['socialPosts'][number]['category'],
    paidBoost: boolean,
    movieId?: string,
    seriesId?: string,
    collabPersonId?: string,
  ) => string | undefined;
  onAiIndustryPulse: () => Promise<string | undefined>;
}) {
  const [network, setNetwork] = useState<SocialNetwork>('Chirper');
  const [content, setContent] = useState('Wrapping an unforgettable night shoot with the crew. Cannot wait to share the first teaser soon.');
  const [category, setCategory] = useState<GameState['socialPosts'][number]['category']>('Behind the Scenes');
  const [paidBoost, setPaidBoost] = useState(false);
  const [targetKey, setTargetKey] = useState<string>('');
  const [collabPersonId, setCollabPersonId] = useState<string>('');
  const [err, setErr] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState<string | null>(null);

  const collabCandidates = state.people
    .filter((p) => (p.role === 'Actor' || p.isInfluencer) && p.availability !== 'Retired')
    .sort((a, b) => Number(Boolean(b.isInfluencer)) - Number(Boolean(a.isInfluencer)) || b.followers - a.followers);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F1EA]">Social Media</h1>
          <p className="text-sm text-[#A5A095] mt-0.5">
            Manage your voice across InstaWorld, Chirper, ReelRush, TubeStar, and FanSpace.
          </p>
        </div>
        <button
          type="button"
          disabled={aiBusy}
          onClick={async () => {
            setAiBusy(true);
            setAiErr(null);
            const msg = await onAiIndustryPulse();
            setAiBusy(false);
            if (msg) setAiErr(msg);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5A93C]/60 bg-[#221D14] px-3.5 py-2 text-xs font-medium text-[#E5A93C] hover:bg-[#2E2618] disabled:opacity-50 whitespace-nowrap w-fit"
        >
          {aiBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          <span>AI Buzz Update</span>
        </button>
      </div>
      {aiErr && (
        <div className="rounded-lg border border-red-500/40 bg-red-950/35 px-3.5 py-2.5 text-xs text-red-200">{aiErr}</div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 space-y-4">
          <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-medium text-[#F4F1EA]">{state.player.name}</span>
                {state.player.verified && <BadgeCheck className="w-4 h-4 text-[#E5A93C]" />}
              </div>
              <div className="text-xs font-mono tabular-nums text-[#A5A095]">
                {formatCount(state.player.socialFollowers)} followers · {state.player.publicSentiment}% positive
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {NETWORKS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setNetwork(n)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                    network === n ? 'bg-[#E5A93C] text-[#111216]' : 'bg-[#20232D] text-[#CFC9BC]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              aria-label="Post content"
              className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3.5 py-2.5 text-sm text-[#F4F1EA] focus:border-[#E5A93C] focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Post category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as typeof category)}
                  className="rounded-lg border border-[#2E3240] bg-[#0F1014] px-2.5 py-1.5 text-xs text-[#F4F1EA]"
                >
                  <option value="Announcement">Announcement</option>
                  <option value="Trailer">Trailer Drop</option>
                  <option value="Behind the Scenes">Behind the Scenes</option>
                  <option value="Promo">Promo Campaign</option>
                  <option value="Controversy">Respond to Rumour</option>
                </select>
                {(state.movies.length > 0 || state.series.length > 0) && (
                  <select
                    aria-label="Link project"
                    value={targetKey}
                    onChange={(e) => setTargetKey(e.target.value)}
                    className="rounded-lg border border-[#2E3240] bg-[#0F1014] px-2.5 py-1.5 text-xs text-[#F4F1EA]"
                  >
                    <option value="">General post</option>
                    {state.movies.map((m) => (
                      <option key={`mov:${m.id}`} value={`mov:${m.id}`}>Film: {m.title}</option>
                    ))}
                    {state.series.map((s) => (
                      <option key={`ser:${s.id}`} value={`ser:${s.id}`}>Series: {s.title}</option>
                    ))}
                  </select>
                )}
                <select
                  aria-label="Collab with"
                  value={collabPersonId}
                  onChange={(e) => setCollabPersonId(e.target.value)}
                  className="rounded-lg border border-[#2E3240] bg-[#0F1014] px-2.5 py-1.5 text-xs text-[#F4F1EA]"
                >
                  <option value="">No collab partner</option>
                  {collabCandidates.map((p) => (
                    <option key={p.id} value={p.id}>
                      Collab: {p.name} ({formatCount(p.followers)}{p.isInfluencer ? ' · Inf' : ''})
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-1.5 text-xs text-[#CFC9BC]">
                  <input type="checkbox" checked={paidBoost} onChange={(e) => setPaidBoost(e.target.checked)} />
                  <span>Paid Ad (₹25K)</span>
                </label>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!content.trim()) return;
                  const movieId = targetKey.startsWith('mov:') ? targetKey.slice(4) : undefined;
                  const seriesId = targetKey.startsWith('ser:') ? targetKey.slice(4) : undefined;
                  const res = onPost(network, content, category, paidBoost, movieId, seriesId, collabPersonId || undefined);
                  setErr(res ?? null);
                  if (!res) setContent('');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#111216] hover:bg-[#F0B94F]"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Publish Post</span>
              </button>
            </div>
            {err && <div className="text-xs text-red-300">{err}</div>}
          </div>

          <div className="space-y-3">
            {state.socialPosts.map((post) => (
              <article key={post.id} className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <span className="font-medium text-[#F4F1EA]">{post.authorName}</span>{' '}
                    <span className="text-[#8E8A80]">{post.authorHandle} · {post.network}</span>
                  </div>
                  <span className="text-[#E5A93C]">
                    {post.aiGenerated ? 'AI · ' : ''}{post.viral ? 'Viral · ' : ''}{post.weekLabel}
                  </span>
                </div>
                <p className="text-sm text-[#DDD8CC] leading-relaxed">{post.content}</p>
                <div className="flex items-center gap-4 text-[11px] font-mono tabular-nums text-[#8E8A80]">
                  <span>{formatCount(post.likes)} likes</span>
                  <span>{formatCount(post.comments)} comments</span>
                  <span>{formatCount(post.shares)} shares</span>
                  <span className="font-sans text-[#A5A095]">{post.sentiment}</span>
                </div>
              </article>
            ))}
          </div>
        </div>

        <aside className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-5 space-y-3">
          <h2 className="font-display text-lg font-semibold text-[#F4F1EA]">Your Reach</h2>
          <div className="space-y-2 text-xs font-mono tabular-nums">
            <div className="flex justify-between"><span className="text-[#A5A095] font-sans">Followers</span><span>{formatCount(state.player.socialFollowers)}</span></div>
            <div className="flex justify-between"><span className="text-[#A5A095] font-sans">Engagement</span><span>{state.player.engagementRate}%</span></div>
            <div className="flex justify-between"><span className="text-[#A5A095] font-sans">Sentiment</span><span className="text-[#E5A93C]">{state.player.publicSentiment}%</span></div>
            <div className="flex justify-between"><span className="text-[#A5A095] font-sans">Verification</span><span>{state.player.verified ? 'Verified' : 'At 50K followers'}</span></div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function PressView({
  state,
  onStartConference,
  onStartAiConference,
  onAnswerQuestion,
  onAnswerAiQuestion,
  onAiIndustryPulse,
  onCloseConference,
}: {
  state: GameState;
  onStartConference: (topic: PressConference['topic'], subjectTitle: string, movieId?: string, seriesId?: string) => void;
  onStartAiConference: (topic: PressConference['topic'], subjectTitle: string, movieId?: string, seriesId?: string) => Promise<string | undefined>;
  onAnswerQuestion: (tone: ResponseTone) => void;
  onAnswerAiQuestion: (tone: ResponseTone, customQuote?: string) => Promise<string | undefined>;
  onAiIndustryPulse: () => Promise<string | undefined>;
  onCloseConference: () => void;
}) {
  const [topic, setTopic] = useState<PressConference['topic']>('Movie Announcement');
  const [targetKey, setTargetKey] = useState<string>(
    state.movies[0] ? `mov:${state.movies[0].id}` : state.series[0] ? `ser:${state.series[0].id}` : '',
  );
  const [subject, setSubject] = useState(state.movies[0]?.title ?? state.series[0]?.title ?? state.studio.name);
  const [customQuote, setCustomQuote] = useState('');
  const [hallFailed, setHallFailed] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState<string | null>(null);
  const [pulseBusy, setPulseBusy] = useState(false);

  const pc = state.activePressConference;
  const activeQ = pc && !pc.completed ? pc.questions[pc.currentIndex] : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F1EA]">News &amp; Press Conferences</h1>
          <p className="text-sm text-[#A5A095] mt-0.5">
            Address live AI or classic entertainment journalists and follow developing stories across the industry.
          </p>
        </div>
        <button
          type="button"
          disabled={pulseBusy}
          onClick={async () => {
            setPulseBusy(true);
            setAiErr(null);
            const msg = await onAiIndustryPulse();
            setPulseBusy(false);
            if (msg) setAiErr(msg);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5A93C]/60 bg-[#221D14] px-3.5 py-2 text-xs font-medium text-[#E5A93C] hover:bg-[#2E2618] disabled:opacity-50 whitespace-nowrap w-fit"
        >
          {pulseBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          <span>AI Industry Pulse</span>
        </button>
      </div>
      {aiErr && (
        <div className="rounded-lg border border-red-500/40 bg-red-950/35 px-3.5 py-2.5 text-xs text-red-200">{aiErr}</div>
      )}

      {/* Interactive Press Auditorium */}
      <section className="relative overflow-hidden rounded-xl border border-[#2A2E39] bg-[#16181E]">
        {!hallFailed && (
          <img
            src={ASSET_URLS.pressHall}
            alt="Film festival press auditorium"
            referrerPolicy="no-referrer"
            onError={() => setHallFailed(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#101217]/95 via-[#101217]/82 to-[#101217]/75" />
        <div className="relative z-10 p-6 space-y-4">
          {!pc ? (
            <div className="max-w-xl space-y-4">
              <div className="flex items-center gap-2 text-xs text-[#E5A93C] uppercase tracking-[0.16em]">
                <Megaphone className="w-4 h-4" />
                <span>Interactive Press Room</span>
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">Host a Press Conference</h2>
              <p className="text-sm text-[#CFC9BC]">
                Face journalists with distinct personalities. Your chosen tone shapes public sentiment, reputation, and movie hype.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pc-topic" className="block text-xs text-[#CFC9BC] mb-1">Occasion</label>
                  <select id="pc-topic" value={topic} onChange={(e) => setTopic(e.target.value as PressConference['topic'])} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]">
                    {['Movie Announcement', 'Trailer Launch', 'Box Office Celebration', 'Series Launch', 'Award Nomination', 'Controversy Response', 'Studio Acquisition', 'General Press'].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="pc-subj" className="block text-xs text-[#CFC9BC] mb-1">Subject</label>
                  <input id="pc-subj" value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]" />
                </div>
                {(state.movies.length > 0 || state.series.length > 0) && (
                  <div className="sm:col-span-2">
                    <label htmlFor="pc-target" className="block text-xs text-[#CFC9BC] mb-1">Promote Movie or Series</label>
                    <select
                      id="pc-target"
                      value={targetKey}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTargetKey(val);
                        if (val.startsWith('mov:')) {
                          const m = state.movies.find((x) => x.id === val.slice(4));
                          if (m) setSubject(m.title);
                        } else if (val.startsWith('ser:')) {
                          const s = state.series.find((x) => x.id === val.slice(4));
                          if (s) setSubject(s.title);
                        }
                      }}
                      className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm text-[#F4F1EA]"
                    >
                      <option value="">Studio / General Press</option>
                      {state.movies.map((m) => <option key={`mov:${m.id}`} value={`mov:${m.id}`}>Film: {m.title}</option>)}
                      {state.series.map((s) => <option key={`ser:${s.id}`} value={`ser:${s.id}`}>Series: {s.title}</option>)}
                    </select>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={async () => {
                    const movieId = targetKey.startsWith('mov:') ? targetKey.slice(4) : undefined;
                    const seriesId = targetKey.startsWith('ser:') ? targetKey.slice(4) : undefined;
                    setAiBusy(true);
                    setAiErr(null);
                    const msg = await onStartAiConference(topic, subject, movieId, seriesId);
                    setAiBusy(false);
                    if (msg) setAiErr(msg);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#111216] hover:bg-[#F0B94F] disabled:opacity-50 whitespace-nowrap"
                >
                  {aiBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>Live AI Press Room</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const movieId = targetKey.startsWith('mov:') ? targetKey.slice(4) : undefined;
                    const seriesId = targetKey.startsWith('ser:') ? targetKey.slice(4) : undefined;
                    setAiErr(null);
                    onStartConference(topic, subject, movieId, seriesId);
                  }}
                  className="rounded-lg border border-[#3E4352] bg-[#16181E]/90 px-5 py-2.5 text-sm font-medium text-[#F4F1EA] hover:border-[#E5A93C] whitespace-nowrap"
                >
                  Quick Press Room
                </button>
              </div>
            </div>
          ) : pc.completed ? (
            <div className="space-y-4 max-w-2xl">
              <div className="text-xs uppercase tracking-[0.16em] text-[#E5A93C]">Conference Complete</div>
              <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">{pc.headlineResult}</h2>
              <div className="space-y-2">
                {pc.questions.map((q) => (
                  <div key={q.id} className="rounded-lg bg-[#16181E]/90 border border-[#2A2E39] p-3 text-xs">
                    <div className="text-[#E5A93C]">{q.journalistName} ({q.outlet}) · Answered {q.selectedTone}</div>
                    <div className="text-[#CFC9BC] mt-1">{q.reaction}</div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={onCloseConference}
                className="rounded-lg bg-[#E5A93C] px-5 py-2 text-xs font-semibold text-[#111216]"
              >
                Wrap Up Press Tour
              </button>
            </div>
          ) : activeQ ? (
            <div className="space-y-4 max-w-3xl">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#E5A93C]">
                <span>{pc.aiMode ? 'Live AI Press · ' : ''}{pc.topic} · Question {pc.currentIndex + 1} of {pc.questions.length}</span>
                <span>{activeQ.journalistName} · {activeQ.outlet} ({activeQ.personality})</span>
              </div>
              <blockquote className="font-display text-lg md:text-xl text-[#F4F1EA] leading-relaxed">
                “{activeQ.question}”
              </blockquote>
              {pc.aiMode && (
                <div>
                  <label htmlFor="pc-custom-quote" className="block text-[11px] text-[#A5A095] mb-1">
                    Optional custom quote (journalist reacts directly to your exact words)
                  </label>
                  <input
                    id="pc-custom-quote"
                    value={customQuote}
                    onChange={(e) => setCustomQuote(e.target.value)}
                    placeholder="e.g. We bet everything on telling an honest story..."
                    className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014]/90 px-3 py-2 text-sm text-[#F4F1EA]"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                {TONES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={aiBusy}
                    onClick={async () => {
                      if (pc.aiMode) {
                        setAiBusy(true);
                        setAiErr(null);
                        const msg = await onAnswerAiQuestion(t, customQuote.trim() || undefined);
                        setAiBusy(false);
                        if (msg) setAiErr(msg);
                        else setCustomQuote('');
                      } else {
                        onAnswerQuestion(t);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#3E4352] bg-[#16181E]/95 px-3 py-2.5 text-xs font-medium text-[#F4F1EA] hover:border-[#E5A93C] hover:bg-[#221D14] disabled:opacity-50 transition"
                  >
                    {aiBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                    <span>{t}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Industry News Feed */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Newspaper className="w-4 h-4 text-[#E5A93C]" />
          <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">Industry Wire</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.news.map((n) => (
            <article key={n.id} className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4 space-y-1.5">
              <div className="text-[11px] text-[#E5A93C]">
                {n.aiGenerated ? 'AI · ' : ''}{n.category} · W{n.week} {n.year}
              </div>
              <h3 className="font-medium text-[#F4F1EA] leading-snug">{n.headline}</h3>
              <p className="text-xs text-[#CFC9BC]">{n.summary}</p>
              {n.impactNote && <div className="text-[11px] text-[#A5A095] pt-1">{n.impactNote}</div>}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
