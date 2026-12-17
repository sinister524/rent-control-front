export type PremiseStatus = 'VACANT' | 'OCCUPIED' | 'MAINTENANCE';
export type AllocationRule = 'BY_AREA' | 'EQUAL' | 'NONE';
export type ChargeType = 'RENT' | 'UTILITY' | 'OTHER';
export type ChargeStatus = 'PLANNED' | 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE';
export type PaymentMethod = 'CASH' | 'CARD_TRANSFER' | 'BANK_ACCOUNT';
export type NotificationType = 'BILLING_UPCOMING_3D' | 'BILLING_TODAY' | 'DEBT_OVERDUE';

export interface PropertyDto {
  id: number;
  name: string;
  address: string;
  description: string | null;
  archived: boolean;
  createdAt: string;
  premisesCount: number;
  metersCount: number;
  activeLeasesCount: number;
}

export interface PropertyRequest {
  name: string;
  address: string;
  description?: string | null;
}

export interface PremiseDto {
  id: number;
  propertyId: number;
  propertyName: string;
  propertyArchived: boolean;
  nameOrNumber: string;
  premiseType: string;
  floor: number | null;
  areaSqm: number | null;
  roomsCount: number | null;
  status: PremiseStatus;
  notes: string | null;
  archived: boolean;
  createdAt: string;
  leasesCount: number;
  metersCount: number;
}

export interface PremiseRequest {
  propertyId: number;
  nameOrNumber: string;
  premiseType: string;
  floor?: number | null;
  areaSqm?: number | null;
  roomsCount?: number | null;
  status?: PremiseStatus;
  notes?: string | null;
}

export interface MeterDto {
  id: number;
  propertyId: number;
  propertyName: string;
  propertyArchived: boolean;
  premiseId: number | null;
  premiseName: string | null;
  premiseArchived: boolean;
  meterType: string;
  name: string;
  serialNumber: string | null;
  unit: string;
  tariffRate: number;
  initialValue: number;
  latestValue: number;
  latestReadingDate: string | null;
  allocationRule: AllocationRule;
  active: boolean;
  archived: boolean;
  readingsCount: number;
  createdAt: string;
}

export interface MeterRequest {
  propertyId: number;
  premiseId?: number | null;
  meterType: string;
  name: string;
  serialNumber?: string | null;
  unit: string;
  tariffRate: number;
  initialValue: number;
  allocationRule?: AllocationRule;
  active?: boolean;
}

export interface TenantUtilityShare {
  leaseId: number;
  tenantName: string;
  premiseName: string;
  shareRatio: number;
  amount: number;
}

export interface MeterReadingPreviewDto {
  meterId: number;
  meterName: string;
  meterType: string;
  unit: string;
  previousValue: number;
  currentValue: number;
  consumption: number;
  tariffApplied: number;
  calculatedAmount: number;
  shares: TenantUtilityShare[];
  warnings?: string[];
}

export interface MeterReadingRequest {
  meterId: number;
  readingDate: string;
  currentValue: number;
  previousValue?: number | null;
  tariffRate?: number | null;
  dueDate?: string | null;
  createCharges?: boolean;
  comment?: string | null;
}

export interface MeterReadingDto {
  id: number;
  meterId: number;
  meterName: string;
  meterType: string;
  unit: string;
  propertyId: number;
  propertyName: string;
  premiseId: number | null;
  premiseName: string | null;
  readingDate: string;
  previousValue: number;
  currentValue: number;
  consumption: number;
  tariffApplied: number;
  calculatedAmount: number;
  comment: string | null;
  generatedChargesCount: number;
  createdAt: string;
}

export interface TenantDto {
  id: number;
  fullName: string;
  passportSeriesNum: string | null;
  passportIssuedBy: string | null;
  passportAddress: string | null;
  phone: string | null;
  emailOrMessenger: string | null;
  comment: string | null;
  archived: boolean;
  leasesCount: number;
  activeLeasesCount: number;
  createdAt: string;
}

export interface TenantRequest {
  fullName: string;
  passportSeriesNum?: string | null;
  passportIssuedBy?: string | null;
  passportAddress?: string | null;
  phone?: string | null;
  emailOrMessenger?: string | null;
  comment?: string | null;
}

export interface LeaseDto {
  id: number;
  propertyId: number;
  propertyName: string;
  propertyArchived: boolean;
  premiseId: number;
  premiseName: string;
  premiseArchived: boolean;
  premiseAreaSqm: number | null;
  tenantId: number;
  tenantName: string;
  tenantPhone: string | null;
  tenantArchived: boolean;
  contractScanOriginalName: string | null;
  hasContractScan: boolean;
  checkInDate: string;
  checkOutDate: string | null;
  billingDay: number;
  monthlyRent: number;
  depositAmount: number | null;
  active: boolean;
  archived: boolean;
  comment: string | null;
  rentDebt: number;
  utilityDebt: number;
  totalDebt: number;
  upcomingAmount: number;
  advanceBalance: number;
  paymentsCount: number;
  createdAt: string;
}

export interface LeaseRequest {
  premiseId: number;
  tenantId?: number | null;
  newTenant?: TenantRequest | null;
  checkInDate: string;
  checkOutDate?: string | null;
  billingDay: number;
  monthlyRent: number;
  depositAmount?: number | null;
  active?: boolean;
  comment?: string | null;
}

export interface ChargeDto {
  id: number;
  leaseId: number;
  tenantName: string;
  propertyName: string;
  premiseName: string;
  meterReadingId: number | null;
  chargeType: ChargeType;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  amountDue: number;
  amountPaid: number;
  remainingAmount: number;
  overdueDebt: number;
  status: ChargeStatus;
  description: string | null;
  createdAt: string;
}

export interface ChargeRequest {
  leaseId: number;
  chargeType: ChargeType;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  amountDue: number;
  description?: string | null;
}

export interface PaymentAllocationDetail {
  id: number;
  chargeId: number;
  chargeType: ChargeType;
  chargeDueDate: string;
  chargeDescription: string | null;
  allocatedAmount: number;
}

export interface PaymentDto {
  id: number;
  leaseId: number;
  tenantName: string;
  propertyName: string;
  premiseName: string;
  paymentDate: string;
  totalAmount: number;
  allocatedTotal: number;
  unallocatedRemainder: number;
  paymentMethod: PaymentMethod;
  comment: string | null;
  allocations: PaymentAllocationDetail[];
  createdAt: string;
}

export interface PaymentRequest {
  leaseId: number;
  paymentDate: string;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  mode: 'AUTO_FIFO' | 'MANUAL';
  allocations?: { chargeId: number; allocatedAmount: number }[];
  comment?: string | null;
}

export interface NotificationDto {
  id: number;
  leaseId: number;
  chargeId: number | null;
  tenantName: string;
  locationLabel: string;
  notificationType: NotificationType;
  title: string;
  message: string;
  triggerDate: string;
  read: boolean;
  createdAt: string;
}

export interface DashboardSummaryDto {
  propertiesCount: number;
  premisesCount: number;
  occupiedPremisesCount: number;
  vacantPremisesCount: number;
  maintenancePremisesCount: number;
  activeLeasesCount: number;
  metersCount: number;
  monthlyRentTotal: number;
  rentDebtTotal: number;
  utilityDebtTotal: number;
  totalDebt: number;
  upcomingTotal: number;
  unreadNotificationsCount: number;
  debtorLeases: LeaseDto[];
  upcomingAndOverdueCharges: ChargeDto[];
}

export interface SystemInfoDto {
  appName: string;
  port: number;
  localUrl: string;
  lanUrls: string[];
  dataDir: string;
  databaseFile: string;
}
