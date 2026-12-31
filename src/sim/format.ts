const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const LAKH = 100_000;
export const CRORE = 10_000_000;

export function formatINR(amount: number, opts?: { compact?: boolean; signed?: boolean }): string {
  const compact = opts?.compact ?? true;
  const signed = opts?.signed ?? false;
  const abs = Math.abs(Math.round(amount));
  const prefix = amount < 0 ? '-₹' : signed && amount > 0 ? '+₹' : '₹';

  if (!compact) {
    return `${prefix}${abs.toLocaleString('en-IN')}`;
  }

  if (abs >= CRORE * 1000) {
    const cr = abs / CRORE;
    return `${prefix}${cr.toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr`;
  }
  if (abs >= CRORE * 10) {
    const cr = abs / CRORE;
    return `${prefix}${cr.toFixed(1)} Cr`;
  }
  if (abs >= CRORE) {
    const cr = abs / CRORE;
    return `${prefix}${cr.toFixed(2)} Cr`;
  }
  if (abs >= LAKH) {
    const l = abs / LAKH;
    return `${prefix}${l.toFixed(l >= 10 ? 1 : 2)} L`;
  }
  return `${prefix}${abs.toLocaleString('en-IN')}`;
}

export function formatCount(num: number): string {
  const abs = Math.abs(num);
  if (abs >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return `${Math.round(num)}`;
}

export function formatWeekLabel(week: number, year: number): string {
  const monthIdx = Math.min(11, Math.floor(((week - 1) / 52) * 12));
  return `Wk ${week} · ${MONTHS[monthIdx]} ${year}`;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
