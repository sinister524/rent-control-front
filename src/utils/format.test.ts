import { describe, expect, it } from 'vitest';
import {
  allocationRuleLabel,
  chargeStatusLabel,
  chargeTypeLabel,
  formatDate,
  formatMoney,
  notificationTypeLabel,
  paymentMethodLabel,
  premiseStatusLabel,
} from './format';

describe('format helpers', () => {
  it('formats money in Russian locale with ruble symbol', () => {
    expect(formatMoney(45000).replace(/\u00A0/g, ' ')).toBe('45 000,00 ₽');
    expect(formatMoney(1234.5).replace(/\u00A0/g, ' ')).toBe('1 234,50 ₽');
    expect(formatMoney(null).replace(/\u00A0/g, ' ')).toBe('0,00 ₽');
  });

  it('formats ISO dates as DD.MM.YYYY', () => {
    expect(formatDate('2026-12-11')).toBe('11.12.2026');
    expect(formatDate(null)).toBe('—');
  });

  it('maps domain enums to Russian labels', () => {
    expect(premiseStatusLabel('OCCUPIED')).toBe('Сдано');
    expect(allocationRuleLabel('BY_AREA')).toBe('Пропорционально площади');
    expect(chargeTypeLabel('UTILITY')).toBe('Счетчики / ЖКХ');
    expect(chargeStatusLabel('PLANNED')).toBe('Запланировано');
    expect(chargeStatusLabel('PENDING')).toBe('Предстоящий платеж');
    expect(chargeStatusLabel('OVERDUE')).toBe('Долг (просрочено)');
    expect(paymentMethodLabel('CARD_TRANSFER')).toBe('Перевод на карту');
    expect(notificationTypeLabel('BILLING_UPCOMING_3D')).toBe('За 3 дня до оплаты');
  });
});
