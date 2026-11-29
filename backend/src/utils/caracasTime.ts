const CARACAS_TZ = 'America/Caracas';

const caracasDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: CARACAS_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const caracasPartsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: CARACAS_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function getCaracasDateString(date = new Date()): string {
  return caracasDateFormatter.format(date);
}

export function getCaracasHourMinute(date = new Date()): {
  date: string;
  hour: number;
  minute: number;
} {
  const parts = caracasPartsFormatter.formatToParts(date);
  const byType = new Map(parts.map((p) => [p.type, p.value]));
  const year = byType.get('year') ?? '1970';
  const month = byType.get('month') ?? '01';
  const day = byType.get('day') ?? '01';
  const hour = Number(byType.get('hour') ?? '0');
  const minute = Number(byType.get('minute') ?? '0');

  return {
    date: `${year}-${month}-${day}`,
    hour,
    minute,
  };
}

export function extractCaracasDateFromIso(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return getCaracasDateString(parsed);
}

export function normalizeSqlDate(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === 'string') {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
    return extractCaracasDateFromIso(value);
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return null;
}

export function round4(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error('Valor numérico inválido para redondeo a 4 decimales');
  }
  const rounded = Math.round((value + Math.sign(value) * Number.EPSILON) * 10000) / 10000;
  return Object.is(rounded, -0) ? 0 : rounded;
}
