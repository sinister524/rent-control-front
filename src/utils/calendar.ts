import type { ChargeDto, ChargeStatus, ChargeType, LeaseDto } from '../types/api';
import { todayIso } from './format';

export type CalendarEventType = 'BILLING' | 'CHECK_IN' | 'CHECK_OUT';

export interface CalendarEvent {
  id: string;
  date: string;
  type: CalendarEventType;
  leaseId: number;
  propertyId: number;
  propertyName: string;
  premiseName: string;
  tenantName: string;
  monthlyRent: number;
  checkInDate: string;
  checkOutDate: string | null;
  chargeId?: number;
  chargeType?: ChargeType;
  chargeStatus?: ChargeStatus;
  amountDue?: number;
  amountPaid?: number;
  remainingAmount?: number;
  overdueDebt?: number;
  isProjected?: boolean;
  description?: string | null;
}

export interface CalendarDayCell {
  date: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  events: CalendarEvent[];
}

export const WEEKDAY_LABELS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const;

const MONTH_NAMES = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
] as const;

const EVENT_TYPE_ORDER: Record<CalendarEventType, number> = {
  CHECK_IN: 0,
  BILLING: 1,
  CHECK_OUT: 2,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toIsoDate(year: number, monthIndex0: number, day: number): string {
  return `${year}-${pad2(monthIndex0 + 1)}-${pad2(day)}`;
}

export function daysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export function resolveBillingDate(year: number, monthIndex0: number, billingDay: number): string {
  const maxDay = daysInMonth(year, monthIndex0);
  const clamped = Math.max(1, Math.min(billingDay, maxDay));
  return toIsoDate(year, monthIndex0, clamped);
}

export function shiftMonth(year: number, monthIndex0: number, delta: number): { year: number; monthIndex0: number } {
  const d = new Date(year, monthIndex0 + delta, 1);
  return { year: d.getFullYear(), monthIndex0: d.getMonth() };
}

export function formatMonthYear(year: number, monthIndex0: number): string {
  return `${MONTH_NAMES[monthIndex0]} ${year}`;
}

export function monthPrefix(year: number, monthIndex0: number): string {
  return `${year}-${pad2(monthIndex0 + 1)}`;
}

export function buildCalendarEvents(
  leases: LeaseDto[],
  charges: ChargeDto[],
  year: number,
  monthIndex0: number,
): CalendarEvent[] {
  const prefix = monthPrefix(year, monthIndex0);
  const leaseById = new Map<number, LeaseDto>();
  const activeLeases = leases.filter((l) => !l.archived);
  for (const lease of activeLeases) {
    leaseById.set(lease.id, lease);
  }

  const events: CalendarEvent[] = [];
  const rentChargeLeaseIdsInMonth = new Set<number>();

  for (const charge of charges) {
    const due = charge.dueDate.slice(0, 10);
    if (!due.startsWith(prefix)) continue;

    const lease = leaseById.get(charge.leaseId);
    if (lease?.archived) continue;

    if (charge.chargeType === 'RENT') {
      rentChargeLeaseIdsInMonth.add(charge.leaseId);
    }

    events.push({
      id: `charge-${charge.id}`,
      date: due,
      type: 'BILLING',
      leaseId: charge.leaseId,
      propertyId: lease?.propertyId ?? 0,
      propertyName: charge.propertyName,
      premiseName: charge.premiseName,
      tenantName: charge.tenantName,
      monthlyRent: lease?.monthlyRent ?? charge.amountDue,
      checkInDate: lease?.checkInDate ?? '',
      checkOutDate: lease?.checkOutDate ?? null,
      chargeId: charge.id,
      chargeType: charge.chargeType,
      chargeStatus: charge.status,
      amountDue: charge.amountDue,
      amountPaid: charge.amountPaid,
      remainingAmount: charge.remainingAmount,
      overdueDebt: charge.overdueDebt,
      isProjected: false,
      description: charge.description,
    });
  }

  for (const lease of activeLeases) {
    const checkIn = lease.checkInDate.slice(0, 10);
    const checkOut = lease.checkOutDate ? lease.checkOutDate.slice(0, 10) : null;

    if (checkIn.startsWith(prefix)) {
      events.push({
        id: `checkin-${lease.id}`,
        date: checkIn,
        type: 'CHECK_IN',
        leaseId: lease.id,
        propertyId: lease.propertyId,
        propertyName: lease.propertyName,
        premiseName: lease.premiseName,
        tenantName: lease.tenantName,
        monthlyRent: lease.monthlyRent,
        checkInDate: checkIn,
        checkOutDate: checkOut,
      });
    }

    if (checkOut && checkOut.startsWith(prefix)) {
      events.push({
        id: `checkout-${lease.id}`,
        date: checkOut,
        type: 'CHECK_OUT',
        leaseId: lease.id,
        propertyId: lease.propertyId,
        propertyName: lease.propertyName,
        premiseName: lease.premiseName,
        tenantName: lease.tenantName,
        monthlyRent: lease.monthlyRent,
        checkInDate: checkIn,
        checkOutDate: checkOut,
      });
    }

    if (lease.active && !rentChargeLeaseIdsInMonth.has(lease.id)) {
      const projectedDate = resolveBillingDate(year, monthIndex0, lease.billingDay);
      const afterCheckIn = projectedDate >= checkIn;
      const beforeCheckOut = !checkOut || projectedDate <= checkOut;
      if (afterCheckIn && beforeCheckOut) {
        events.push({
          id: `projected-${lease.id}-${prefix}`,
          date: projectedDate,
          type: 'BILLING',
          leaseId: lease.id,
          propertyId: lease.propertyId,
          propertyName: lease.propertyName,
          premiseName: lease.premiseName,
          tenantName: lease.tenantName,
          monthlyRent: lease.monthlyRent,
          checkInDate: checkIn,
          checkOutDate: checkOut,
          chargeType: 'RENT',
          chargeStatus: 'PLANNED',
          amountDue: lease.monthlyRent,
          amountPaid: 0,
          remainingAmount: lease.monthlyRent,
          overdueDebt: 0,
          isProjected: true,
          description: `Расчетный день (${lease.billingDay}-е число)`,
        });
      }
    }
  }

  events.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    const typeDiff = EVENT_TYPE_ORDER[a.type] - EVENT_TYPE_ORDER[b.type];
    if (typeDiff !== 0) return typeDiff;
    return a.tenantName.localeCompare(b.tenantName, 'ru');
  });

  return events;
}

