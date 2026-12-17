<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  Archive,
  ArchiveRestore,
  Calendar,
  FileText,
  Pencil,
  Phone,
  Plus,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-vue-next';
import { api } from '../api/client';
import type { ChargeDto, LeaseDto, PremiseDto, TenantDto } from '../types/api';
import { chargeStatusBadgeClass, chargeStatusLabel, chargeTypeLabel, formatDate, formatMoney, todayIso } from '../utils/format';
import { useAppFeedback } from '../composables/useAppFeedback';
import ModalDialog from '../components/ModalDialog.vue';

const router = useRouter();
const { notify } = useAppFeedback();

const leases = ref<LeaseDto[]>([]);
const tenants = ref<TenantDto[]>([]);
const premises = ref<PremiseDto[]>([]);
const filterMode = ref<'active' | 'finished' | 'archived' | 'tenants'>('active');
const showArchivedTenants = ref(false);
const loading = ref(true);

// Standalone Tenant Edit Modal
const tenantOnlyModalOpen = ref(false);
const editingStandaloneTenantId = ref<number | null>(null);
const tenantOnlyForm = reactive({
  fullName: '',
  passportSeriesNum: '',
  passportIssuedBy: '',
  passportAddress: '',
  phone: '',
  emailOrMessenger: '',
  comment: '',
});

// Create/Edit Lease + Tenant Modal
const leaseModalOpen = ref(false);
const editingLeaseId = ref<number | null>(null);
const editingTenantId = ref<number | null>(null);
const tenantMode = ref<'new' | 'existing'>('new');
const scanFile = ref<File | null>(null);

const leaseForm = reactive({
  premiseId: 0,
  existingTenantId: 0,
  fullName: '',
  passportSeriesNum: '',
  passportIssuedBy: '',
  passportAddress: '',
  phone: '',
  emailOrMessenger: '',
  tenantComment: '',
  checkInDate: todayIso(),
  checkOutDate: '',
  billingDay: 5,
  monthlyRent: 40000,
  depositAmount: '' as string | number,
  active: true,
  leaseComment: '',
});

// Schedule Detail Modal
const scheduleModalOpen = ref(false);
const selectedLease = ref<LeaseDto | null>(null);
const leaseCharges = ref<ChargeDto[]>([]);
const loadingCharges = ref(false);

// Contract Scan Preview Modal
const scanModalOpen = ref(false);
const scanLease = ref<LeaseDto | null>(null);

const tenantById = computed(() => {
  const map = new Map<number, TenantDto>();
  tenants.value.forEach((t) => map.set(t.id, t));
  return map;
});

const activeTenants = computed(() => tenants.value.filter((t) => !t.archived));

const visibleTenantsList = computed(() =>
  tenants.value.filter((t) => (showArchivedTenants.value ? t.archived : !t.archived))
);

const filteredLeases = computed(() => {
  if (filterMode.value === 'active') return leases.value.filter((l) => l.active && !l.archived);
  if (filterMode.value === 'finished') return leases.value.filter((l) => !l.active && !l.archived);
  if (filterMode.value === 'archived') return leases.value.filter((l) => l.archived);
  return leases.value;
});

const availablePremisesForForm = computed(() =>
  premises.value.filter(
    (pr) => !pr.archived && !pr.propertyArchived && (pr.status === 'VACANT' || pr.id === leaseForm.premiseId)
  )
);

async function loadAll() {
  loading.value = true;
  try {
    const [leasesData, tenantsData, premisesData] = await Promise.all([
      api.getLeases({ includeArchived: true }),
      api.getTenants(true),
      api.getPremises(),
    ]);
    leases.value = leasesData;
    tenants.value = tenantsData;
    premises.value = premisesData;
  } catch (e) {
    notify((e as Error).message, 'error');
  } finally {
    loading.value = false;
  }
}

function openCreateLease() {
  editingLeaseId.value = null;
  editingTenantId.value = null;
  tenantMode.value = 'new';
  scanFile.value = null;

  const firstVacant = availablePremisesForForm.value[0];
  leaseForm.premiseId = firstVacant?.id ?? 0;
  leaseForm.existingTenantId = activeTenants.value[0]?.id ?? 0;
  leaseForm.fullName = '';
  leaseForm.passportSeriesNum = '';
  leaseForm.passportIssuedBy = '';
  leaseForm.passportAddress = '';
  leaseForm.phone = '';
  leaseForm.emailOrMessenger = '';
  leaseForm.tenantComment = '';
  leaseForm.checkInDate = todayIso();
  leaseForm.checkOutDate = '';
  leaseForm.billingDay = new Date().getDate();
  leaseForm.monthlyRent = 40000;
  leaseForm.depositAmount = '';
  leaseForm.active = true;
  leaseForm.leaseComment = '';
  leaseModalOpen.value = true;
}

