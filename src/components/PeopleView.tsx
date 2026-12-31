import { useMemo, useState } from 'react';
import { GameState, TalentRole } from '../sim/types';
import { formatCount, formatINR } from '../sim/format';
import { PortraitSvg } from './PortraitSvg';
import { RefreshCw, Search, Sparkles, UserPlus, X } from 'lucide-react';

const ROLES: Array<'All' | TalentRole> = ['All', 'Actor', 'Director', 'Writer', 'Composer', 'Cinematographer'];

export function PeopleView({
  state,
  onSignExclusive,
  onBond,
  onRefreshInfluencers,
  onScoutInfluencer,
  onTrainInfluencer,
}: {
  state: GameState;
  onSignExclusive: (personId: string) => string | undefined;
  onBond: (personId: string) => void;
  onRefreshInfluencers: () => void;
  onScoutInfluencer: (influencerId: string) => string | undefined;
  onTrainInfluencer: (personId: string) => string | undefined;
}) {
  const [viewMode, setViewMode] = useState<'directory' | 'scouts'>('directory');
  const [roleFilter, setRoleFilter] = useState<'All' | TalentRole>('All');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'popularity' | 'ability' | 'salary'>('popularity');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [scoutErr, setScoutErr] = useState<string | null>(null);

  const influencerPool = state.influencerPool ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.people
      .filter((p) => (roleFilter === 'All' || p.role === roleFilter) && (!q || p.name.toLowerCase().includes(q) || p.agencyName.toLowerCase().includes(q)))
      .sort((a, b) => (sortBy === 'salary' ? a.salary - b.salary : b[sortBy] - a[sortBy]));
  }, [state.people, roleFilter, query, sortBy]);

  const selected = state.people.find((p) => p.id === selectedId) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F1EA]">People &amp; Talent</h1>
          <p className="text-sm text-[#A5A095] mt-0.5">
            {state.people.length} industry professionals · Scout viral influencers and train them into box-office actors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#16181E] border border-[#2A2E39] p-1 w-fit">
          <button
            type="button"
            onClick={() => {
              setViewMode('directory');
              setScoutErr(null);
            }}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition ${
              viewMode === 'directory' ? 'bg-[#E5A93C] text-[#111216]' : 'text-[#CFC9BC] hover:text-[#F4F1EA]'
            }`}
          >
            Talent Directory
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('scouts');
              setScoutErr(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition ${
              viewMode === 'scouts' ? 'bg-[#E5A93C] text-[#111216]' : 'text-[#CFC9BC] hover:text-[#F4F1EA]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Influencer Scouts ({influencerPool.length})</span>
          </button>
        </div>
      </div>

      {viewMode === 'directory' ? (
        <>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#16181E] border border-[#2A2E39] p-1 w-fit">
              {ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    roleFilter === r ? 'bg-[#E5A93C] text-[#111216]' : 'text-[#CFC9BC] hover:text-[#F4F1EA]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8E8A80] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  placeholder="Search talent or agency..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="rounded-lg border border-[#2E3240] bg-[#16181E] pl-8 pr-3 py-2 text-xs text-[#F4F1EA] focus:border-[#E5A93C] focus:outline-none w-52"
                />
              </div>
              <select
                aria-label="Sort talent"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="rounded-lg border border-[#2E3240] bg-[#16181E] px-3 py-2 text-xs text-[#F4F1EA]"
              >
                <option value="popularity">Sort: Popularity</option>
                <option value="ability">Sort: Skill</option>
                <option value="salary">Sort: Lowest Fee</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedId(p.id);
                  setActionMsg(null);
                }}
                className={`text-left rounded-xl border border-[#2A2E39] bg-[#16181E] p-4 hover:border-[#E5A93C]/60 transition flex gap-3.5 items-start ${p.availability === 'Retired' ? 'opacity-55' : ''}`}
              >
                <PortraitSvg seed={p.portraitSeed} name={p.name} gender={p.gender} size={56} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-medium text-[#F4F1EA] truncate">{p.name}</h2>
                    <span className="text-[11px] font-mono tabular-nums text-[#E5A93C] shrink-0">{formatINR(p.salary)}</span>
                  </div>
                  <div className="text-xs text-[#A5A095]">
                    {p.isInfluencer ? `Influencer · ${p.influencerPlatform}` : p.role} · Age {p.age} · {p.availability}
                    {p.talentTier ? (
                      <span className={p.talentTier === 'Prodigy' ? ' text-emerald-400' : p.talentTier === 'Weak' ? ' text-red-300' : ' text-[#CFC9BC]'}>
                        {' · '}{p.talentTier === 'Weak' ? 'Raw' : p.talentTier}
                      </span>
                    ) : null}
                    {p.exclusiveContract ? ' · Signed' : ''}
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-[#CFC9BC]">
                    <span>Skill {p.ability}</span>
                    <span>Pop {p.popularity}</span>
                    <span>{formatCount(p.followers)} fol</span>
                    <span>Rel {p.relationship}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#F4F1EA]">Influencer Crossover Scouting</h2>
              <p className="text-xs text-[#A5A095] mt-0.5">
                Sign high-reach creators as affordable actors. Lower starting craft can be boosted anytime in the Acting Workshop (+8 skill).
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onRefreshInfluencers();
                setScoutErr(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5A93C]/60 bg-[#12141A] px-3.5 py-2 text-xs font-medium text-[#E5A93C] hover:bg-[#221D14] transition whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Scout New Influencers</span>
            </button>
          </div>

          {scoutErr && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/35 p-3 text-xs text-red-200">{scoutErr}</div>
          )}

          {influencerPool.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#343846] bg-[#16181E] p-8 text-center space-y-3">
              <p className="text-sm text-[#CFC9BC]">You scouted every creator in this cycle. Refresh radar to discover new talent.</p>
              <button
                type="button"
                onClick={onRefreshInfluencers}
                className="rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#111216]"
              >
                Scout New Influencers
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {influencerPool.map((inf) => {
                const fee = inf.scoutFee ?? 50000;
                return (
                  <div key={inf.id} className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start gap-3.5">
                        <PortraitSvg seed={inf.portraitSeed} name={inf.name} gender={inf.gender} size={56} />
                        <div className="flex-1 min-w-0">
                          <h3 className="font-medium text-[#F4F1EA] truncate">{inf.name}</h3>
                          <div className="text-xs text-[#E5A93C]">
                            {inf.influencerPlatform} · {inf.niche}
                          </div>
                          <div className="text-xs text-[#A5A095]">Age {inf.age} · {formatCount(inf.followers)} followers</div>
                        </div>
                      </div>
                      <p className="text-xs text-[#CFC9BC] leading-relaxed">{inf.bio}</p>
                      <div className="grid grid-cols-3 gap-2 text-center rounded-lg bg-[#111319] p-2.5 text-[11px] font-mono tabular-nums">
                        <div>
                          <div className="text-[#8E8A80]">Acting</div>
                          <div className="text-[#F4F1EA] text-sm">{inf.ability}</div>
                        </div>
                        <div>
                          <div className="text-[#8E8A80]">Reach Pop</div>
                          <div className="text-[#E5A93C] text-sm">{inf.popularity}</div>
                        </div>
                        <div>
                          <div className="text-[#8E8A80]">Fee/Film</div>
                          <div className="text-emerald-400 text-sm">{formatINR(inf.salary)}</div>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const err = onScoutInfluencer(inf.id);
                        setScoutErr(err ?? null);
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#E5A93C] py-2.5 text-xs font-semibold text-[#111216] hover:bg-[#F0B94F] transition font-mono tabular-nums"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Sign as Actor · {formatINR(fee)}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-xl rounded-xl border border-[#2E3240] bg-[#14161C] p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <PortraitSvg seed={selected.portraitSeed} name={selected.name} gender={selected.gender} size={76} />
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">{selected.name}</h2>
                  <div className="text-xs text-[#E5A93C] mt-0.5">
                    {selected.isInfluencer
                      ? `Influencer Crossover · ${selected.influencerPlatform} (${selected.niche})`
                      : `${selected.role} · ${selected.agencyName}`}{' '}
                    · {selected.personality}
                  </div>
                  <div className="text-xs text-[#A5A095] mt-0.5">
                    Age {selected.age} · {selected.availability} · Trend: {selected.trendDirection}
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close profile"
                onClick={() => setSelectedId(null)}
                className="rounded-lg border border-[#2E3240] p-2 text-[#A5A095] hover:text-[#F4F1EA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#CFC9BC] leading-relaxed">{selected.bio}</p>

            <div className="grid grid-cols-3 gap-3 text-xs font-mono tabular-nums">
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Ability</div>
                <div className="text-lg text-[#F4F1EA]">{selected.ability}</div>
              </div>
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Popularity</div>
                <div className="text-lg text-[#E5A93C]">{selected.popularity}</div>
              </div>
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Project Fee</div>
                <div className="text-base text-[#F4F1EA]">{formatINR(selected.salary)}</div>
              </div>
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Reliability</div>
                <div className="text-base text-[#F4F1EA]">{selected.reliability}%</div>
              </div>
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Ego</div>
                <div className="text-base text-[#F4F1EA]">{selected.ego}</div>
              </div>
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Relationship</div>
                <div className="text-base text-[#E5A93C]">{selected.relationship}</div>
              </div>
            </div>

            <div className="text-xs text-[#A5A095] space-y-1">
              <div>Followers: <strong className="font-mono text-[#F4F1EA]">{formatCount(selected.followers)}</strong> · Career Films with You: <strong className="font-mono text-[#F4F1EA]">{selected.careerFilmIds.length}</strong></div>
              {selected.rivalIds.length > 0 && (
                <div>Rivalries: <span className="text-red-300">{selected.rivalIds.map((id) => state.people.find((x) => x.id === id)?.name).filter(Boolean).join(', ')}</span></div>
              )}
              {selected.friendIds.length > 0 && (
                <div>Close Friends: <span className="text-emerald-300">{selected.friendIds.map((id) => state.people.find((x) => x.id === id)?.name).filter(Boolean).join(', ')}</span></div>
              )}
            </div>

            {actionMsg && (
              <div className="rounded-lg border border-red-500/40 bg-red-950/30 p-2.5 text-xs text-red-200">{actionMsg}</div>
            )}

            <div className="flex flex-wrap gap-2.5 pt-2 border-t border-[#252833]">
              <button
                type="button"
                disabled={Boolean(selected.exclusiveContract)}
                onClick={() => {
                  const err = onSignExclusive(selected.id);
                  setActionMsg(err ?? null);
                }}
                className="flex-1 rounded-lg bg-[#E5A93C] px-4 py-2.5 text-xs font-semibold text-[#111216] hover:bg-[#F0B94F] disabled:opacity-45 whitespace-nowrap"
              >
                {selected.exclusiveContract
                  ? `Exclusive (${selected.exclusiveContract.monthsRemaining}m left)`
                  : `Sign Exclusive (${formatINR(Math.round(selected.salary * 0.8))})`}
              </button>
              {selected.isInfluencer && (
                <button
                  type="button"
                  disabled={selected.ability >= 96}
                  onClick={() => {
                    const err = onTrainInfluencer(selected.id);
                    setActionMsg(err ?? null);
                  }}
                  className="rounded-lg border border-[#E5A93C]/60 bg-[#221D14] px-3.5 py-2.5 text-xs font-medium text-[#E5A93C] hover:bg-[#2E2618] disabled:opacity-40 whitespace-nowrap"
                >
                  Train Acting (+8 · ₹25K)
                </button>
              )}
              <button
                type="button"
                onClick={() => onBond(selected.id)}
                className="rounded-lg border border-[#3E4352] px-4 py-2.5 text-xs font-medium text-[#F4F1EA] hover:border-[#E5A93C] whitespace-nowrap"
              >
                Dinner (₹10K)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

