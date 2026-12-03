import type { DailyActivity } from '../types/fitlife';

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDateKeyDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function estimateDistanceKm(steps: number, heightCm: number): number {
  const safeHeight = Math.max(120, Math.min(220, heightCm || 165));
  // Standard biomechanical stride length approximation (~0.414 * height)
  const strideMeters = (safeHeight / 100) * 0.414;
  return Number(((steps * strideMeters) / 1000).toFixed(2));
}

export function estimateCaloriesKcal(steps: number, weightKg: number): number {
  const safeWeight = Math.max(30, Math.min(200, weightKg || 65));
  // ~0.04 kcal per step scaled proportionally to body weight (65kg baseline)
  const kcal = steps * 0.04 * (safeWeight / 65);
  return Math.round(kcal);
}

export function estimateDurationMinutes(steps: number): number {
  // Moderate senior/daily walking cadence ~95 steps/minute
  return Math.max(1, Math.round(steps / 95));
}

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function bearingDegrees(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
  return Math.round((toDeg(Math.atan2(y, x)) + 360) % 360);
}

export function compassDirectionIndo(deg: number): string {
  const dirs = [
    'Utara',
    'Timur Laut',
    'Timur',
    'Tenggara',
    'Selatan',
    'Barat Daya',
    'Barat',
    'Barat Laut',
  ];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Baru saja';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    const date = (ts as { toDate: () => Date }).toDate();
    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  if (typeof ts === 'string') {
    const parsed = new Date(ts);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  }
  return 'Tersimpan';
}

export interface ImportedHealthRow {
  dateKey: string;
  steps: number;
  durationMinutes: number;
  notes: string;
}

export function parseHealthBridgeExport(
  rawText: string,
  provider: 'health_connect' | 'apple_healthkit'
): ImportedHealthRow[] {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Berkas atau data ekspor kosong.');
  }

  // Try JSON format first
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed) as unknown;
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray((parsed as { records?: unknown[] }).records)
        ? (parsed as { records: unknown[] }).records
        : [];
    const rows: ImportedHealthRow[] = [];
    for (const item of list.slice(0, 60)) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const dateRaw = String(obj.dateKey || obj.date || obj.startDate || '').slice(0, 10);
      const stepsVal = Number(obj.steps ?? obj.count ?? obj.value ?? 0);
      const durVal = Number(obj.durationMinutes ?? obj.duration ?? estimateDurationMinutes(stepsVal));
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateRaw) && Number.isFinite(stepsVal) && stepsVal >= 0) {
        rows.push({
          dateKey: dateRaw,
          steps: Math.min(200000, Math.round(stepsVal)),
          durationMinutes: Math.max(1, Math.min(1440, Math.round(durVal))),
          notes: `Impor ${provider === 'health_connect' ? 'Health Connect' : 'Apple HealthKit'}`,
        });
      }
    }
    if (rows.length === 0) {
      throw new Error('Tidak ada baris langkah valid (format YYYY-MM-DD dan steps angka) pada JSON.');
    }
    return rows;
  }

  // Try CSV format: date,steps,durationMinutes
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const rows: ImportedHealthRow[] = [];
  for (const line of lines.slice(0, 62)) {
    const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols[0]?.toLowerCase() === 'date' || cols[0]?.toLowerCase() === 'tanggal') continue;
    const dateKey = (cols[0] || '').slice(0, 10);
    const steps = Number(cols[1] || 0);
    const durationMinutes = Number(cols[2] || estimateDurationMinutes(steps));
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && Number.isFinite(steps) && steps >= 0) {
      rows.push({
        dateKey,
        steps: Math.min(200000, Math.round(steps)),
        durationMinutes: Math.max(1, Math.min(1440, Math.round(durationMinutes))),
        notes: `Impor CSV ${provider === 'health_connect' ? 'Health Connect' : 'Apple HealthKit'}`,
      });
    }
  }
  if (rows.length === 0) {
    throw new Error('Format CSV/JSON tidak dikenali. Gunakan format tanggal YYYY-MM-DD,langkah.');
  }
  return rows;
}

export function aggregateActivitiesByDate(
  activities: DailyActivity[],
  daysCount: number
): Array<{ dateKey: string; label: string; steps: number; distanceKm: number; caloriesKcal: number; durationMinutes: number }> {
  const map = new Map<string, { steps: number; distanceKm: number; caloriesKcal: number; durationMinutes: number }>();
  for (let i = daysCount - 1; i >= 0; i--) {
    map.set(getDateKeyDaysAgo(i), { steps: 0, distanceKm: 0, caloriesKcal: 0, durationMinutes: 0 });
  }
  for (const act of activities) {
    const bucket = map.get(act.dateKey);
    if (bucket) {
      bucket.steps += act.steps;
      bucket.distanceKm = Number((bucket.distanceKm + act.distanceKm).toFixed(2));
      bucket.caloriesKcal += act.caloriesKcal;
      bucket.durationMinutes += act.durationMinutes;
    }
  }
  return Array.from(map.entries()).map(([dateKey, vals]) => {
    const [, m, d] = dateKey.split('-');
    return {
      dateKey,
      label: `${d}/${m}`,
      ...vals,
    };
  });
}

export function isValidEmergencyPhone(phone: string): boolean {
  const trimmed = phone.trim();
  if (trimmed.length < 5 || trimmed.length > 30) return false;
  if (!/^[+\d][\d\s\-()]{4,29}$/.test(trimmed)) return false;
  const digitsOnly = trimmed.replace(/\D/g, '');
  return digitsOnly.length >= 5;
}

export function sanitizeTelHref(phone: string): string {
  const cleaned = phone.trim().replace(/[^+\d*#]/g, '');
  if (!cleaned || cleaned.replace(/\D/g, '').length < 3) {
    return '#';
  }
  const normalized = cleaned.startsWith('+')
    ? `+${cleaned.slice(1).replace(/\+/g, '')}`
    : cleaned.replace(/\+/g, '');
  return `tel:${normalized}`;
}

