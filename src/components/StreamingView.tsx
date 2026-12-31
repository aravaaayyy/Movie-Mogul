import { useState } from 'react';
import { AcquisitionType, GameState } from '../sim/types';
import { CRORE, formatINR } from '../sim/format';
import { Globe, Handshake, X } from 'lucide-react';

const DEAL_TYPES: AcquisitionType[] = [
  'Full Acquisition',
  'Majority Stake',
  'Minority Investment',
  'Hostile Takeover',
  'Merger',
  'Strategic Partnership',
];

export function StreamingView({
  state,
  onOpenNegotiation,
  onSubmitOffer,
  onCloseNegotiation,
  onManagePlatform,
}: {
  state: GameState;
  onOpenNegotiation: (platformId: string, dealType: AcquisitionType) => void;
  onSubmitOffer: (update: { offerEquityPrice?: number; cashPct?: number; sharesPct?: number; earnoutPct?: number; dueDiligenceDone?: boolean }) => void;
  onCloseNegotiation: () => void;
  onManagePlatform: (platformId: string, action: 'price_up' | 'price_down' | 'invest_originals' | 'cut_opex' | 'expand_intl' | 'rebrand', newName?: string) => void;
}) {
  const [selectedDealType, setSelectedDealType] = useState<AcquisitionType>('Minority Investment');
  const [offerCrore, setOfferCrore] = useState<number>(100);
  const [cashPct, setCashPct] = useState<number>(70);
  const [sharesPct, setSharesPct] = useState<number>(20);
  const [earnoutPct, setEarnoutPct] = useState<number>(10);

  const activePlatforms = [...state.platforms]
    .filter((p) => p.status !== 'Collapsed' && p.status !== 'Merged')
    .sort((a, b) => b.subscribers - a.subscribers);
  const exitedPlatforms = [...state.platforms].filter((p) => p.status === 'Collapsed' || p.status === 'Merged');
  const sortedPlatforms = [...activePlatforms, ...exitedPlatforms];
  const neg = state.activeNegotiation;
  const negPlatform = neg ? state.platforms.find((p) => p.id === neg.platformId) : null;
  const owned = activePlatforms.filter((p) => p.ownedByPlayer);

  const openDeal = (platformId: string, dealType: AcquisitionType) => {
    const p = state.platforms.find((x) => x.id === platformId);
    if (p) {
      const stake = dealType === 'Full Acquisition' ? 1 : dealType === 'Majority Stake' ? 0.55 : dealType === 'Hostile Takeover' ? 0.51 : dealType === 'Merger' ? 0.5 : 0.2;
      setOfferCrore(Math.max(10, Math.round((p.equityValue * stake * 1.05) / CRORE)));
      setCashPct(70);
      setSharesPct(20);
      setEarnoutPct(10);
    }
    onOpenNegotiation(platformId, dealType);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F1EA]">OTT Streaming Industry</h1>
          <p className="text-sm text-[#A5A095] mt-0.5">
            {activePlatforms.length} active streaming apps{exitedPlatforms.length > 0 ? ` · ${exitedPlatforms.length} exited` : ''} · Hit series boost platform popularity; new entrants launch and weak apps exit every 2–3 years.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="deal-type-select" className="text-[#A5A095]">Default Structure:</label>
          <select
            id="deal-type-select"
            value={selectedDealType}
            onChange={(e) => setSelectedDealType(e.target.value as AcquisitionType)}
            className="rounded-lg border border-[#2E3240] bg-[#16181E] px-3 py-2 text-xs text-[#F4F1EA]"
          >
            {DEAL_TYPES.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      </div>

      {/* Market Share Bar */}
      <section className="rounded-xl border border-[#2A2E39] bg-[#16181E] p-5 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#F4F1EA]">Global Subscriber Market Share</span>
          <span className="font-mono tabular-nums text-[#A5A095]">
            Total {activePlatforms.reduce((s, p) => s + p.subscribers, 0).toFixed(1)}M subscribers
          </span>
        </div>
        <div className="flex h-4 w-full overflow-hidden rounded-md bg-[#0F1014]">
          {activePlatforms.map((p) => (
            <div
              key={p.id}
              title={`${p.name}: ${p.marketShare}%`}
              style={{ width: `${p.marketShare}%`, backgroundColor: p.accentColor }}
              className="h-full transition-all border-r border-[#0F1014]"
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#CFC9BC]">
          {activePlatforms.slice(0, 6).map((p) => (
            <span key={p.id} className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: p.accentColor }} />
              {p.name} {p.marketShare}%
            </span>
          ))}
        </div>
      </section>

      {/* Post-Acquisition Owned Platform Control */}
      {owned.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">Your Streaming Platforms</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {owned.map((p) => (
              <div key={p.id} className="rounded-xl border border-[#E5A93C]/45 bg-[#191712] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-xl font-semibold text-[#F4F1EA]">{p.name}</h3>
                    <div className="text-xs text-[#E5A93C]">Owned {p.playerStakePct}% · CEO: {p.ceoName}</div>
                  </div>
                  <div className="text-right font-mono tabular-nums text-xs">
                    <div>{p.subscribers.toFixed(1)}M subs</div>
                    <div className="text-[#E5A93C]">₹{p.monthlyPrice}/mo</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => onManagePlatform(p.id, 'price_up')} className="rounded border border-[#3E4352] px-2.5 py-1.5 text-xs hover:border-[#E5A93C]">Price +₹20</button>
                  <button type="button" onClick={() => onManagePlatform(p.id, 'price_down')} className="rounded border border-[#3E4352] px-2.5 py-1.5 text-xs hover:border-[#E5A93C]">Price -₹20</button>
                  <button type="button" onClick={() => onManagePlatform(p.id, 'invest_originals')} className="rounded border border-[#3E4352] px-2.5 py-1.5 text-xs hover:border-[#E5A93C]">Invest Originals</button>
                  <button type="button" onClick={() => onManagePlatform(p.id, 'cut_opex')} className="rounded border border-[#3E4352] px-2.5 py-1.5 text-xs hover:border-[#E5A93C]">Cut OpEx 8%</button>
                  <button type="button" onClick={() => onManagePlatform(p.id, 'expand_intl')} className="rounded border border-[#3E4352] px-2.5 py-1.5 text-xs hover:border-[#E5A93C]">Expand Global</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Full OTT Market Table */}
      <div className="overflow-x-auto rounded-xl border border-[#2A2E39] bg-[#16181E]">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#252833] text-[#8E8A80]">
              <th className="p-3.5">Platform</th>
              <th className="p-3.5">Tier / Status</th>
              <th className="p-3.5 text-right">Subs (M)</th>
              <th className="p-3.5 text-right">Share</th>
              <th className="p-3.5 text-right">Annual Rev</th>
              <th className="p-3.5 text-right">Debt</th>
              <th className="p-3.5 text-right">Enterprise Val</th>
              <th className="p-3.5 text-right">Equity Val</th>
              <th className="p-3.5 text-right">M&amp;A</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#20232D]">
            {sortedPlatforms.map((p) => {
              const exited = p.status === 'Collapsed' || p.status === 'Merged';
              return (
                <tr key={p.id} className={exited ? 'opacity-50' : 'hover:bg-[#1C1F28]'}>
                  <td className="p-3.5">
                    <div className="font-medium text-[#F4F1EA] flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: p.accentColor }} />
                      <span>{p.name}</span>
                      {p.launchedYear && !exited && (
                        <span className="text-[10px] font-mono text-emerald-400">NEW · {p.launchedYear}</span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#8E8A80]">Owner: {p.owner.name} ({p.owner.personality})</div>
                  </td>
                  <td className="p-3.5 text-[#CFC9BC]">
                    {p.tier} · {p.status}{p.exitedYear ? ` (${p.exitedYear})` : ''}
                    {p.playerStakePct > 0 && <div className="text-[#E5A93C] text-[11px] font-mono">You own {p.playerStakePct}%</div>}
                  </td>
                  <td className="p-3.5 text-right font-mono tabular-nums text-[#F4F1EA]">{exited ? '—' : p.subscribers.toFixed(1)}</td>
                  <td className="p-3.5 text-right font-mono tabular-nums">{exited ? '0%' : `${p.marketShare}%`}</td>
                  <td className="p-3.5 text-right font-mono tabular-nums text-[#CFC9BC]">{exited ? '—' : formatINR(p.annualRevenue)}</td>
                  <td className="p-3.5 text-right font-mono tabular-nums text-red-300">{exited ? '—' : formatINR(p.debt)}</td>
                  <td className="p-3.5 text-right font-mono tabular-nums">{exited ? '—' : formatINR(p.enterpriseValue)}</td>
                  <td className="p-3.5 text-right font-mono tabular-nums text-[#E5A93C] font-medium">{exited ? '—' : formatINR(p.equityValue)}</td>
                  <td className="p-3.5 text-right">
                    {exited ? (
                      <span className="text-[11px] text-[#8E8A80]">Exited</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openDeal(p.id, selectedDealType)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5A93C]/50 px-2.5 py-1.5 text-[11px] text-[#E5A93C] hover:bg-[#E5A93C] hover:text-[#111216] transition whitespace-nowrap"
                      >
                        <Handshake className="w-3 h-3" />
                        <span>Negotiate</span>
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* M&A Negotiation Modal */}
      {neg && negPlatform && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl border border-[#2E3240] bg-[#14161C] p-6 space-y-5 shadow-2xl my-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs uppercase tracking-[0.16em] text-[#E5A93C] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" />
                  <span>{neg.dealType} · Round {neg.round}/{neg.maxRounds}</span>
                </div>
                <h2 className="font-display text-2xl font-semibold text-[#F4F1EA] mt-0.5">
                  {negPlatform.name} ({neg.targetStakePct}% stake)
                </h2>
                <div className="text-xs text-[#A5A095]">
                  Seller: {negPlatform.owner.name} · {negPlatform.owner.personality} · Willingness to sell: {negPlatform.owner.willingnessToSell}/100
                </div>
              </div>
              <button
                type="button"
                aria-label="Close negotiation"
                onClick={onCloseNegotiation}
                className="rounded-lg border border-[#2E3240] p-2 text-[#A5A095] hover:text-[#F4F1EA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs font-mono tabular-nums">
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Enterprise Value</div>
                <div className="text-base text-[#F4F1EA]">{formatINR(negPlatform.enterpriseValue)}</div>
              </div>
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Equity Value</div>
                <div className="text-base text-[#E5A93C]">{formatINR(negPlatform.equityValue)}</div>
              </div>
              <div className="rounded-lg bg-[#1C1F27] p-3">
                <div className="text-[#8E8A80]">Your Studio Cash</div>
                <div className="text-base text-[#F4F1EA]">{formatINR(state.studio.cash)}</div>
              </div>
            </div>

            <div className="rounded-lg border border-[#2E3240] bg-[#101217] p-4 text-sm text-[#E9E4D8] leading-relaxed">
              “{neg.ownerMessage}”
              {neg.ownerCounterOffer && (
                <div className="mt-2 text-xs font-mono tabular-nums text-[#E5A93C]">
                  Seller counteroffer for {neg.targetStakePct}% stake: {formatINR(neg.ownerCounterOffer)}
                </div>
              )}
            </div>

            {neg.status !== 'Accepted' && neg.status !== 'Rejected' && (
              <div className="space-y-4">
                <div>
                  <label htmlFor="ma-offer-cr" className="block text-xs text-[#CFC9BC] mb-1">
                    Your Equity Offer (₹ Crores)
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      id="ma-offer-cr"
                      type="number"
                      min={1}
                      value={offerCrore}
                      onChange={(e) => setOfferCrore(Math.max(1, Number(e.target.value)))}
                      className="w-44 rounded-lg border border-[#2E3240] bg-[#0F1014] px-3 py-2 text-sm font-mono text-[#F4F1EA]"
                    />
                    <span className="text-xs font-mono tabular-nums text-[#A5A095]">
                      = {formatINR(offerCrore * CRORE)} (Upfront cash needed: {formatINR((offerCrore * CRORE * cashPct) / 100)})
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <label htmlFor="ma-cash" className="text-[#CFC9BC] block mb-1">Cash {cashPct}%</label>
                    <input id="ma-cash" type="range" min={20} max={100} value={cashPct} onChange={(e) => {
                      const v = Number(e.target.value);
                      setCashPct(v);
                      setSharesPct(Math.max(0, 100 - v - earnoutPct));
                    }} className="w-full" />
                  </div>
                  <div>
                    <label htmlFor="ma-shares" className="text-[#CFC9BC] block mb-1">Shares {sharesPct}%</label>
                    <input id="ma-shares" type="range" min={0} max={50} value={sharesPct} onChange={(e) => {
                      const v = Number(e.target.value);
                      setSharesPct(v);
                      setEarnoutPct(Math.max(0, 100 - cashPct - v));
                    }} className="w-full" />
                  </div>
                  <div>
                    <label htmlFor="ma-earn" className="text-[#CFC9BC] block mb-1">Earnout {earnoutPct}%</label>
                    <input id="ma-earn" type="range" min={0} max={40} value={earnoutPct} onChange={(e) => setEarnoutPct(Number(e.target.value))} className="w-full" />
                  </div>
                </div>

                <div className="flex flex-wrap justify-between items-center gap-3 pt-2 border-t border-[#252833]">
                  <button
                    type="button"
                    onClick={onCloseNegotiation}
                    className="rounded-lg border border-[#3E4352] px-4 py-2 text-xs text-[#CFC9BC]"
                  >
                    Walk Away
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSubmitOffer({
                        offerEquityPrice: offerCrore * CRORE,
                        cashPct,
                        sharesPct,
                        earnoutPct,
                        dueDiligenceDone: true,
                      })
                    }
                    className="rounded-lg bg-[#E5A93C] px-6 py-2.5 text-xs font-semibold text-[#111216] hover:bg-[#F0B94F]"
                  >
                    Submit Binding Offer
                  </button>
                </div>
              </div>
            )}

            {(neg.status === 'Accepted' || neg.status === 'Rejected') && (
              <div className="flex items-center justify-between pt-2 border-t border-[#252833]">
                <span className={`text-xs font-medium ${neg.status === 'Accepted' ? 'text-emerald-400' : 'text-red-400'}`}>
                  Shareholders: {neg.shareholderApproval} · Regulators: {neg.regulatoryApproval}
                </span>
                <button
                  type="button"
                  onClick={onCloseNegotiation}
                  className="rounded-lg bg-[#E5A93C] px-5 py-2 text-xs font-semibold text-[#111216]"
                >
                  Close Boardroom
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
