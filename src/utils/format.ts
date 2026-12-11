import type {
  AllocationRule,
  ChargeStatus,
  ChargeType,
  NotificationType,
  PaymentMethod,
  PremiseStatus,
} from '../types/api';

export function formatMoney(amount: number | null | undefined): string {
  const safe = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
  return `${new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)} ₽`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  if (!y || !m || !d) return iso;
  return `${d}.${m}.${y}`;
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function premiseStatusLabel(status: PremiseStatus): string {
  const map: Record<PremiseStatus, string> = {
    VACANT: 'Свободно',
    OCCUPIED: 'Сдано',
    MAINTENANCE: 'Ремонт',
  };
  return map[status];
}

export function allocationRuleLabel(rule: AllocationRule): string {
  const map: Record<AllocationRule, string> = {
    BY_AREA: 'Пропорционально площади',
    EQUAL: 'Поровну между арендаторами',
    NONE: 'Без распределения (внутренний)',
  };
  return map[rule];
}

export function chargeTypeLabel(type: ChargeType): string {
  const map: Record<ChargeType, string> = {
    RENT: 'Аренда',
    UTILITY: 'Счетчики / ЖКХ',
    OTHER: 'Прочее',
  };
  return map[type];
}

export function chargeStatusLabel(status: ChargeStatus): string {
  const map: Record<ChargeStatus, string> = {
    PLANNED: 'Запланировано',
    PENDING: 'К оплате',
    PARTIAL: 'Частично',
    PAID: 'Оплачено',
    OVERDUE: 'Просрочено',
  };
  return map[status];
}

export function paymentMethodLabel(method: PaymentMethod): string {
  const map: Record<PaymentMethod, string> = {
    CASH: 'Наличные',
    CARD_TRANSFER: 'Перевод на карту',
    BANK_ACCOUNT: 'Расчетный счет',
  };
  return map[method];
}

export function notificationTypeLabel(type: NotificationType): string {
  const map: Record<NotificationType, string> = {
    BILLING_UPCOMING_3D: 'За 3 дня до оплаты',
    BILLING_TODAY: 'Расчетная дата сегодня',
    DEBT_OVERDUE: 'Задолженность',
  };
  return map[type];
}
