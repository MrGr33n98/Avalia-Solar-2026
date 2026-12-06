import { reportingRange, reportingDay, rowsInRange, measuredNumber, conversionPercent } from './enterprise-reporting-range';

describe('Enterprise reporting contracts', () => {
  it('uses the reporting civil day instead of browser/UTC day', () => {
    expect(reportingDay(new Date('2026-12-06T01:00:00Z'))).toBe('2026-12-05');
    expect(reportingRange(7, new Date('2026-12-06T01:00:00Z'))).toEqual({
      from: '2026-11-29', to: '2026-12-05', previousFrom: '2026-11-22', previousTo: '2026-11-28', timezone: 'America/Sao_Paulo'
    });
  });
  it('filters actual dates and sorts sparse rows without inventing missing days', () => {
    const rows = ['2026-10-22', '2026-12-05', '2026-11-29', 'bad'].map(date => ({ date, views: 1 }));
    expect(rowsInRange(rows, '2026-11-29', '2026-12-05').map(row => row.date)).toEqual(['2026-11-29', '2026-12-05']);
  });
  it('distinguishes measured zero, absent metrics and undefined conversion', () => {
    expect(measuredNumber(0)).toBe(0);
    expect(measuredNumber(null)).toBeNull();
    expect(measuredNumber(undefined)).toBeNull();
    expect(measuredNumber(NaN)).toBeNull();
    expect(conversionPercent(0, 1)).toBeNull();
    expect(conversionPercent(100, null)).toBeNull();
    expect(conversionPercent(100, 0)).toBe(0);
    expect(conversionPercent(100, 4)).toBe(4);
  });
});
