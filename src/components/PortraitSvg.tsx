import { useState } from 'react';
import { Movie } from '../sim/types';

export const ASSET_URLS = {
  titleBg: '/src/assets/images/title_cinema_lot_1798672571033.jpg',
  soundstage: '/src/assets/images/studio_soundstage_1798672571527.jpg',
  posterAction: '/src/assets/images/poster_action_1798672573255.jpg',
  posterDrama: '/src/assets/images/poster_drama_1798672573536.jpg',
  posterScifi: '/src/assets/images/poster_scifi_1798672572375.jpg',
  pressHall: '/src/assets/images/press_auditorium_1798672572422.jpg',
};

const SKIN_TONES = ['#E7B996', '#D49E76', '#BD825B', '#9D6642', '#F0CBB0'];
const HAIR_COLORS = ['#1D1917', '#2D211C', '#4A3122', '#17181C', '#5C4639'];
const SUIT_COLORS = ['#262B38', '#3B282A', '#1F3331', '#383024', '#2C2438', '#222830'];
const BG_COLORS = ['#222531', '#2B2421', '#1D292A', '#29222E', '#242921'];

export function PortraitSvg({
  seed,
  name,
  gender = 'M',
  size = 56,
  className = '',
}: {
  seed: number;
  name: string;
  gender?: 'F' | 'M' | 'NB';
  size?: number;
  className?: string;
}) {
  const skin = SKIN_TONES[seed % SKIN_TONES.length];
  const hair = HAIR_COLORS[(seed * 3) % HAIR_COLORS.length];
  const suit = SUIT_COLORS[(seed * 5) % SUIT_COLORS.length];
  const bg = BG_COLORS[(seed * 7) % BG_COLORS.length];
  const glasses = seed % 5 === 0;
  const beard = gender === 'M' && seed % 3 === 1;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={`Portrait of ${name}`}
      className={`rounded-lg shrink-0 border border-[#2a2e39] ${className}`}
    >
      <rect width="64" height="64" fill={bg} />
      <circle cx="32" cy="18" r="24" fill="#e5a93c" opacity="0.06" />
      {/* Shoulders */}
      <path d="M10 64 C12 46, 22 42, 32 42 C42 42, 52 46, 54 64 Z" fill={suit} />
      <path d="M27 42 L32 52 L37 42 Z" fill="#f4f1ea" opacity="0.85" />
      {/* Neck */}
      <rect x="27" y="34" width="10" height="10" rx="4" fill={skin} />
      {/* Back hair for female */}
      {gender === 'F' && (
        <path d="M17 26 C17 12, 47 12, 47 26 L49 43 C44 45, 20 45, 15 43 Z" fill={hair} />
      )}
      {/* Face */}
      <ellipse cx="32" cy="26" rx="11.5" ry="13" fill={skin} />
      {/* Hair cap */}
      {gender === 'F' ? (
        <path d="M20 23 C20 12, 44 12, 44 23 C41 18, 25 18, 20 23 Z" fill={hair} />
      ) : (
        <path d="M20 22 C20 10, 44 10, 44 22 C43 17, 36 15, 29 17 C24 18, 21 20, 20 22 Z" fill={hair} />
      )}
      {/* Beard */}
      {beard && (
        <path d="M21 29 C22 37, 27 40, 32 40 C37 40, 42 37, 43 29 C40 34, 24 34, 21 29 Z" fill={hair} opacity="0.72" />
      )}
      {/* Eyes */}
      <circle cx="27.5" cy="25.5" r="1.4" fill="#16181e" />
      <circle cx="36.5" cy="25.5" r="1.4" fill="#16181e" />
      {/* Glasses */}
      {glasses && (
        <g stroke="#e5a93c" strokeWidth="1.2" fill="none" opacity="0.9">
          <rect x="23.5" y="22.8" width="7.2" height="5.2" rx="1.4" />
          <rect x="33.3" y="22.8" width="7.2" height="5.2" rx="1.4" />
          <line x1="30.7" y1="25.2" x2="33.3" y2="25.2" />
        </g>
      )}
      {/* Smile */}
      <path d="M28.5 32 Q32 34.5 35.5 32" stroke="#6c3f2e" strokeWidth="1.3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function MoviePoster({
  movie,
  compact = false,
}: {
  movie: Pick<Movie, 'title' | 'genre' | 'posterArt' | 'studioName' | 'releaseYear' | 'report'>;
  compact?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const src =
    movie.posterArt === 'action'
      ? ASSET_URLS.posterAction
      : movie.posterArt === 'scifi'
      ? ASSET_URLS.posterScifi
      : ASSET_URLS.posterDrama;

  const fallbackBg =
    movie.posterArt === 'action'
      ? 'from-[#283344] via-[#1c202a] to-[#3f2514]'
      : movie.posterArt === 'scifi'
      ? 'from-[#172844] via-[#131926] to-[#3f3119]'
      : 'from-[#2d2521] via-[#181920] to-[#352a1b]';

  return (
    <div
      className={`relative overflow-hidden rounded-lg border border-[#2a2e39] bg-gradient-to-b ${fallbackBg} select-none ${
        compact ? 'aspect-[3/4] w-20' : 'aspect-[3/4] w-full'
      }`}
    >
      {!imgFailed && (
        <img
          src={src}
          alt={`${movie.title} poster artwork`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/20" />
      <div className={`relative z-10 flex h-full flex-col justify-between ${compact ? 'p-1.5' : 'p-3.5'}`}>
        <div className="flex items-center justify-between text-[10px] tracking-wide text-[#f4f1ea]/80">
          <span className="truncate">{movie.genre}</span>
          {!compact && movie.report && (
            <span className="font-mono tabular-nums text-[#e5a93c]">{movie.report.audienceRating.toFixed(1)}</span>
          )}
        </div>
        <div>
          {!compact && (
            <div className="text-[9px] uppercase tracking-[0.18em] text-[#e5a93c]/90 mb-0.5 truncate">
              {movie.studioName}
            </div>
          )}
          <div
            className={`font-display font-semibold leading-tight text-[#f4f1ea] ${
              compact ? 'text-[10px] line-clamp-2' : 'text-lg line-clamp-2'
            }`}
          >
            {movie.title}
          </div>
          {!compact && movie.report && (
            <div className="mt-1 text-[11px] text-[#d6d0c4] truncate">
              {movie.report.verdict} · {movie.releaseYear}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