export function buildMonthGrid(
  year: number,
  monthIndex0: number,
  events: CalendarEvent[],
  today: string = todayIso(),
): CalendarDayCell[] {
  const eventsByDate = new Map<string, CalendarEvent[]>();
  for (const ev of events) {
    const list = eventsByDate.get(ev.date);
    if (list) {
      list.push(ev);
    } else {
      eventsByDate.set(ev.date, [ev]);
    }
  }

  const firstDayOfMonth = new Date(year, monthIndex0, 1);
  // JS getDay(): Sun=0..Sat=6 -> convert to Mon=0..Sun=6
  const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const totalDays = daysInMonth(year, monthIndex0);
  const totalCells = Math.ceil((startOffset + totalDays) / 7) * 7;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const d = new Date(year, monthIndex0, 1 - startOffset + i);
    const cellDate = toIsoDate(d.getFullYear(), d.getMonth(), d.getDate());
    cells.push({
      date: cellDate,
      dayNumber: d.getDate(),
      inCurrentMonth: d.getMonth() === monthIndex0 && d.getFullYear() === year,
      isToday: cellDate === today,
      events: eventsByDate.get(cellDate) ?? [],
    });
  }

  return cells;
}

export function calendarEventTypeLabel(event: CalendarEvent): string {
  if (event.type === 'CHECK_IN') return 'Заезд';
  if (event.type === 'CHECK_OUT') return 'Выезд';
  if (event.isProjected) return 'Расчетная дата (план)';
  return 'Расчетная дата';
}

export function calendarEventDotClass(event: CalendarEvent): string {
  if (event.type === 'CHECK_IN') return 'bg-emerald-500';
  if (event.type === 'CHECK_OUT') return 'bg-amber-500';
  if (event.chargeStatus === 'OVERDUE') return 'bg-rose-500';
  if (event.chargeStatus === 'PAID') return 'bg-emerald-500';
  if (event.chargeStatus === 'PARTIAL') return 'bg-amber-500';
  if (event.isProjected || event.chargeStatus === 'PLANNED') return 'bg-slate-400';
  return 'bg-indigo-500';
}

export function calendarEventChipClass(event: CalendarEvent): string {
  if (event.type === 'CHECK_IN') return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  if (event.type === 'CHECK_OUT') return 'border-amber-200 bg-amber-50 text-amber-800';
  if (event.chargeStatus === 'OVERDUE') return 'border-rose-200 bg-rose-50 text-rose-800';
  if (event.chargeStatus === 'PAID') return 'border-emerald-200 bg-emerald-50/70 text-emerald-700';
  if (event.chargeStatus === 'PARTIAL') return 'border-amber-200 bg-amber-50 text-amber-800';
  if (event.isProjected || event.chargeStatus === 'PLANNED') {
    return 'border-slate-200 bg-slate-50 text-slate-700';
  }
  return 'border-indigo-200 bg-indigo-50 text-indigo-800';
}