function openEditLease(lease: LeaseDto) {
  editingLeaseId.value = lease.id;
  editingTenantId.value = lease.tenantId;
  tenantMode.value = 'new';
  scanFile.value = null;

  const tenant = tenantById.value.get(lease.tenantId);
  leaseForm.premiseId = lease.premiseId;
  leaseForm.existingTenantId = lease.tenantId;
  leaseForm.fullName = tenant?.fullName ?? lease.tenantName;
  leaseForm.passportSeriesNum = tenant?.passportSeriesNum ?? '';
  leaseForm.passportIssuedBy = tenant?.passportIssuedBy ?? '';
  leaseForm.passportAddress = tenant?.passportAddress ?? '';
  leaseForm.phone = tenant?.phone ?? lease.tenantPhone ?? '';
  leaseForm.emailOrMessenger = tenant?.emailOrMessenger ?? '';
  leaseForm.tenantComment = tenant?.comment ?? '';
  leaseForm.checkInDate = lease.checkInDate;
  leaseForm.checkOutDate = lease.checkOutDate ?? '';
  leaseForm.billingDay = lease.billingDay;
  leaseForm.monthlyRent = lease.monthlyRent;
  leaseForm.depositAmount = lease.depositAmount ?? '';
  leaseForm.active = lease.active;
  leaseForm.leaseComment = lease.comment ?? '';
  leaseModalOpen.value = true;
}

function onScanFileSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  scanFile.value = input.files?.[0] ?? null;
}

