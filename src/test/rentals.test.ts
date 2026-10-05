import { describe, it, expect } from 'vitest';
import { overduePeriods, renewEndDate, dueDateOf, nextDueDate } from '@/lib/rentals';

const lease = { start_date: '2026-07-01', due_day: 5, rent_amount: 300, currency: 'USD' };

describe('loyers', () => {
  it('compte les mois impayés après la date d’échéance', () => {
    expect(overduePeriods(lease, ['2026-07'], new Date(2026, 9, 6))).toEqual(['2026-08', '2026-09', '2026-10']);
  });
  it('le mois en cours n’est pas en retard avant le jour d’échéance', () => {
    expect(overduePeriods(lease, ['2026-07', '2026-08', '2026-09'], new Date(2026, 9, 4))).toEqual([]);
  });
  it('échéance au 31 ramenée au dernier jour du mois', () => {
    expect(dueDateOf('2026-02', 31).getDate()).toBe(28);
  });
  it('renouvellement prolonge de 12 mois', () => {
    expect(renewEndDate('2026-10-10')).toBe('2027-10-10');
  });
  it('prochaine échéance saute les mois payés', () => {
    expect(nextDueDate(lease, ['2026-10'], new Date(2026, 9, 2)).getMonth()).toBe(10);
  });
});
