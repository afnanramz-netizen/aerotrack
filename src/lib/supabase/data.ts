import type { SupabaseClient } from '@supabase/supabase-js';

import { isIcao24 } from '../aircraft-meta';
import { preferencesFromRow, preferencesToRow, type Preferences } from '../preferences';

/**
 * Database access for saved flights and preferences. Every query runs as the
 * signed-in user through the browser client; row-level security in Postgres
 * (see supabase/migrations) guarantees people only ever touch their own rows.
 */

export interface SavedFlight {
  id: string;
  icao24: string;
  /** Callsign the aircraft was using when it was saved. */
  callsign: string | null;
  originCountry: string | null;
  note: string | null;
  createdAt: string;
}

export const MAX_NOTE_LENGTH = 280;

export class DataError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'DataError';
  }
}

function toSavedFlight(row: unknown): SavedFlight | null {
  if (typeof row !== 'object' || row === null) return null;
  const raw = row as Record<string, unknown>;
  if (typeof raw.id !== 'string' || typeof raw.icao24 !== 'string') return null;
  return {
    id: raw.id,
    icao24: raw.icao24,
    callsign: typeof raw.callsign === 'string' ? raw.callsign : null,
    originCountry: typeof raw.origin_country === 'string' ? raw.origin_country : null,
    note: typeof raw.note === 'string' && raw.note.length > 0 ? raw.note : null,
    createdAt: typeof raw.created_at === 'string' ? raw.created_at : '',
  };
}

const SAVED_COLUMNS = 'id, icao24, callsign, origin_country, note, created_at';

export async function listSavedFlights(client: SupabaseClient): Promise<SavedFlight[]> {
  const { data, error } = await client
    .from('saved_flights')
    .select(SAVED_COLUMNS)
    .order('created_at', { ascending: false });
  if (error) throw new DataError('Could not load your saved flights.', { cause: error });
  const rows: unknown[] = Array.isArray(data) ? data : [];
  return rows.map(toSavedFlight).filter((flight): flight is SavedFlight => flight !== null);
}

export async function saveFlight(
  client: SupabaseClient,
  input: { icao24: string; callsign: string | null; originCountry: string | null },
): Promise<SavedFlight> {
  if (!isIcao24(input.icao24)) {
    throw new DataError('Only real aircraft can be saved. Simulated traffic has no ICAO address.');
  }
  const { data, error } = await client
    .from('saved_flights')
    .upsert(
      { icao24: input.icao24, callsign: input.callsign, origin_country: input.originCountry },
      { onConflict: 'user_id,icao24' },
    )
    .select(SAVED_COLUMNS)
    .single();
  const saved = toSavedFlight(data);
  if (error || saved === null) throw new DataError('Could not save this flight.', { cause: error });
  return saved;
}

export async function removeSavedFlight(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.from('saved_flights').delete().eq('id', id);
  if (error) throw new DataError('Could not remove this flight.', { cause: error });
}

export async function updateSavedFlightNote(
  client: SupabaseClient,
  id: string,
  note: string,
): Promise<SavedFlight> {
  const trimmed = note.trim().slice(0, MAX_NOTE_LENGTH);
  const { data, error } = await client
    .from('saved_flights')
    .update({ note: trimmed.length > 0 ? trimmed : null })
    .eq('id', id)
    .select(SAVED_COLUMNS)
    .single();
  const saved = toSavedFlight(data);
  if (error || saved === null) throw new DataError('Could not update the note.', { cause: error });
  return saved;
}

/** Returns the stored preferences, or null when the user has none yet. */
export async function loadPreferences(
  client: SupabaseClient,
  userId: string,
  base: Preferences,
): Promise<Preferences | null> {
  const { data, error } = await client
    .from('user_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new DataError('Could not load your preferences.', { cause: error });
  return data === null || data === undefined ? null : preferencesFromRow(data, base);
}

export async function storePreferences(
  client: SupabaseClient,
  userId: string,
  prefs: Preferences,
): Promise<void> {
  const { error } = await client
    .from('user_preferences')
    .upsert({ user_id: userId, ...preferencesToRow(prefs), updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (error) throw new DataError('Could not save your preferences.', { cause: error });
}