async function submitLease() {
  try {
    let savedLease: LeaseDto;
    if (editingLeaseId.value && editingTenantId.value) {
      await api.updateTenant(editingTenantId.value, {
        fullName: leaseForm.fullName,
        passportSeriesNum: leaseForm.passportSeriesNum || null,
        passportIssuedBy: leaseForm.passportIssuedBy || null,
        passportAddress: leaseForm.passportAddress || null,
        phone: leaseForm.phone || null,
        emailOrMessenger: leaseForm.emailOrMessenger || null,
        comment: leaseForm.tenantComment || null,
      });
      savedLease = await api.updateLease(editingLeaseId.value, {
        premiseId: Number(leaseForm.premiseId),
        tenantId: editingTenantId.value,
        checkInDate: leaseForm.checkInDate,
        checkOutDate: leaseForm.checkOutDate || null,
        billingDay: Number(leaseForm.billingDay),
        monthlyRent: Number(leaseForm.monthlyRent),
        depositAmount: leaseForm.depositAmount === '' ? null : Number(leaseForm.depositAmount),
        active: leaseForm.active,
        comment: leaseForm.leaseComment || null,
      });
      notify('Данные арендатора и договора обновлены');
    } else {
      const payload =
        tenantMode.value === 'existing'
          ? {
              premiseId: Number(leaseForm.premiseId),
              tenantId: Number(leaseForm.existingTenantId),
              checkInDate: leaseForm.checkInDate,
              checkOutDate: leaseForm.checkOutDate || null,
              billingDay: Number(leaseForm.billingDay),
              monthlyRent: Number(leaseForm.monthlyRent),
              depositAmount: leaseForm.depositAmount === '' ? null : Number(leaseForm.depositAmount),
              active: leaseForm.active,
              comment: leaseForm.leaseComment || null,
            }
          : {
              premiseId: Number(leaseForm.premiseId),
              newTenant: {
                fullName: leaseForm.fullName,
                passportSeriesNum: leaseForm.passportSeriesNum || null,
                passportIssuedBy: leaseForm.passportIssuedBy || null,
                passportAddress: leaseForm.passportAddress || null,
                phone: leaseForm.phone || null,
                emailOrMessenger: leaseForm.emailOrMessenger || null,
                comment: leaseForm.tenantComment || null,
              },
              checkInDate: leaseForm.checkInDate,
              checkOutDate: leaseForm.checkOutDate || null,
              billingDay: Number(leaseForm.billingDay),
              monthlyRent: Number(leaseForm.monthlyRent),
              depositAmount: leaseForm.depositAmount === '' ? null : Number(leaseForm.depositAmount),
              active: leaseForm.active,
              comment: leaseForm.leaseComment || null,
            };
      savedLease = await api.createLease(payload);
      editingLeaseId.value = savedLease.id;
      editingTenantId.value = savedLease.tenantId;
      notify('Арендатор заселен, график арендных платежей сформирован');
    }

    if (scanFile.value) {
      await api.uploadContractScan(savedLease.id, scanFile.value);
      notify('Скан договора загружен в локальное хранилище');
    }

    leaseModalOpen.value = false;
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function archiveLease(lease: LeaseDto) {
  const warning =
    `Отправить договор аренды («${lease.tenantName}» — ${lease.premiseName}) в архив?\n\n` +
    `• Договор будет завершен и перенесен в архив.\n` +
    `• Помещение «${lease.premiseName}» станет свободным (если оно не в архиве).\n` +
    `• Арендатор, объект и счетчики остаются активными.`;
  if (!confirm(warning)) return;
  try {
    await api.archiveLease(lease.id);
    notify('Договор отправлен в архив');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function unarchiveLease(lease: LeaseDto) {
  try {
    await api.unarchiveLease(lease.id);
    notify('Договор восстановлен из архива');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function removeLease(lease: LeaseDto) {
  if (!confirm(`Удалить договор аренды «${lease.tenantName}» (${lease.premiseName})?`)) {
    return;
  }
  try {
    await api.deleteLease(lease.id);
    notify('Договор удален');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

function openEditTenantOnly(t: TenantDto) {
  editingStandaloneTenantId.value = t.id;
  tenantOnlyForm.fullName = t.fullName;
  tenantOnlyForm.passportSeriesNum = t.passportSeriesNum ?? '';
  tenantOnlyForm.passportIssuedBy = t.passportIssuedBy ?? '';
  tenantOnlyForm.passportAddress = t.passportAddress ?? '';
  tenantOnlyForm.phone = t.phone ?? '';
  tenantOnlyForm.emailOrMessenger = t.emailOrMessenger ?? '';
  tenantOnlyForm.comment = t.comment ?? '';
  tenantOnlyModalOpen.value = true;
}

async function submitTenantOnly() {
  if (!editingStandaloneTenantId.value) return;
  try {
    await api.updateTenant(editingStandaloneTenantId.value, {
      fullName: tenantOnlyForm.fullName,
      passportSeriesNum: tenantOnlyForm.passportSeriesNum || null,
      passportIssuedBy: tenantOnlyForm.passportIssuedBy || null,
      passportAddress: tenantOnlyForm.passportAddress || null,
      phone: tenantOnlyForm.phone || null,
      emailOrMessenger: tenantOnlyForm.emailOrMessenger || null,
      comment: tenantOnlyForm.comment || null,
    });
    notify('Данные арендатора обновлены');
    tenantOnlyModalOpen.value = false;
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function archiveTenant(t: TenantDto) {
  const warning =
    `Отправить арендатора «${t.fullName}» в архив?\n\n` +
    `Внимание: в архив будут отправлены ТОЛЬКО договоры этого арендатора (${t.leasesCount} шт., из них действующих: ${t.activeLeasesCount}).\n` +
    `Помещения, объекты и счетчики останутся активными, а занятые помещения освободятся.`;
  if (!confirm(warning)) return;
  try {
    await api.archiveTenant(t.id);
    notify('Арендатор и его договоры отправлены в архив');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function unarchiveTenant(t: TenantDto) {
  try {
    await api.unarchiveTenant(t.id);
    notify('Арендатор восстановлен из архива');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function removeTenant(t: TenantDto) {
  if (!confirm(`Удалить арендатора «${t.fullName}»?`)) return;
  try {
    await api.deleteTenant(t.id);
    notify('Арендатор удален');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function openSchedule(lease: LeaseDto) {
  selectedLease.value = lease;
  scheduleModalOpen.value = true;
  loadingCharges.value = true;
  try {
    leaseCharges.value = await api.getCharges({ leaseId: lease.id });
  } catch (e) {
    notify((e as Error).message, 'error');
  } finally {
    loadingCharges.value = false;
  }
}

async function extendSchedule() {
  if (!selectedLease.value) return;
  try {
    const until = new Date();
    until.setMonth(until.getMonth() + 3);
    const iso = until.toISOString().slice(0, 10);
    const res = await api.generateLeaseSchedule(selectedLease.value.id, iso);
    notify(`Добавлено строк в график аренды: ${res.createdCharges}`);
    leaseCharges.value = await api.getCharges({ leaseId: selectedLease.value.id });
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

function openScanModal(lease: LeaseDto) {
  scanLease.value = lease;
  scanModalOpen.value = true;
}

async function uploadScanDirectly(event: Event) {
  if (!scanLease.value) return;
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    scanLease.value = await api.uploadContractScan(scanLease.value.id, file);
    notify('Скан договора сохранен');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function removeScan() {
  if (!scanLease.value || !confirm('Удалить прикрепленный скан договора?')) return;
  try {
    scanLease.value = await api.deleteContractScan(scanLease.value.id);
    notify('Скан договора удален');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

function isPdf(name: string | null): boolean {
  return Boolean(name && name.toLowerCase().endsWith('.pdf'));
}

onMounted(loadAll);
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Арендаторы и договоры аренды</h1>
        <p class="text-sm text-slate-500">Заселение в помещения, паспортные данные, сканы договоров и контроль долгов</p>
      </div>
      <button class="btn-primary" :disabled="premises.length === 0" @click="openCreateLease">
        <UserPlus class="h-4 w-4" />
        Добавить арендатора в помещение
      </button>
    </div>

    <!-- Filter Tabs -->
    <div class="flex flex-wrap items-center gap-2">
      <button
        class="rounded-lg px-3 py-1.5 text-xs font-medium transition"
        :class="filterMode === 'active' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-600'"
        @click="filterMode = 'active'"
      >
        Действующие ({{ leases.filter((l) => l.active && !l.archived).length }})
      </button>
      <button
        class="rounded-lg px-3 py-1.5 text-xs font-medium transition"
        :class="filterMode === 'finished' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-600'"
        @click="filterMode = 'finished'"
      >
        Завершенные ({{ leases.filter((l) => !l.active && !l.archived).length }})
      </button>
      <button
        class="rounded-lg px-3 py-1.5 text-xs font-medium transition"
        :class="filterMode === 'archived' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-600'"
        @click="filterMode = 'archived'"
      >
        Архив договоров ({{ leases.filter((l) => l.archived).length }})
      </button>
      <button
        class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition"
        :class="filterMode === 'tenants' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-600'"
        @click="filterMode = 'tenants'"
      >
        <Users class="h-3.5 w-3.5" />
        Справочник арендаторов ({{ activeTenants.length }})
      </button>
    </div>

    <div v-if="loading" class="card p-8 text-center text-sm text-slate-500">Загрузка...</div>

    <!-- Tenants Directory View -->
    <template v-else-if="filterMode === 'tenants'">
      <div class="flex items-center gap-2">
        <button
          class="rounded-lg px-2.5 py-1 text-xs font-medium"
          :class="!showArchivedTenants ? 'bg-slate-800 text-white' : 'border border-slate-200 bg-white text-slate-600'"
          @click="showArchivedTenants = false"
        >
          Активные ({{ activeTenants.length }})
        </button>
        <button
          class="rounded-lg px-2.5 py-1 text-xs font-medium"
          :class="showArchivedTenants ? 'bg-slate-800 text-white' : 'border border-slate-200 bg-white text-slate-600'"
          @click="showArchivedTenants = true"
        >
          Архив арендаторов ({{ tenants.length - activeTenants.length }})
        </button>
      </div>

      <div v-if="visibleTenantsList.length === 0" class="card p-8 text-center text-sm text-slate-500">
        {{ showArchivedTenants ? 'Архив арендаторов пуст.' : 'Активных арендаторов пока нет.' }}
      </div>

      <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div v-for="t in visibleTenantsList" :key="t.id" class="card p-4 space-y-2.5" :class="t.archived ? 'opacity-80' : ''">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex items-center gap-2">
                <h3 class="text-sm font-bold text-slate-900">{{ t.fullName }}</h3>
                <span v-if="t.archived" class="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-700">Архив</span>
              </div>
              <div class="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-600">
                <span v-if="t.phone">{{ t.phone }}</span>
                <span v-if="t.emailOrMessenger">{{ t.emailOrMessenger }}</span>
                <span v-if="t.passportSeriesNum">Паспорт: {{ t.passportSeriesNum }}</span>
              </div>
            </div>
            <div class="flex items-center gap-1">
              <button v-if="!t.archived" class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Редактировать" @click="openEditTenantOnly(t)">
                <Pencil class="h-4 w-4" />
              </button>
              <button v-if="!t.archived" class="rounded-lg p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-700" title="Отправить в архив" @click="archiveTenant(t)">
                <Archive class="h-4 w-4" />
              </button>
              <button v-if="t.archived" class="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700" title="Восстановить из архива" @click="unarchiveTenant(t)">
                <ArchiveRestore class="h-4 w-4" />
              </button>
              <button class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Удалить" @click="removeTenant(t)">
                <Trash2 class="h-4 w-4" />
              </button>
            </div>
          </div>
          <div class="text-xs text-slate-500">
            Договоров всего: <strong class="text-slate-800">{{ t.leasesCount }}</strong> ·
            Действующих: <strong class="text-emerald-700">{{ t.activeLeasesCount }}</strong>
          </div>
          <p v-if="t.comment" class="text-xs text-slate-500">{{ t.comment }}</p>
        </div>
      </div>
    </template>

    <div v-else-if="filteredLeases.length === 0" class="card p-8 text-center text-sm text-slate-500">
      Нет договоров аренды в выбранной категории.
    </div>

    <div v-else class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div v-for="lease in filteredLeases" :key="lease.id" class="card flex flex-col justify-between p-5">
        <div class="space-y-3">
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <span
                  class="rounded-full px-2 py-0.5 text-[11px] font-medium"
                  :class="
                    lease.archived
                      ? 'bg-slate-200 text-slate-700'
                      : lease.active
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-100 text-slate-600'
                  "
                >
                  {{ lease.archived ? 'В архиве' : lease.active ? 'Действующий' : 'Завершен' }}
                </span>
                <span class="text-xs text-slate-500">{{ lease.propertyName }} — {{ lease.premiseName }}</span>
              </div>
              <h3 class="mt-1.5 text-base font-bold text-slate-900">{{ lease.tenantName }}</h3>
              <div class="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                <span v-if="lease.tenantPhone" class="flex items-center gap-1">
                  <Phone class="h-3.5 w-3.5 text-slate-400" /> {{ lease.tenantPhone }}
                </span>
                <span v-if="tenantById.get(lease.tenantId)?.passportSeriesNum">
                  Паспорт: {{ tenantById.get(lease.tenantId)?.passportSeriesNum }}
                </span>
              </div>
            </div>

            <div class="flex items-center gap-1">
              <button v-if="!lease.archived" class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Редактировать" @click="openEditLease(lease)">
                <Pencil class="h-4 w-4" />
              </button>
              <button v-if="!lease.archived" class="rounded-lg p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-700" title="Отправить в архив" @click="archiveLease(lease)">
                <Archive class="h-4 w-4" />
              </button>
              <button v-if="lease.archived" class="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700" title="Восстановить из архива" @click="unarchiveLease(lease)">
                <ArchiveRestore class="h-4 w-4" />
              </button>
              <button class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Удалить" @click="removeLease(lease)">
                <Trash2 class="h-4 w-4" />
              </button>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2.5 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-4">
            <div>
              <div class="text-[10px] text-slate-400">Аренда / мес.</div>
              <div class="font-semibold text-slate-900">{{ formatMoney(lease.monthlyRent) }}</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400">Расчетная дата</div>
              <div class="font-semibold text-slate-900">{{ lease.billingDay }}-е число</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400">Заезд</div>
              <div class="font-medium text-slate-800">{{ formatDate(lease.checkInDate) }}</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400">Выезд</div>
              <div class="font-medium text-slate-800">{{ formatDate(lease.checkOutDate) }}</div>
            </div>
          </div>

          <!-- Debt & Upcoming breakdown -->
          <div
            class="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
            :class="lease.totalDebt > 0 ? 'border-rose-200 bg-rose-50/70' : 'border-emerald-200 bg-emerald-50/60'"
          >
            <div v-if="lease.totalDebt > 0" class="space-x-3 text-slate-700">
              <span>Долг аренда: <strong>{{ formatMoney(lease.rentDebt) }}</strong></span>
              <span>Долг ЖКХ: <strong>{{ formatMoney(lease.utilityDebt) }}</strong></span>
              <span v-if="lease.upcomingAmount > 0" class="text-slate-500">
                Предстоящие: <strong>{{ formatMoney(lease.upcomingAmount) }}</strong>
              </span>
            </div>
            <div v-else class="text-slate-700">
              <span class="font-medium text-emerald-700">Долгов нет</span>
              <span v-if="lease.upcomingAmount > 0" class="ml-3 text-slate-600">
                Запланировано / предстоящие: <strong>{{ formatMoney(lease.upcomingAmount) }}</strong>
              </span>
            </div>
            <div v-if="lease.totalDebt > 0" class="font-bold text-rose-700">
              Просроченный долг: {{ formatMoney(lease.totalDebt) }}
            </div>
          </div>

          <p v-if="lease.comment || tenantById.get(lease.tenantId)?.comment" class="text-xs text-slate-500">
            {{ lease.comment || tenantById.get(lease.tenantId)?.comment }}
          </p>
        </div>

        <div class="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          <button class="btn-secondary !px-2.5 !py-1.5 text-xs" @click="openSchedule(lease)">
            <Calendar class="h-3.5 w-3.5" />
            График платежей
          </button>
          <button class="btn-secondary !px-2.5 !py-1.5 text-xs" @click="openScanModal(lease)">
            <FileText class="h-3.5 w-3.5" :class="lease.hasContractScan ? 'text-indigo-600' : 'text-slate-400'" />
            {{ lease.hasContractScan ? 'Скан договора' : 'Прикрепить скан' }}
          </button>
          <button
            class="btn-primary ml-auto !px-2.5 !py-1.5 text-xs"
            @click="router.push({ path: '/payments', query: { leaseId: String(lease.id) } })"
          >
            <Wallet class="h-3.5 w-3.5" />
            Принять оплату
          </button>
        </div>
      </div>
    </div>

    <!-- Create / Edit Tenant + Lease Modal -->
    <ModalDialog
      :open="leaseModalOpen"
      :title="editingLeaseId ? 'Редактировать арендатора и договор' : 'Заселение арендатора в помещение'"
      max-width-class="max-w-2xl"
      @close="leaseModalOpen = false"
    >
      <form class="space-y-5" @submit.prevent="submitLease">
        <!-- Premise & Mode -->
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Помещение *</label>
            <select v-model.number="leaseForm.premiseId" required class="input-field">
              <option v-for="pr in availablePremisesForForm" :key="pr.id" :value="pr.id">
                {{ pr.propertyName }} — {{ pr.nameOrNumber }} ({{ pr.areaSqm ? `${pr.areaSqm} м²` : pr.premiseType }})
              </option>
            </select>
          </div>
          <div v-if="!editingLeaseId && activeTenants.length > 0">
            <label class="mb-1 block text-xs font-medium text-slate-700">Выбор арендатора</label>
            <div class="flex gap-2">
              <button
                type="button"
                class="flex-1 rounded-lg border py-2 text-xs font-medium"
                :class="tenantMode === 'new' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-300 bg-white text-slate-600'"
                @click="tenantMode = 'new'"
              >
                Новый арендатор
              </button>
              <button
                type="button"
                class="flex-1 rounded-lg border py-2 text-xs font-medium"
                :class="tenantMode === 'existing' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-300 bg-white text-slate-600'"
                @click="tenantMode = 'existing'"
              >
                Из базы ({{ activeTenants.length }})
              </button>
            </div>
          </div>
        </div>

        <!-- Existing Tenant Picker -->
        <div v-if="!editingLeaseId && tenantMode === 'existing'">
          <label class="mb-1 block text-xs font-medium text-slate-700">Выберите арендатора *</label>
          <select v-model.number="leaseForm.existingTenantId" required class="input-field">
            <option v-for="t in activeTenants" :key="t.id" :value="t.id">
              {{ t.fullName }}{{ t.phone ? ` (${t.phone})` : '' }}
            </option>
          </select>
        </div>

        <!-- Tenant Personal & Passport Fields -->
        <div v-else class="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">Информация об арендаторе</div>
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div class="sm:col-span-2">
              <label class="mb-1 block text-xs font-medium text-slate-700">ФИО арендатора (или ИП / ООО) *</label>
              <input v-model="leaseForm.fullName" required class="input-field" placeholder="Иванов Иван Иванович" />
            </div>
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-700">Серия и номер паспорта</label>
              <input v-model="leaseForm.passportSeriesNum" class="input-field" placeholder="4510 123456" />
            </div>
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-700">Телефон</label>
              <input v-model="leaseForm.phone" class="input-field" placeholder="+7 (999) 123-45-67" />
            </div>
            <div class="sm:col-span-2">
              <label class="mb-1 block text-xs font-medium text-slate-700">Кем и когда выдан паспорт</label>
              <input v-model="leaseForm.passportIssuedBy" class="input-field" placeholder="ГУ МВД России по г. Москве, 12.05.2019" />
            </div>
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-700">Адрес регистрации</label>
              <input v-model="leaseForm.passportAddress" class="input-field" placeholder="г. Москва, ул. ..." />
            </div>
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-700">Email / Telegram / WhatsApp</label>
              <input v-model="leaseForm.emailOrMessenger" class="input-field" placeholder="@username или email@example.ru" />
            </div>
            <div class="sm:col-span-2">
              <label class="mb-1 block text-xs font-medium text-slate-700">Комментарий об арендаторе</label>
              <input v-model="leaseForm.tenantComment" class="input-field" placeholder="Дополнительные контакты, особенности" />
            </div>
          </div>
        </div>

        <!-- Lease Terms -->
        <div class="space-y-3 rounded-xl border border-slate-200 p-4">
          <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">Условия аренды и договор</div>
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-700">Дата заезда *</label>
              <input v-model="leaseForm.checkInDate" type="date" required class="input-field" />
            </div>
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-700">Дата выезда</label>
              <input v-model="leaseForm.checkOutDate" type="date" class="input-field" />
            </div>
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-700">Расчетная дата (день 1–31) *</label>
              <input v-model.number="leaseForm.billingDay" type="number" min="1" max="31" required class="input-field" />
            </div>
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-700">Арендная плата (₽/мес) *</label>
              <input v-model.number="leaseForm.monthlyRent" type="number" step="0.01" min="0" required class="input-field" />
            </div>
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-700">Залог / депозит (₽)</label>
              <input v-model="leaseForm.depositAmount" type="number" step="0.01" min="0" class="input-field" />
            </div>
            <div class="flex items-end pb-2">
              <label class="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input v-model="leaseForm.active" type="checkbox" class="rounded border-slate-300 text-indigo-600" />
                Договор активен
              </label>
            </div>
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Скан договора аренды (PDF, JPG, PNG)</label>
            <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" class="input-field text-xs" @change="onScanFileSelected" />
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Комментарий по договору</label>
            <textarea v-model="leaseForm.leaseComment" rows="2" class="input-field" placeholder="Особые условия оплаты, счетчики и т.д." />
          </div>
        </div>

        <div class="flex justify-end gap-2">
          <button type="button" class="btn-secondary" @click="leaseModalOpen = false">Отмена</button>
          <button type="submit" class="btn-primary">Сохранить</button>
        </div>
      </form>
    </ModalDialog>

    <!-- Lease Schedule Modal -->
    <ModalDialog
      :open="scheduleModalOpen"
      :title="selectedLease ? `График платежей — ${selectedLease.tenantName}` : 'График платежей'"
      max-width-class="max-w-3xl"
      @close="scheduleModalOpen = false"
    >
      <div v-if="selectedLease" class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-xs text-slate-600">
            {{ selectedLease.propertyName }} — {{ selectedLease.premiseName }} · Расчетный день:
            <strong>{{ selectedLease.billingDay }}-е число</strong>
          </div>
          <div class="flex gap-2">
            <button class="btn-secondary !px-3 !py-1.5 text-xs" @click="extendSchedule">
              <Plus class="h-3.5 w-3.5" />
              Достроить график (+3 мес.)
            </button>
            <button
              class="btn-primary !px-3 !py-1.5 text-xs"
              @click="router.push({ path: '/payments', query: { leaseId: String(selectedLease.id) } })"
            >
              Принять платеж
            </button>
          </div>
        </div>

        <div v-if="loadingCharges" class="py-6 text-center text-sm text-slate-500">Загрузка графика...</div>
        <div v-else-if="leaseCharges.length === 0" class="py-6 text-center text-sm text-slate-500">Нет начислений</div>
        <div v-else class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="w-full border-collapse text-left text-xs">
            <thead class="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th class="px-3 py-2 font-medium">Срок</th>
                <th class="px-3 py-2 font-medium">Тип / Описание</th>
                <th class="px-3 py-2 font-medium">Начислено</th>
                <th class="px-3 py-2 font-medium">Оплачено</th>
                <th class="px-3 py-2 font-medium">Остаток</th>
                <th class="px-3 py-2 font-medium">Статус</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="c in leaseCharges" :key="c.id">
                <td class="whitespace-nowrap px-3 py-2 font-medium">{{ formatDate(c.dueDate) }}</td>
                <td class="px-3 py-2">
                  <div class="font-medium text-slate-900">{{ chargeTypeLabel(c.chargeType) }}</div>
                  <div class="text-[11px] text-slate-500">{{ c.description }}</div>
                </td>
                <td class="whitespace-nowrap px-3 py-2">{{ formatMoney(c.amountDue) }}</td>
                <td class="whitespace-nowrap px-3 py-2 text-emerald-700">{{ formatMoney(c.amountPaid) }}</td>
                <td class="whitespace-nowrap px-3 py-2 font-semibold" :class="c.overdueDebt > 0 ? 'text-rose-600' : 'text-slate-700'">
                  {{ c.remainingAmount > 0 ? formatMoney(c.remainingAmount) : '—' }}
                </td>
                <td class="whitespace-nowrap px-3 py-2">
                  <span
                    class="rounded-full px-2 py-0.5 text-[10px] font-medium"
                    :class="chargeStatusBadgeClass(c.status)"
                  >
                    {{ chargeStatusLabel(c.status) }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </ModalDialog>

    <!-- Contract Scan Viewer / Uploader Modal -->
    <ModalDialog
      :open="scanModalOpen"
      :title="scanLease ? `Скан договора — ${scanLease.tenantName}` : 'Скан договора'"
      max-width-class="max-w-3xl"
      @close="scanModalOpen = false"
    >
      <div v-if="scanLease" class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-xs text-slate-600">
            Файл: <strong>{{ scanLease.contractScanOriginalName || 'не прикреплен' }}</strong>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <label class="btn-secondary cursor-pointer !px-3 !py-1.5 text-xs">
              <Upload class="h-3.5 w-3.5" />
              {{ scanLease.hasContractScan ? 'Заменить файл' : 'Загрузить скан' }}
              <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" class="hidden" @change="uploadScanDirectly" />
            </label>
            <a
              v-if="scanLease.hasContractScan"
              :href="api.contractScanUrl(scanLease.id)"
              target="_blank"
              class="btn-primary !px-3 !py-1.5 text-xs"
            >
              Открыть в новой вкладке
            </a>
            <button v-if="scanLease.hasContractScan" class="btn-danger" @click="removeScan">
              Удалить
            </button>
          </div>
        </div>

        <div v-if="scanLease.hasContractScan" class="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          <iframe
            v-if="isPdf(scanLease.contractScanOriginalName)"
            :src="api.contractScanUrl(scanLease.id)"
            class="h-[60vh] w-full"
          />
          <img
            v-else
            :src="api.contractScanUrl(scanLease.id)"
            alt="Скан договора"
            class="mx-auto max-h-[60vh] object-contain"
          />
        </div>
        <div v-else class="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
          Скан договора еще не загружен. Выберите PDF или фото договора выше — файл сохранится локально в папке <code class="font-mono">data/contracts/</code>.
        </div>
      </div>
    </ModalDialog>

    <!-- Standalone Tenant Edit Modal -->
    <ModalDialog
      :open="tenantOnlyModalOpen"
      title="Редактировать карточку арендатора"
      max-width-class="max-w-lg"
      @close="tenantOnlyModalOpen = false"
    >
      <form class="space-y-3" @submit.prevent="submitTenantOnly">
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700">ФИО арендатора (или ИП / ООО) *</label>
          <input v-model="tenantOnlyForm.fullName" required class="input-field" />
        </div>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Серия и номер паспорта</label>
            <input v-model="tenantOnlyForm.passportSeriesNum" class="input-field" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Телефон</label>
            <input v-model="tenantOnlyForm.phone" class="input-field" />
          </div>
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700">Кем и когда выдан паспорт</label>
          <input v-model="tenantOnlyForm.passportIssuedBy" class="input-field" />
        </div>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Адрес регистрации</label>
            <input v-model="tenantOnlyForm.passportAddress" class="input-field" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Email / Telegram / WhatsApp</label>
            <input v-model="tenantOnlyForm.emailOrMessenger" class="input-field" />
          </div>
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700">Комментарий</label>
          <textarea v-model="tenantOnlyForm.comment" rows="2" class="input-field" />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-secondary" @click="tenantOnlyModalOpen = false">Отмена</button>
          <button type="submit" class="btn-primary">Сохранить</button>
        </div>
      </form>
    </ModalDialog>
  </div>
</template>
