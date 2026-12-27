// The addresses of the API and the shape of the answers.

export type LotStatus = 'free' | 'filling' | 'full' | 'outdated';

export interface Lot {
  id: number;
  name: string;
  lat: number;
  lng: number;
  capacity: number;
  free: number | null; // null when the last reading is too old
  status: LotStatus;
  source: 'camera' | 'demo' | null;
  observed_at: string | null; // local time of Astana, "2027-01-15T12:05:00+05:00"
  age_minutes: number | null;
}

export interface LotList {
  outdated_after_minutes: number;
  lots: Lot[];
}

export interface Reading {
  observed_at: string;
  free: number;
}

export interface History {
  day_start: string;
  free_from_percent: number;
  outdated_after_minutes: number;
  readings: Reading[];
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api${path}`, { signal });
  if (!response.ok) throw new Error(`The API answered ${response.status}`);
  return response.json();
}

export const fetchLots = (signal?: AbortSignal) => get<LotList>('/parking/lots', signal);
export const fetchHistory = (lotId: number, signal?: AbortSignal) =>
  get<History>(`/parking/lots/${lotId}/history`, signal);
