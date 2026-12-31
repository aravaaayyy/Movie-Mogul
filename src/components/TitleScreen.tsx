import { useEffect, useState } from 'react';
import { GameState } from '../sim/types';
import { ASSET_URLS } from './PortraitSvg';
import { hasSavedGame } from '../sim/save';
import { randomPersonName, randomStudioName } from '../sim/generator';
import { Film, Play, RotateCcw, Shuffle } from 'lucide-react';

const BACKGROUNDS: Array<{
  id: GameState['player']['background'];
  summary: string;
  perks: string;
}> = [
  { id: 'Indie Auteur', summary: 'Strong creative voice & balanced direction instincts.', perks: 'Creativity 42 · Leadership 28' },
  { id: 'Screenwriter', summary: 'Sharp story sense and script negotiation leverage.', perks: 'Creativity 46 · Negotiation 26' },
  { id: 'Film Student', summary: 'Festival connections and rising peer network.', perks: 'Networking 30 · Creativity 38' },
  { id: 'Assistant Director', summary: 'Production discipline and studio ops fluency.', perks: 'Leadership 38 · Business 30' },
];

export function TitleScreen({
  onStartNew,
  onContinue,
}: {
  onStartNew: (playerName: string, studioName: string, bg: GameState['player']['background']) => void;
  onContinue: () => void;
}) {
  const [mode, setMode] = useState<'title' | 'create'>('title');
  const [playerName, setPlayerName] = useState(() => randomPersonName());
  const [studioName, setStudioName] = useState(() => randomStudioName());
  const [background, setBackground] = useState<GameState['player']['background']>('Indie Auteur');
  const [bgFailed, setBgFailed] = useState(false);
  const canContinue = hasSavedGame();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (mode === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
        e.preventDefault();
        if (canContinue) {
          onContinue();
        } else {
          setMode('create');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, canContinue, onContinue]);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#0F1014] text-[#F4F1EA]">
      {!bgFailed && (
        <img
          src={ASSET_URLS.titleBg}
          alt="Art-deco movie studio backlot at twilight"
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0B0C10]/95 via-[#0B0C10]/72 to-[#0B0C10]/25" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C10]/90 via-transparent to-[#0B0C10]/40" />

      <div className="relative z-10 flex min-h-screen flex-col justify-between px-6 py-10 md:px-16 md:py-14 max-w-6xl">
        <div className="flex items-center gap-3 text-xs tracking-[0.22em] uppercase text-[#E5A93C]">
          <Film className="w-4 h-4" />
          <span>Entertainment Industry &amp; Life Simulator</span>
        </div>

        {mode === 'title' ? (
          <main className="max-w-xl my-auto py-8">
            {/* Bespoke Art-Deco SVG Marquee Emblem */}
            <svg viewBox="0 0 460 120" className="w-full max-w-[440px] mb-5" role="img" aria-label="Movie Mogul">
              <defs>
                <linearGradient id="mmGold" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#F8DA92" />
                  <stop offset="55%" stopColor="#E5A93C" />
                  <stop offset="100%" stopColor="#B87A1D" />
                </linearGradient>
              </defs>
              <line x1="0" y1="8" x2="180" y2="8" stroke="#E5A93C" strokeWidth="1.5" opacity="0.65" />
              <polygon points="190,3 196,8 190,13 184,8" fill="#E5A93C" />
              <line x1="200" y1="8" x2="360" y2="8" stroke="#E5A93C" strokeWidth="1.5" opacity="0.65" />
              <text
                x="0"
                y="68"
                fontFamily="Playfair Display, Georgia, serif"
                fontWeight="700"
                fontSize="60"
                letterSpacing="3"
                fill="url(#mmGold)"
              >
                MOVIE
              </text>
              <text
                x="2"
                y="110"
                fontFamily="Playfair Display, Georgia, serif"
                fontWeight="600"
                fontSize="44"
                letterSpacing="12"
                fill="#F4F1EA"
              >
                MOGUL
              </text>
            </svg>

            <p className="text-base md:text-lg text-[#CFC9BC] leading-relaxed mb-8 max-w-md">
              Start with ₹2 L personal savings and ₹3 L studio capital. Direct breakout films, build hit series, shape celebrity buzz, and negotiate your way to owning global streaming giants.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={() => setMode('create')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-7 py-3.5 text-sm font-semibold text-[#111216] transition hover:bg-[#F0B94F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5A93C]"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>New Career</span>
              </button>

              {canContinue && (
                <button
                  type="button"
                  onClick={onContinue}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#3E4352] bg-[#16181E]/90 px-6 py-3.5 text-sm font-medium text-[#F4F1EA] transition hover:border-[#E5A93C]/70 hover:bg-[#1E212A]"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Continue Saved Career</span>
                </button>
              )}
            </div>
          </main>
        ) : (
          <main className="my-auto max-w-xl rounded-xl border border-[#2A2E39] bg-[#13151B]/95 p-6 md:p-8 shadow-2xl">
            <h1 className="font-display text-2xl md:text-3xl font-semibold text-[#F4F1EA] mb-1">
              Launch Your Studio
            </h1>
            <p className="text-sm text-[#A5A095] mb-6">
              Starting balance: ₹2.00 L personal cash · ₹3.00 L studio capital · Fame 1/100
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!playerName.trim() || !studioName.trim()) return;
                onStartNew(playerName.trim(), studioName.trim(), background);
              }}
              className="space-y-5"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="player-name" className="text-xs font-medium text-[#CFC9BC]">
                      Filmmaker Name
                    </label>
                    <button
                      type="button"
                      onClick={() => setPlayerName(randomPersonName())}
                      className="inline-flex items-center gap-1 text-[11px] text-[#E5A93C] hover:text-[#F0B94F] transition"
                    >
                      <Shuffle className="w-3 h-3" />
                      <span>Randomize</span>
                    </button>
                  </div>
                  <input
                    id="player-name"
                    type="text"
                    required
                    maxLength={32}
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3.5 py-2.5 text-sm text-[#F4F1EA] focus:border-[#E5A93C] focus:outline-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="studio-name" className="text-xs font-medium text-[#CFC9BC]">
                      Production Banner
                    </label>
                    <button
                      type="button"
                      onClick={() => setStudioName(randomStudioName())}
                      className="inline-flex items-center gap-1 text-[11px] text-[#E5A93C] hover:text-[#F0B94F] transition"
                    >
                      <Shuffle className="w-3 h-3" />
                      <span>Randomize</span>
                    </button>
                  </div>
                  <input
                    id="studio-name"
                    type="text"
                    required
                    maxLength={36}
                    value={studioName}
                    onChange={(e) => setStudioName(e.target.value)}
                    className="w-full rounded-lg border border-[#2E3240] bg-[#0F1014] px-3.5 py-2.5 text-sm text-[#F4F1EA] focus:border-[#E5A93C] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#CFC9BC] mb-2">Background</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {BACKGROUNDS.map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setBackground(bg.id)}
                      className={`text-left rounded-lg border p-3 transition ${
                        background === bg.id
                          ? 'border-[#E5A93C] bg-[#221D14]'
                          : 'border-[#2A2E39] bg-[#16181E] hover:border-[#3E4352]'
                      }`}
                    >
                      <div className="text-sm font-medium text-[#F4F1EA]">{bg.id}</div>
                      <div className="text-xs text-[#A5A095] mt-0.5">{bg.summary}</div>
                      <div className="text-[11px] font-mono tabular-nums text-[#E5A93C] mt-1.5">{bg.perks}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setMode('title')}
                  className="text-sm text-[#A5A095] hover:text-[#F4F1EA] transition"
                >
                  Back
                </button>
                <button
                  type="submit"
                  data-start="true"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#E5A93C] px-6 py-3 text-sm font-semibold text-[#111216] transition hover:bg-[#F0B94F]"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Found Studio</span>
                </button>
              </div>
            </form>
          </main>
        )}

        <div className="text-xs text-[#9C968A] tracking-wide">
          Single-player offline career · Local autosave enabled · 10 dynamic streaming platforms
        </div>
      </div>
    </div>
  );
}
