// Civil reporting dates, matching the dashboard Rails analytics contract.
const dateParts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
export function reportingDay(now = new Date()) {
  const parts = dateParts.formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)?.value || '';
  return [part('year'), part('month'), part('day')].join('-');
}
export function shiftDay(day: string, amount: number) {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}
export function reportingRange(days: number, now = new Date()) {
  const to = reportingDay(now);
  const from = shiftDay(to, 1 - days);
  return { from, to, previousFrom: shiftDay(from, -days), previousTo: shiftDay(from, -1), timezone: 'America/Sao_Paulo' };
}
export function rowsInRange<T extends { date: string }>(rows: T[], from: string, to: string): T[] {
  return rows.filter(row => /^\d{4}-\d{2}-\d{2}$/.test(row.date) && row.date >= from && row.date <= to).sort((a,b) => a.date.localeCompare(b.date));
}
export function measuredNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
export function conversionPercent(views: number | null, leads: number | null): number | null {
  return views !== null && views > 0 && leads !== null ? leads / views * 100 : null;
}
