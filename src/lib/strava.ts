import { api } from './api';
import type { RunSplit, RunLap } from '../types';

export interface StravaData {
  distanceKm: number | null;
  durationSeconds: number | null;
  elevationMeters: number | null;
  avgHeartRate: number | null;
  title: string | null;
}

export interface StravaDataFull extends StravaData {
  maxHeartRate: number | null;
  temperatureC: number | null;
  startDate: string | null;
  activityType: string | null;
  sportType: string | null;
  workoutTypeCode: number | null;
  splits: RunSplit[] | null;
  laps: RunLap[] | null;
}

export interface StravaActivitySummary {
  totalActivities: number;
  totalDistanceKm: number;
  totalDurationSeconds: number;
  totalElevationMeters: number;
  avgHeartRate: number | null;
  dateRange: { from: string; to: string };
  type: string;
}

export interface StravaActivityItem {
  /** Strava activity id as a string: 64-bit ids do not fit a JS number. */
  id: string;
  name: string;
  type: string;
  date: string;
  /** Start in the athlete's own time zone; `date` is UTC. */
  localDate?: string;
  /** Strava's run label: 1 race, 2 long run, 3 workout. */
  workoutTypeCode?: number | null;
  distanceKm: number;
  durationSeconds: number;
  elevationMeters: number;
  avgHeartRate: number | null;
  avgSpeedKmh: number;
}

export interface StravaActivitiesResult {
  data: StravaActivitySummary | { count: number; activities: StravaActivityItem[] } | null;
  error: string | null;
}

/**
 * Fetch aggregated Strava activity stats for a date range
 * @param after - Start date (ISO string, e.g. "2025-02-28")
 * @param before - End date (ISO string, e.g. "2026-02-27"), defaults to now
 * @param type - Activity type filter (e.g. "Run", "Ride"), defaults to all
 * @param mode - "summary" for aggregated stats, "list" for individual activities
 */
export async function fetchStravaActivities(
  after: string,
  before?: string,
  type?: string,
  mode: 'summary' | 'list' = 'summary',
): Promise<StravaActivitiesResult> {
  try {
    const { data, error } = await api<any>('POST', '/strava-activities', { after, before, type, mode });

    if (error) {
      console.error('strava-activities error:', error);
      return { data: null, error: 'Napaka pri pridobivanju podatkov iz Strave' };
    }

    if (data?.error) {
      return { data: null, error: data.error };
    }

    return { data, error: null };
  } catch (err) {
    console.error('Fetch Strava activities error:', err);
    return { data: null, error: 'Napaka pri povezavi s strežnikom' };
  }
}

export interface FetchStravaResult {
  data: StravaData | null;
  error: string | null;
}

/**
 * Fetch workout data from a Strava activity URL
 * Goes through the Worker to bypass CORS
 */
export async function fetchStravaData(stravaUrl: string): Promise<FetchStravaResult> {
  // Validate URL format
  if (!stravaUrl || !stravaUrl.includes('strava.com/activities/')) {
    return {
      data: null,
      error: 'Neveljaven Strava URL',
    };
  }

  try {
    const { data, error } = await api<any>('POST', '/fetch-strava', { stravaUrl });

    if (error) {
      console.error('fetch-strava error:', error);
      return {
        data: null,
        error: 'Napaka pri pridobivanju podatkov iz Strave',
      };
    }

    if (data?.error) {
      return {
        data: null,
        error: data.error,
      };
    }

    return {
      data: {
        distanceKm: data.distanceKm,
        durationSeconds: data.durationSeconds,
        elevationMeters: data.elevationMeters,
        avgHeartRate: data.avgHeartRate,
        title: data.title,
      },
      error: null,
    };
  } catch (err) {
    console.error('Fetch Strava error:', err);
    return {
      data: null,
      error: 'Napaka pri povezavi s strežnikom',
    };
  }
}

export interface FetchStravaFullResult {
  data: StravaDataFull | null;
  error: string | null;
}

/**
 * Like fetchStravaData but also returns max_hr, temperature, start_date,
 * splits, laps, sport_type, workout_type code — needed for auto-classification.
 */
export async function fetchStravaDataFull(stravaUrl: string): Promise<FetchStravaFullResult> {
  if (!stravaUrl || !stravaUrl.includes('strava.com/activities/')) {
    return { data: null, error: 'Neveljaven Strava URL' };
  }

  try {
    const { data, error } = await api<any>('POST', '/fetch-strava', { stravaUrl });

    if (error) {
      console.error('fetch-strava error:', error);
      return { data: null, error: 'Napaka pri pridobivanju podatkov iz Strave' };
    }

    if (data?.error) {
      return { data: null, error: data.error };
    }

    return {
      data: {
        distanceKm: data.distanceKm,
        durationSeconds: data.durationSeconds,
        elevationMeters: data.elevationMeters,
        avgHeartRate: data.avgHeartRate,
        title: data.title,
        maxHeartRate: data.maxHeartRate ?? null,
        temperatureC: data.temperatureC ?? null,
        startDate: data.startDate ?? null,
        activityType: data.activityType ?? null,
        sportType: data.sportType ?? null,
        workoutTypeCode: data.workoutTypeCode ?? null,
        splits: data.splits ?? null,
        laps: data.laps ?? null,
      },
      error: null,
    };
  } catch (err) {
    console.error('Fetch Strava full error:', err);
    return { data: null, error: 'Napaka pri povezavi s strežnikom' };
  }
}

/**
 * Extract Strava activity ID from URL.
 * Returns null if URL is malformed.
 */
export function extractStravaActivityId(url: string): string | null {
  const match = url.match(/strava\.com\/activities\/(\d+)/);
  return match ? match[1] : null;
}
