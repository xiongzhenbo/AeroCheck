import { DocumentItem, DocumentStatus, RemindUnit } from '../types/checklist';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr: string): Date | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function diffLocalDays(fromDate: Date, toDate: Date): number {
  const fromUtc = Date.UTC(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const toUtc = Date.UTC(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
  return Math.round((toUtc - fromUtc) / MS_PER_DAY);
}

export function subtractReminderPeriod(
  expiryDate: Date,
  value: number,
  unit: RemindUnit
): Date {
  const safeVal = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
  const year = expiryDate.getFullYear();
  const month = expiryDate.getMonth();
  const day = expiryDate.getDate();

  if (unit === 'days') {
    return new Date(year, month, day - safeVal);
  }
  if (unit === 'weeks') {
    return new Date(year, month, day - safeVal * 7);
  }
  if (unit === 'months') {
    const targetMonthIndex = month - safeVal;
    const probe = new Date(year, targetMonthIndex, 1);
    const daysInTargetMonth = new Date(
      probe.getFullYear(),
      probe.getMonth() + 1,
      0
    ).getDate();
    return new Date(
      probe.getFullYear(),
      probe.getMonth(),
      Math.min(day, daysInTargetMonth)
    );
  }
  // years
  const targetYear = year - safeVal;
  const daysInTargetMonth = new Date(targetYear, month + 1, 0).getDate();
  return new Date(targetYear, month, Math.min(day, daysInTargetMonth));
}

export interface EvaluatedDocument {
  doc: DocumentItem;
  status: DocumentStatus;
  rawStatus: DocumentStatus;
  expiryDate: Date;
  remindStartDate: Date;
  remindStartDateStr: string;
  daysUntilExpiry: number;
  daysUntilRemind: number;
  isAlerting: boolean;
}

export function evaluateDocument(doc: DocumentItem, now: Date = new Date()): EvaluatedDocument {
  const today = startOfLocalDay(now);
  const parsedExpiry = parseLocalDate(doc.expiryDate) ?? today;
  const remindStartDate = subtractReminderPeriod(
    parsedExpiry,
    doc.remindBeforeValue,
    doc.remindBeforeUnit
  );

  const daysUntilExpiry = diffLocalDays(today, parsedExpiry);
  const daysUntilRemind = diffLocalDays(today, remindStartDate);

  let rawStatus: DocumentStatus = 'normal';
  if (daysUntilExpiry <= 0) {
    rawStatus = 'expired';
  } else if (daysUntilRemind <= 0) {
    rawStatus = 'warning';
  }

  const status: DocumentStatus = doc.dismissed ? 'normal' : rawStatus;

  return {
    doc,
    status,
    rawStatus,
    expiryDate: parsedExpiry,
    remindStartDate,
    remindStartDateStr: formatLocalDate(remindStartDate),
    daysUntilExpiry,
    daysUntilRemind,
    isAlerting: status === 'expired' || status === 'warning',
  };
}

/**
 * Sorts certificates so the items closest to / already at reminder appear first:
 * 1. Active expired (red) -> sorted by most overdue / earliest expiry
 * 2. Active pre-expiry warning (yellow) -> sorted by closest to expiry
 * 3. Active normal (not dismissed) -> sorted by smallest daysUntilRemind (soonest to trigger reminder)
 * 4. Manually restored/dismissed items -> sorted by expiryDate ascending
 */
export function sortEvaluatedDocuments(
  docs: DocumentItem[],
  now: Date = new Date()
): EvaluatedDocument[] {
  const evaluated = docs.map((d) => evaluateDocument(d, now));

  const rank = (ev: EvaluatedDocument): number => {
    if (ev.doc.dismissed) return 3;
    if (ev.status === 'expired') return 0;
    if (ev.status === 'warning') return 1;
    return 2;
  };

  return evaluated.sort((a, b) => {
    const rankDiff = rank(a) - rank(b);
    if (rankDiff !== 0) return rankDiff;

    if (a.status === 'expired' && b.status === 'expired') {
      return a.daysUntilExpiry - b.daysUntilExpiry;
    }

    if (a.status === 'warning' && b.status === 'warning') {
      if (a.daysUntilExpiry !== b.daysUntilExpiry) {
        return a.daysUntilExpiry - b.daysUntilExpiry;
      }
      return a.daysUntilRemind - b.daysUntilRemind;
    }

    if (!a.doc.dismissed && !b.doc.dismissed) {
      if (a.daysUntilRemind !== b.daysUntilRemind) {
        return a.daysUntilRemind - b.daysUntilRemind;
      }
      return a.daysUntilExpiry - b.daysUntilExpiry;
    }

    return a.daysUntilExpiry - b.daysUntilExpiry;
  });
}

export function getDocumentAlertCount(docs: DocumentItem[], now: Date = new Date()): number {
  let count = 0;
  for (const doc of docs) {
    const ev = evaluateDocument(doc, now);
    if (ev.isAlerting) count += 1;
  }
  return count;
}
