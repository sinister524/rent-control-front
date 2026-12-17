import { describe, expect, it } from 'vitest';
import type { ChargeDto, LeaseDto } from '../types/api';
import {
  buildCalendarEvents,
  buildMonthGrid,
  resolveBillingDate,
  shiftMonth,
} from './calendar';

function makeLease(overrides: Partial<LeaseDto> = {}): LeaseDto {
  return {
    id: 1,
    propertyId: 10,
    propertyName: 'ЖК Рассвет',
    propertyArchived: false,
    premiseId: 100,
    premiseName: 'Кв. 12',
    premiseArchived: false,
    premiseAreaSqm: 45,
    tenantId: 20,
    tenantName: 'Иван Петров',
    tenantPhone: null,
    tenantArchived: false,
    contractScanOriginalName: null,
    hasContractScan: false,
    checkInDate: '2026-12-05',
    checkOutDate: null,
    billingDay: 15,
    monthlyRent: 50000,
    depositAmount: null,
    active: true,
    archived: false,
    comment: null,
    rentDebt: 0,
    utilityDebt: 0,
    totalDebt: 0,
    upcomingAmount: 0,
    advanceBalance: 0,
    paymentsCount: 0,
    createdAt: '2026-12-01T10:00:00',
    ...overrides,
  };
}

function makeCharge(overrides: Partial<ChargeDto> = {}): ChargeDto {
  return {
    id: 1,
    leaseId: 1,
    tenantName: 'Иван Петров',
    propertyName: 'ЖК Рассвет',
    premiseName: 'Кв. 12',
    meterReadingId: null,
    chargeType: 'RENT',
    periodStart: '2026-12-01',
    periodEnd: '2026-12-31',
    dueDate: '2026-12-15',
    amountDue: 50000,
    amountPaid: 0,
    remainingAmount: 50000,
    overdueDebt: 0,
    status: 'PENDING',
    description: 'Аренда за декабрь',
    createdAt: '2026-12-01T10:00:00',
    ...overrides,
  };
}

describe('resolveBillingDate', () => {
  it('clamps billing day to the last day of shorter months', () => {
    expect(resolveBillingDate(2026, 1, 31)).toBe('2026-02-28');
    expect(resolveBillingDate(2024, 1, 31)).toBe('2024-02-29');
    expect(resolveBillingDate(2026, 3, 31)).toBe('2026-04-30');
    expect(resolveBillingDate(2026, 11, 15)).toBe('2026-12-15');
  });
});

describe('shiftMonth', () => {
  it('wraps across year boundaries', () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, monthIndex0: 0 });
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, monthIndex0: 11 });
  });
});

describe('buildCalendarEvents', () => {
  it('includes check-in, check-out when defined, charges, and avoids duplicate projected billing', () => {
    const leases: LeaseDto[] = [
      makeLease({
        id: 1,
        checkInDate: '2026-12-05',
        checkOutDate: '2026-12-28',
        billingDay: 15,
      }),
      makeLease({
        id: 2,
        tenantName: 'Анна Смирнова',
        premiseName: 'Офис 3',
        checkInDate: '2026-11-01',
        checkOutDate: null,
        billingDay: 20,
      }),
      makeLease({
        id: 3,
        tenantName: 'Архивный',
        checkInDate: '2026-12-10',
        archived: true,
      }),
    ];

    const charges: ChargeDto[] = [
      makeCharge({
        id: 101,
        leaseId: 1,
        dueDate: '2026-12-15',
        chargeType: 'RENT',
        status: 'PAID',
      }),
      makeCharge({
        id: 102,
        leaseId: 1,
        dueDate: '2026-12-22',
        chargeType: 'UTILITY',
        status: 'OVERDUE',
      }),
      makeCharge({
        id: 103,
        leaseId: 3,
        dueDate: '2026-12-18',
        chargeType: 'RENT',
        status: 'OVERDUE',
      }),
    ];

    const events = buildCalendarEvents(leases, charges, 2026, 11);

    // Lease 1: check-in (Dec 5), check-out (Dec 28), 2 actual charges (Dec 15, Dec 22), NO projected billing on Dec 15
    // Lease 2: projected billing on Dec 20 (since no RENT charge in Dec for lease 2)
    // Lease 3: archived, ignored
    expect(events.map((e) => [e.date, e.type, e.isProjected ?? false])).toEqual([
      ['2026-12-05', 'CHECK_IN', false],
      ['2026-12-15', 'BILLING', false],
      ['2026-12-20', 'BILLING', true],
      ['2026-12-22', 'BILLING', false],
      ['2026-12-28', 'CHECK_OUT', false],
    ]);
  });

  it('does not project billing before check-in or after check-out', () => {
    const leases: LeaseDto[] = [
      makeLease({
        id: 10,
        checkInDate: '2026-12-20',
        checkOutDate: '2026-12-25',
        billingDay: 10,
      }),
    ];

    const events = buildCalendarEvents(leases, [], 2026, 11);
    expect(events.map((e) => [e.date, e.type])).toEqual([
      ['2026-12-20', 'CHECK_IN'],
      ['2026-12-25', 'CHECK_OUT'],
    ]);
  });
});

describe('buildMonthGrid', () => {
  it('builds a Monday-first month grid with today flag and attached events', () => {
    const events = buildCalendarEvents(
      [makeLease({ checkInDate: '2026-12-17', billingDay: 17 })],
      [],
      2026,
      11,
    );

    // December 2026: Dec 1 is Tuesday -> grid starts on Mon Nov 30, ends on Sun Jan 3 (35 cells)
    const grid = buildMonthGrid(2026, 11, events, '2026-12-17');
    expect(grid.length).toBe(35);
    expect(grid[0].date).toBe('2026-11-30');
    expect(grid[0].inCurrentMonth).toBe(false);
    expect(grid[1].date).toBe('2026-12-01');
    expect(grid[1].inCurrentMonth).toBe(true);

    const dec17 = grid.find((c) => c.date === '2026-12-17');
    expect(dec17?.isToday).toBe(true);
    expect(dec17?.events.length).toBe(2);
  });
});
