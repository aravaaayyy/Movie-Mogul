import { useState } from 'react';
import { GameState } from '../sim/types';
import { formatINR } from '../sim/format';
import { buildRivalCollaboration } from '../sim/engine';
import { Building2, Check } from 'lucide-react';

export function StudioView({
  state,
  onUpgrade,
  onAcquireRival,
}: {
  state: GameState;
  onUpgrade: (upgradeId: string) => string | undefined;
  onAcquireRival: (rivalId: string) => string | undefined;
}) {
  const [err, setErr] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#F4F1EA]">Studio &amp; Empire</h1>
        <p className="text-sm text-[#A5A095] mt-0.5">
          Expand facilities, boost concurrent slate capacity, and acquire rival production banners and agencies.
        </p>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 font-mono tabular-nums">
        <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
          <div className="text-xs font-sans text-[#A5A095]">Studio Valuation</div>
          <div className="text-2xl font-semibold text-[#E5A93C] mt-1">{formatINR(state.studio.valuation)}</div>
        </div>
        <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
          <div className="text-xs font-sans text-[#A5A095]">Staff &amp; Capacity</div>
          <div className="text-2xl font-semibold text-[#F4F1EA] mt-1">
            {state.studio.staffCount} <span className="text-xs font-sans text-[#8E8A80]">staff · {state.studio.maxConcurrentProjects} slots</span>
          </div>
        </div>
        <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
          <div className="text-xs font-sans text-[#A5A095]">Monthly Overhead</div>
          <div className="text-2xl font-semibold text-[#F4F1EA] mt-1">{formatINR(state.studio.monthlyOverhead)}</div>
        </div>
        <div className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-4">
          <div className="text-xs font-sans text-[#A5A095]">Owned Subsidiaries</div>
          <div className="text-2xl font-semibold text-[#F4F1EA] mt-1">
            {state.rivals.filter((r) => r.ownedByPlayer).length + state.platforms.filter((p) => p.ownedByPlayer).length}
          </div>
        </div>
      </section>

      {err && (
        <div className="rounded-lg border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">{err}</div>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">Facility &amp; Department Upgrades</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {state.studio.upgrades.map((u) => {
            const nextCost = Math.round(u.cost * Math.pow(1.9, u.level));
            const maxed = u.level >= u.maxLevel;
            return (
              <div key={u.id} className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-medium text-[#F4F1EA]">{u.name}</h3>
                    <span className="font-mono text-xs text-[#E5A93C] shrink-0">Lv {u.level}/{u.maxLevel}</span>
                  </div>
                  <div className="text-[11px] text-[#8E8A80] mt-0.5">{u.category}</div>
                  <p className="text-xs text-[#CFC9BC] mt-2 leading-relaxed">{u.description}</p>
                  <div className="mt-3 text-[11px] font-mono tabular-nums text-[#A5A095] space-y-0.5">
                    <div>Upkeep: +{formatINR(u.monthlyUpkeep)}/mo</div>
                    <div>
                      Bonuses: {u.qualityBonus > 0 ? `+${u.qualityBonus} quality ` : ''}
                      {u.marketingBonus > 0 ? `+${u.marketingBonus} mkt ` : ''}
                      {u.slotBonus > 0 ? `+${u.slotBonus} slot` : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={maxed}
                  onClick={() => setErr(onUpgrade(u.id) ?? null)}
                  className="w-full rounded-lg bg-[#E5A93C] py-2.5 text-xs font-semibold text-[#111216] hover:bg-[#F0B94F] disabled:opacity-40 font-mono tabular-nums"
                >
                  {maxed ? 'Max Level Reached' : `Upgrade · ${formatINR(nextCost)}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">Rival Studios, Agencies &amp; Distributors</h2>
        <div className="overflow-x-auto rounded-xl border border-[#2A2E39] bg-[#16181E]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#252833] text-[#8E8A80]">
                <th className="p-3.5">Company</th>
                <th className="p-3.5">Division</th>
                <th className="p-3.5 text-right">Annual Rev</th>
                <th className="p-3.5">Co-Production Perks</th>
                <th className="p-3.5 text-right">Rep</th>
                <th className="p-3.5 text-right">Acquisition Price</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#20232D]">
              {state.rivals.map((r) => {
                const terms = buildRivalCollaboration(r, r.specialty);
                return (
                  <tr key={r.id} className="hover:bg-[#1C1F28]">
                    <td className="p-3.5 font-medium text-[#F4F1EA]">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-[#E5A93C] shrink-0" />
                        <span>{r.name}</span>
                      </div>
                    </td>
                    <td className="p-3.5 text-[#CFC9BC]">{r.type} · {r.specialty}</td>
                    <td className="p-3.5 text-right font-mono tabular-nums text-[#CFC9BC]">{formatINR(r.annualRevenue)}</td>
                    <td className="p-3.5 font-mono tabular-nums text-[#A5A095]">
                      {r.ownedByPlayer ? (
                        <span className="font-sans text-[#8E8A80]">In-house</span>
                      ) : (
                        <span>
                          <strong className="text-emerald-400">{terms.costSharePct}%</strong> budget · +{terms.qualityBonus} qual · {terms.revenueSharePct}% rev share
                        </span>
                      )}
                    </td>
                    <td className="p-3.5 text-right font-mono tabular-nums">{r.reputation}</td>
                    <td className="p-3.5 text-right font-mono tabular-nums text-[#E5A93C]">{formatINR(r.acquisitionPrice)}</td>
                    <td className="p-3.5 text-right">
                      {r.ownedByPlayer ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                          <Check className="w-3.5 h-3.5" /> Owned
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setErr(onAcquireRival(r.id) ?? null)}
                          className="rounded-md border border-[#E5A93C]/50 px-3 py-1.5 text-xs text-[#E5A93C] hover:bg-[#E5A93C] hover:text-[#111216] transition"
                        >
                          Acquire
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
