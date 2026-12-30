export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const pad2 = (n: number): string => String(n).padStart(2, '0');

export const getNowWithServerOffset = (serverOffsetMs = 0): Date =>
  new Date(Date.now() + serverOffsetMs);

/**
 * Returns YYYY-MM-DD in Asia/Kolkata (+05:30).
 */
export const getIstDateString = (now: Date = new Date()): string => {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  return `${ist.getUTCFullYear()}-${pad2(ist.getUTCMonth() + 1)}-${pad2(ist.getUTCDate())}`;
};

const parseBookingDate = (dateStr: string): { year: number; month: number; day: number } | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
};

const parseTimeHHMM = (timeStr: string): { hours: number; minutes: number } | null => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return { hours, minutes };
};

export const parseSlotWindowUtcMs = (
  dateStr: string,
  slotLabel: string
): { startMs: number; endMs: number } | null => {
  const parsedDate = parseBookingDate(dateStr);
  if (!parsedDate) return null;

  const normalized = slotLabel.replace(/\s*[-\u2013\u2014]\s*/, ' - ').trim();
  const parts = normalized.split(' - ');
  if (parts.length !== 2) return null;

  const start = parseTimeHHMM(parts[0]);
  const end = parseTimeHHMM(parts[1]);
  if (!start || !end) return null;

  const startMs =
    Date.UTC(parsedDate.year, parsedDate.month - 1, parsedDate.day, start.hours, start.minutes, 0, 0) -
    IST_OFFSET_MS;
  let endMs =
    Date.UTC(parsedDate.year, parsedDate.month - 1, parsedDate.day, end.hours, end.minutes, 0, 0) -
    IST_OFFSET_MS;

  if (endMs <= startMs) {
    endMs += 24 * 60 * 60 * 1000;
  }

  return { startMs, endMs };
};

export type FrontendSlotTimeStatus = 'available' | 'expired' | 'started';

/**
 * Classifies a slot in Asia/Kolkata (+05:30) against `now`.
 * Eligible only when slotStartDateTime > currentDateTime.
 */
export const classifyFrontendSlotTime = (
  dateStr: string,
  slotLabel: string,
  now: Date = new Date()
): FrontendSlotTimeStatus => {
  const todayIst = getIstDateString(now);
  if (String(dateStr || '').trim() < todayIst) {
    return 'expired';
  }

  const window = parseSlotWindowUtcMs(dateStr, slotLabel);
  if (!window) return 'expired';

  const nowMs = now.getTime();
  if (window.endMs <= nowMs) return 'expired';
  if (window.startMs <= nowMs) return 'started';
  return 'available';
};
