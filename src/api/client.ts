import type {
  ChargeDto,
  ChargeRequest,
  ChargeStatus,
  ChargeType,
  DashboardSummaryDto,
  LeaseDto,
  LeaseRequest,
  MeterDto,
  MeterReadingDto,
  MeterReadingPreviewDto,
  MeterReadingRequest,
  MeterRequest,
  NotificationDto,
  PaymentDto,
  PaymentRequest,
  PremiseDto,
  PremiseRequest,
  PropertyDto,
  PropertyRequest,
  SystemInfoDto,
  TenantDto,
  TenantRequest,
} from '../types/api';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: options?.body instanceof FormData ? undefined : { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!response.ok) {
    let message = `Ошибка сервера (${response.status})`;
    try {
      const problem = await response.json();
      if (problem?.errors && typeof problem.errors === 'object') {
        const firstErr = Object.values(problem.errors)[0];
        if (typeof firstErr === 'string') {
          message = firstErr;
        }
      } else if (problem?.detail) {
        message = problem.detail;
      }
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

function withQuery(path: string, params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      search.set(k, String(v));
    }
  });
  const qs = search.toString();
  return qs ? `${path}?${qs}` : path;
}

export const api = {
  getSystemInfo: () => request<SystemInfoDto>('/api/system/info'),
  backupUrl: () => '/api/system/backup',
  getDashboard: () => request<DashboardSummaryDto>('/api/dashboard'),

  // Properties
  getProperties: (includeArchived = false) =>
    request<PropertyDto[]>(withQuery('/api/properties', { includeArchived })),
  createProperty: (data: PropertyRequest) =>
    request<PropertyDto>('/api/properties', { method: 'POST', body: JSON.stringify(data) }),
  updateProperty: (id: number, data: PropertyRequest) =>
    request<PropertyDto>(`/api/properties/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  archiveProperty: (id: number) =>
    request<PropertyDto>(`/api/properties/${id}/archive`, { method: 'POST' }),
  unarchiveProperty: (id: number) =>
    request<PropertyDto>(`/api/properties/${id}/unarchive`, { method: 'POST' }),
  deleteProperty: (id: number) => request<void>(`/api/properties/${id}`, { method: 'DELETE' }),

  // Premises
  getPremises: (propertyId?: number, includeArchived = false) =>
    request<PremiseDto[]>(withQuery('/api/premises', { propertyId, includeArchived })),
  createPremise: (data: PremiseRequest) =>
    request<PremiseDto>('/api/premises', { method: 'POST', body: JSON.stringify(data) }),
  updatePremise: (id: number, data: PremiseRequest) =>
    request<PremiseDto>(`/api/premises/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  archivePremise: (id: number) =>
    request<PremiseDto>(`/api/premises/${id}/archive`, { method: 'POST' }),
  unarchivePremise: (id: number) =>
    request<PremiseDto>(`/api/premises/${id}/unarchive`, { method: 'POST' }),
  deletePremise: (id: number) => request<void>(`/api/premises/${id}`, { method: 'DELETE' }),

  // Meters & Readings
  getMeters: (propertyId?: number, premiseId?: number, includeArchived = false) =>
    request<MeterDto[]>(withQuery('/api/meters', { propertyId, premiseId, includeArchived })),
  createMeter: (data: MeterRequest) =>
    request<MeterDto>('/api/meters', { method: 'POST', body: JSON.stringify(data) }),
  updateMeter: (id: number, data: MeterRequest) =>
    request<MeterDto>(`/api/meters/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  archiveMeter: (id: number) =>
    request<MeterDto>(`/api/meters/${id}/archive`, { method: 'POST' }),
  unarchiveMeter: (id: number) =>
    request<MeterDto>(`/api/meters/${id}/unarchive`, { method: 'POST' }),
  deleteMeter: (id: number) => request<void>(`/api/meters/${id}`, { method: 'DELETE' }),

  getMeterReadings: (meterId?: number, propertyId?: number) =>
    request<MeterReadingDto[]>(withQuery('/api/meter-readings', { meterId, propertyId })),
  previewMeterReading: (data: MeterReadingRequest) =>
    request<MeterReadingPreviewDto>('/api/meter-readings/preview', { method: 'POST', body: JSON.stringify(data) }),
  createMeterReading: (data: MeterReadingRequest) =>
    request<MeterReadingDto>('/api/meter-readings', { method: 'POST', body: JSON.stringify(data) }),
  deleteMeterReading: (id: number) => request<void>(`/api/meter-readings/${id}`, { method: 'DELETE' }),

  // Tenants & Leases
  getTenants: (includeArchived = false) =>
    request<TenantDto[]>(withQuery('/api/tenants', { includeArchived })),
  createTenant: (data: TenantRequest) =>
    request<TenantDto>('/api/tenants', { method: 'POST', body: JSON.stringify(data) }),
  updateTenant: (id: number, data: TenantRequest) =>
    request<TenantDto>(`/api/tenants/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  archiveTenant: (id: number) =>
    request<TenantDto>(`/api/tenants/${id}/archive`, { method: 'POST' }),
  unarchiveTenant: (id: number) =>
    request<TenantDto>(`/api/tenants/${id}/unarchive`, { method: 'POST' }),
  deleteTenant: (id: number) => request<void>(`/api/tenants/${id}`, { method: 'DELETE' }),

  getLeases: (params?: { premiseId?: number; tenantId?: number; activeOnly?: boolean; includeArchived?: boolean }) =>
    request<LeaseDto[]>(withQuery('/api/leases', params ?? {})),
  createLease: (data: LeaseRequest) =>
    request<LeaseDto>('/api/leases', { method: 'POST', body: JSON.stringify(data) }),
  updateLease: (id: number, data: LeaseRequest) =>
    request<LeaseDto>(`/api/leases/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  archiveLease: (id: number) =>
    request<LeaseDto>(`/api/leases/${id}/archive`, { method: 'POST' }),
  unarchiveLease: (id: number) =>
    request<LeaseDto>(`/api/leases/${id}/unarchive`, { method: 'POST' }),
  deleteLease: (id: number) => request<void>(`/api/leases/${id}`, { method: 'DELETE' }),
  generateLeaseSchedule: (id: number, untilDate?: string) =>
    request<{ createdCharges: number }>(withQuery(`/api/leases/${id}/generate-schedule`, { untilDate }), {
      method: 'POST',
    }),
  applyLeaseAdvance: (id: number) =>
    request<{ appliedAmount: number }>(`/api/leases/${id}/apply-advance`, { method: 'POST' }),
  uploadContractScan: (leaseId: number, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return request<LeaseDto>(`/api/leases/${leaseId}/contract-scan`, { method: 'POST', body: formData });
  },
  deleteContractScan: (leaseId: number) =>
    request<LeaseDto>(`/api/leases/${leaseId}/contract-scan`, { method: 'DELETE' }),
  contractScanUrl: (leaseId: number) => `/api/leases/${leaseId}/contract-scan`,

  // Charges & Payments
  getCharges: (params?: { leaseId?: number; tenantId?: number; chargeType?: ChargeType; status?: ChargeStatus }) =>
    request<ChargeDto[]>(withQuery('/api/charges', params ?? {})),
  createCharge: (data: ChargeRequest) =>
    request<ChargeDto>('/api/charges', { method: 'POST', body: JSON.stringify(data) }),
  updateCharge: (id: number, data: ChargeRequest) =>
    request<ChargeDto>(`/api/charges/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCharge: (id: number) => request<void>(`/api/charges/${id}`, { method: 'DELETE' }),

  getPayments: (leaseId?: number) => request<PaymentDto[]>(withQuery('/api/payments', { leaseId })),
  createPayment: (data: PaymentRequest) =>
    request<PaymentDto>('/api/payments', { method: 'POST', body: JSON.stringify(data) }),
  deletePayment: (id: number) => request<void>(`/api/payments/${id}`, { method: 'DELETE' }),

  // Notifications
  getNotifications: (unreadOnly?: boolean) =>
    request<NotificationDto[]>(withQuery('/api/notifications', { unreadOnly })),
  getUnreadNotificationsCount: () => request<{ unreadCount: number }>('/api/notifications/unread-count'),
  checkNotificationsNow: () =>
    request<{ createdNotifications: number; unreadCount: number }>('/api/notifications/check-now', { method: 'POST' }),
  markNotificationRead: (id: number) =>
    request<{ id: number; read: boolean }>(`/api/notifications/${id}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () =>
    request<{ updated: number }>('/api/notifications/read-all', { method: 'PATCH' }),
};
