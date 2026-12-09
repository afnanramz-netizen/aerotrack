import type { SavedFlight } from './supabase/data';

/**
 * Spotter badges, derived entirely from saved flights the user already has —
 * no new tables, no new writes. Each badge tracks one metric computed from
 * the saved-flights list and unlocks once that metric reaches its target.
 */

export type SpotterMetric = 'total' | 'countries' | 'notes' | 'nightOwl';

export interface SpotterBadgeDef {
  id: string;
  title: string;
  description: string;
  metric: SpotterMetric;
  target: number;
}

export const SPOTTER_BADGES: readonly SpotterBadgeDef[] = [
  { id: 'first-contact', title: 'First Contact', description: 'Save your first flight.', metric: 'total', target: 1 },
  { id: 'logbook', title: 'Logbook', description: 'Save 5 flights.', metric: 'total', target: 5 },
  { id: 'frequent-flyer', title: 'Frequent Flyer', description: 'Save 15 flights.', metric: 'total', target: 15 },
  { id: 'ace-collector', title: 'Ace Collector', description: 'Save 30 flights.', metric: 'total', target: 30 },
  {
    id: 'globetrotter',
    title: 'Globetrotter',
    description: 'Save flights registered in 5 different countries.',
    metric: 'countries',
    target: 5,
  },
  {
    id: 'world-traveler',
    title: 'World Traveler',
    description: 'Save flights registered in 10 different countries.',
    metric: 'countries',
    target: 10,
  },
  { id: 'note-taker', title: 'Note Taker', description: 'Add a note to 3 saved flights.', metric: 'notes', target: 3 },
  {
    id: 'night-shift',
    title: 'Night Shift',
    description: 'Save a flight between 22:00 and 05:00 UTC.',
    metric: 'nightOwl',
    target: 1,
  },
];

export interface SpotterStats {
  total: number;
  countries: number;
  notes: number;
  nightOwl: number;
}

export function computeSpotterStats(items: readonly Pick<SavedFlight, 'originCountry' | 'note' | 'createdAt'>[]): SpotterStats {
  const countries = new Set<string>();
  let notes = 0;
  let nightOwl = 0;
  for (const item of items) {
    if (item.originCountry !== null) countries.add(item.originCountry);
    if (item.note !== null && item.note.trim() !== '') notes += 1;
    const hour = new Date(item.createdAt).getUTCHours();
    if (Number.isFinite(hour) && (hour >= 22 || hour < 5)) nightOwl += 1;
  }
  return { total: items.length, countries: countries.size, notes, nightOwl: nightOwl > 0 ? 1 : 0 };
}

export interface SpotterBadgeState extends SpotterBadgeDef {
  value: number;
  earned: boolean;
  /** 0 to 1. */
  progress: number;
}

export function evaluateBadges(items: readonly Pick<SavedFlight, 'originCountry' | 'note' | 'createdAt'>[]): SpotterBadgeState[] {
  const stats = computeSpotterStats(items);
  return SPOTTER_BADGES.map((badge) => {
    const value = stats[badge.metric];
    return { ...badge, value, earned: value >= badge.target, progress: Math.min(1, value / badge.target) };
  });
}
