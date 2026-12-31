import { useState } from 'react';
import { GameState } from '../sim/types';
import { LAKH, formatINR } from '../sim/format';
import { Award, Car, Heart, Home, Plane, Trophy } from 'lucide-react';

export function AwardsView({
  state,
  onCampaign,
  onRetireLegacy,
}: {
  state: GameState;
  onCampaign: () => string | undefined;
  onRetireLegacy: () => void;
}) {
  const [err, setErr] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F1EA]">Awards &amp; Hall of Fame</h1>
          <p className="text-sm text-[#A5A095] mt-0.5">
            Annual Golden Reel Academy Awards, historical career archive, and generational legacy.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setErr(onCampaign() ?? null)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2.5 text-xs font-semibold text-[#111216] hover:bg-[#F0B94F] whitespace-nowrap"
        >
          <Trophy className="w-4 h-4" />
          <span>Run Awards Campaign (₹75K)</span>
        </button>
      </div>

      {err && <div className="rounded-lg border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-200">{err}</div>}

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono tabular-nums">
        <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
          <div className="text-xs font-sans text-[#A5A095]">Golden Reel Trophies</div>
          <div className="text-2xl font-semibold text-[#E5A93C] mt-1">{state.player.awardsWon}</div>
        </div>
        <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
          <div className="text-xs font-sans text-[#A5A095]">Current Year Campaign Boost</div>
          <div className="text-2xl font-semibold text-[#F4F1EA] mt-1">+{state.awardCampaignBoost}</div>
        </div>
        <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
          <div className="text-xs font-sans text-[#A5A095]">Generation / Legacy Bonus</div>
          <div className="text-2xl font-semibold text-[#F4F1EA] mt-1">Gen {state.player.generation} (+{state.player.legacyBonus})</div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">Ceremony History</h2>
        {state.awardsHistory.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#343846] bg-[#16181E] p-6 text-center text-sm text-[#CFC9BC]">
            The Golden Reel Academy Awards run automatically at the end of Week 52 each year.
          </div>
        ) : (
          <div className="space-y-4">
            {state.awardsHistory.map((c) => (
              <div key={c.year} className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xl font-semibold text-[#F4F1EA]">
                    {c.ceremonyName} {c.year}
                  </h3>
                  <span className="font-mono text-xs text-[#E5A93C]">{c.playerWins} Studio Wins</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                  {c.nominations.map((n) => (
                    <div
                      key={`${c.year}-${n.category}`}
                      className={`rounded-lg border p-3 ${
                        n.isPlayer && n.won
                          ? 'border-[#E5A93C] bg-[#221D14]'
                          : 'border-[#252833] bg-[#12141A]'
                      }`}
                    >
                      <div className="text-[#8E8A80] flex items-center justify-between">
                        <span>{n.category}</span>
                        {n.isPlayer && n.won && <Award className="w-3.5 h-3.5 text-[#E5A93C]" />}
                      </div>
                      <div className="text-[#F4F1EA] font-medium mt-1 truncate">{n.nomineeName}</div>
                      <div className="text-[#A5A095] truncate">{n.projectTitle}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">Permanent Hall of Fame</h2>
          <button
            type="button"
            onClick={onRetireLegacy}
            className="rounded-lg border border-[#3E4352] px-3.5 py-2 text-xs text-[#CFC9BC] hover:border-[#E5A93C]"
          >
            Pass Torch to Next Generation
          </button>
        </div>
        <div className="divide-y divide-[#232732]">
          {state.history.map((h) => (
            <div key={h.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-[#E5A93C] font-mono mr-2">{h.year} · W{h.week}</span>
                <span className="font-medium text-[#F4F1EA]">{h.title}</span>
                <div className="text-[#A5A095] mt-0.5">{h.summary}</div>
              </div>
              {h.value !== undefined && (
                <span className="font-mono tabular-nums text-[#CFC9BC] shrink-0">{formatINR(h.value)}</span>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function LifestyleView({
  state,
  onTrain,
  onBuyAsset,
  onNurtureRel,
}: {
  state: GameState;
  onTrain: (skill: 'creativity' | 'leadership' | 'negotiation' | 'networking' | 'businessIntelligence') => string | undefined;
  onBuyAsset: (assetId: string) => string | undefined;
  onNurtureRel: (relId: string, action: 'spend' | 'marry' | 'child') => void;
}) {
  const [err, setErr] = useState<string | null>(null);
  const skills: Array<{ key: 'creativity' | 'leadership' | 'negotiation' | 'networking' | 'businessIntelligence'; label: string }> = [
    { key: 'creativity', label: 'Creativity' },
    { key: 'leadership', label: 'Leadership' },
    { key: 'negotiation', label: 'Negotiation' },
    { key: 'networking', label: 'Networking' },
    { key: 'businessIntelligence', label: 'Business Intelligence' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#F4F1EA]">Personal Life &amp; Legacy</h1>
        <p className="text-sm text-[#A5A095] mt-0.5">
          {state.player.name} · Age {state.player.age} · Personal Cash{' '}
          <span className="font-mono tabular-nums text-[#E5A93C]">{formatINR(state.player.personalCash)}</span>
          {state.player.married ? ` · Married to ${state.player.spouseName}` : ''}
        </p>
      </div>

      {err && <div className="rounded-lg border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-200">{err}</div>}

      {/* Skills */}
      <section className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-5 space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#F4F1EA]">Filmmaker Attributes</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {skills.map((s) => (
            <div key={s.key} className="rounded-lg bg-[#12141A] border border-[#252833] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CFC9BC]">{s.label}</span>
                <span className="font-mono tabular-nums text-[#E5A93C] font-semibold">{state.player[s.key]}</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#242834] overflow-hidden">
                <div className="h-full bg-[#E5A93C]" style={{ width: `${state.player[s.key]}%` }} />
              </div>
              <button
                type="button"
                onClick={() => setErr(onTrain(s.key) ?? null)}
                className="w-full rounded border border-[#3E4352] py-1.5 text-[11px] text-[#F4F1EA] hover:border-[#E5A93C]"
              >
                Train +4 (₹20K)
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Assets */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">Homes, Cars &amp; Lifestyle</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {state.assets.map((a) => {
            const Icon = a.category === 'Home' ? Home : a.category === 'Car' ? Car : a.category === 'Jet' ? Plane : Award;
            return (
              <div key={a.id} className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 text-[#F4F1EA] font-medium">
                      <Icon className="w-4 h-4 text-[#E5A93C] shrink-0" />
                      <span>{a.name}</span>
                    </div>
                    <span className="text-xs text-[#8E8A80]">{a.category}</span>
                  </div>
                  <p className="text-xs text-[#CFC9BC] mt-1.5">{a.description}</p>
                  <div className="mt-2 text-[11px] font-mono tabular-nums text-[#A5A095]">
                    Fame +{a.fameBonus} · Net +{a.networkingBonus} · Upkeep {formatINR(a.monthlyUpkeep)}/mo
                  </div>
                </div>
                <button
                  type="button"
                  disabled={a.owned}
                  onClick={() => setErr(onBuyAsset(a.id) ?? null)}
                  className="w-full rounded-lg bg-[#E5A93C] py-2 text-xs font-semibold text-[#111216] hover:bg-[#F0B94F] disabled:opacity-45 font-mono tabular-nums"
                >
                  {a.owned ? 'Owned' : `Purchase · ${formatINR(a.cost)}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Relationships */}
      <section className="space-y-3">
        <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">Relationships &amp; Family</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.relationships.map((r) => (
            <div key={r.id} className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 font-medium text-[#F4F1EA]">
                    <Heart className="w-4 h-4 text-[#E5A93C]" />
                    <span>{r.name}</span>
                  </div>
                  <div className="text-xs text-[#A5A095]">{r.kind} · {r.status}</div>
                </div>
                <span className="font-mono tabular-nums text-xs text-[#E5A93C]">{r.closeness}/100</span>
              </div>
              <div className="text-xs text-[#CFC9BC]">{r.perk}</div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNurtureRel(r.id, 'spend')}
                  className="rounded-md border border-[#3E4352] px-3 py-1.5 text-xs hover:border-[#E5A93C]"
                >
                  Spend Time (+10)
                </button>
                {r.kind === 'Romantic' && r.closeness >= 75 && !state.player.married && (
                  <button
                    type="button"
                    onClick={() => onNurtureRel(r.id, 'marry')}
                    className="rounded-md bg-[#E5A93C] px-3 py-1.5 text-xs font-semibold text-[#111216]"
                  >
                    Propose Marriage
                  </button>
                )}
                {r.isSpouse && (
                  <button
                    type="button"
                    onClick={() => onNurtureRel(r.id, 'child')}
                    className="rounded-md border border-[#E5A93C]/50 px-3 py-1.5 text-xs text-[#E5A93C]"
                  >
                    Expand Family
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        {state.player.children.length > 0 && (
          <div className="text-xs text-[#CFC9BC]">
            Children / Heirs: {state.player.children.map((c) => `${c.name} (Age ${c.age})`).join(', ')}
          </div>
        )}
      </section>
    </div>
  );
}

export function FinanceView({
  state,
  onLoan,
  onTransfer,
}: {
  state: GameState;
  onLoan: (amount: number, kind: 'borrow' | 'repay') => string | undefined;
  onTransfer: (amount: number, dir: 'invest' | 'dividend') => string | undefined;
}) {
  const [amountLakh, setAmountLakh] = useState(2);
  const [err, setErr] = useState<string | null>(null);

  const ledger = state.ledger;
  const maxVal = Math.max(5 * LAKH, ...ledger.map((l) => Math.max(l.studioCash, l.personalCash)));
  const chartPoints = ledger
    .map((l, i) => {
      const x = ledger.length <= 1 ? 0 : (i / (ledger.length - 1)) * 560;
      const y = 120 - (Math.max(0, l.studioCash) / maxVal) * 100;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#F4F1EA]">Finance &amp; Consolidated Ledger</h1>
        <p className="text-sm text-[#A5A095] mt-0.5">
          Separate personal and studio balances, debt facilities, taxes, and dividend payouts.
        </p>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 font-mono tabular-nums">
        <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
          <div className="text-xs font-sans text-[#A5A095]">Studio Cash</div>
          <div className="text-2xl font-semibold text-[#F4F1EA] mt-1">{formatINR(state.studio.cash)}</div>
        </div>
        <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
          <div className="text-xs font-sans text-[#A5A095]">Studio Debt ({state.studio.interestRateAnnual}%)</div>
          <div className="text-2xl font-semibold text-red-300 mt-1">{formatINR(state.studio.debt)}</div>
        </div>
        <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
          <div className="text-xs font-sans text-[#A5A095]">Personal Cash</div>
          <div className="text-2xl font-semibold text-[#E5A93C] mt-1">{formatINR(state.player.personalCash)}</div>
        </div>
        <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
          <div className="text-xs font-sans text-[#A5A095]">Lifetime Taxes Paid</div>
          <div className="text-2xl font-semibold text-[#CFC9BC] mt-1">{formatINR(state.studio.taxesPaidTotal)}</div>
        </div>
      </section>

      {err && <div className="rounded-lg border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-200">{err}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 rounded-xl border border-[#2A2E39] bg-[#16181E] p-5 space-y-3">
          <h2 className="font-display text-xl font-semibold text-[#F4F1EA]">Studio Cash Trajectory</h2>
          <svg viewBox="0 0 580 140" className="w-full h-40 overflow-visible" role="img" aria-label="Studio cash chart">
            <line x1="0" y1="120" x2="560" y2="120" stroke="#2A2E39" strokeWidth="1" />
            <line x1="0" y1="70" x2="560" y2="70" stroke="#242833" strokeWidth="1" strokeDasharray="3 3" />
            <line x1="0" y1="20" x2="560" y2="20" stroke="#242833" strokeWidth="1" strokeDasharray="3 3" />
            {ledger.length > 1 && (
              <polyline fill="none" stroke="#E5A93C" strokeWidth="2.5" points={chartPoints} />
            )}
          </svg>
        </section>

        <section className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-5 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#F4F1EA]">Capital Desk</h2>
          <div>
            <label htmlFor="fin-amt" className="block text-xs text-[#CFC9BC] mb-1">Amount (₹ Lakhs)</label>
            <input
              id="fin-amt"
              type="number"
              min={0.5}
              step={0.5}
              value={amountLakh}
              onChange={(e) => setAmountLakh(Math.max(0.5, Number(e.target.value)))}
              className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm font-mono text-[#F4F1EA]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setErr(onLoan(amountLakh * LAKH, 'borrow') ?? null)} className="rounded-lg bg-[#E5A93C] py-2 text-xs font-semibold text-[#111216]">Borrow Loan</button>
            <button type="button" onClick={() => setErr(onLoan(amountLakh * LAKH, 'repay') ?? null)} className="rounded-lg border border-[#3E4352] py-2 text-xs text-[#F4F1EA]">Repay Debt</button>
            <button type="button" onClick={() => setErr(onTransfer(amountLakh * LAKH, 'invest') ?? null)} className="rounded-lg border border-[#3E4352] py-2 text-xs text-[#F4F1EA]">Inject Personal</button>
            <button type="button" onClick={() => setErr(onTransfer(amountLakh * LAKH, 'dividend') ?? null)} className="rounded-lg border border-[#3E4352] py-2 text-xs text-[#F4F1EA]">Draw Dividend</button>
          </div>
        </section>
      </div>

      <section className="overflow-x-auto rounded-xl border border-[#2A2E39] bg-[#16181E]">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#252833] text-[#8E8A80]">
              <th className="p-3">Date</th>
              <th className="p-3">Entry</th>
              <th className="p-3 text-right">Revenue</th>
              <th className="p-3 text-right">Expenses</th>
              <th className="p-3 text-right">Net</th>
              <th className="p-3 text-right">Studio Cash</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#20232D] font-mono tabular-nums">
            {[...ledger].reverse().slice(0, 20).map((row, idx) => (
              <tr key={`${row.year}-${row.week}-${idx}`}>
                <td className="p-3 text-[#A5A095]">W{row.week} {row.year}</td>
                <td className="p-3 font-sans text-[#F4F1EA]">{row.label}</td>
                <td className="p-3 text-right text-emerald-400">{formatINR(row.revenue)}</td>
                <td className="p-3 text-right text-red-300">{formatINR(row.expenses)}</td>
                <td className={`p-3 text-right ${row.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{formatINR(row.netProfit, { signed: true })}</td>
                <td className="p-3 text-right text-[#E5A93C]">{formatINR(row.studioCash)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
