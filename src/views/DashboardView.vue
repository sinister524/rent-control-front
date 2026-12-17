<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  AlertTriangle,
  Building2,
  DoorOpen,
  Download,
  Gauge,
  RefreshCw,
  Wallet,
} from 'lucide-vue-next';
import { api } from '../api/client';
import type { ChargeDto, DashboardSummaryDto, LeaseDto } from '../types/api';
import { chargeStatusBadgeClass, chargeStatusLabel, chargeTypeLabel, formatDate, formatMoney } from '../utils/format';
import { useAppFeedback } from '../composables/useAppFeedback';
import DashboardCalendar from '../components/DashboardCalendar.vue';

const router = useRouter();
const { refreshUnreadCount, notify } = useAppFeedback();
const summary = ref<DashboardSummaryDto | null>(null);
const leases = ref<LeaseDto[]>([]);
const charges = ref<ChargeDto[]>([]);
const loading = ref(true);

async function load() {
  loading.value = true;
  try {
    const [summaryRes, leasesRes, chargesRes] = await Promise.all([
      api.getDashboard(),
      api.getLeases({ includeArchived: false }),
      api.getCharges(),
    ]);
    summary.value = summaryRes;
    leases.value = leasesRes;
    charges.value = chargesRes;
    await refreshUnreadCount();
  } catch (e) {
    notify((e as Error).message, 'error');
  } finally {
    loading.value = false;
  }
}

async function runNotificationCheck() {
  try {
    const res = await api.checkNotificationsNow();
    notify(`Проверка завершена: новых уведомлений — ${res.createdNotifications}`);
    await load();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

onMounted(load);
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Сводка</h1>
        <p class="text-sm text-slate-500">Общее состояние объектов, задолженностей и ближайших расчетных дат</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <a :href="api.backupUrl()" class="btn-secondary">
          <Download class="h-4 w-4" />
          Бэкап (ZIP)
        </a>
        <button class="btn-secondary" @click="runNotificationCheck">
          <RefreshCw class="h-4 w-4" />
          Проверить сроки и долги
        </button>
        <button class="btn-primary" @click="router.push('/payments')">
          <Wallet class="h-4 w-4" />
          Принять платеж
        </button>
      </div>
    </div>

    <div v-if="loading" class="card p-8 text-center text-sm text-slate-500">Загрузка сводки...</div>

    <template v-else-if="summary">
      <!-- KPI Grid -->
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div class="card p-5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium uppercase tracking-wide text-slate-500">Объекты / Помещения</span>
            <Building2 class="h-5 w-5 text-indigo-500" />
          </div>
          <div class="mt-2 text-2xl font-bold text-slate-900">
            {{ summary.propertiesCount }} <span class="text-base font-normal text-slate-400">/</span> {{ summary.premisesCount }}
          </div>
          <div class="mt-1 text-xs text-slate-500">
            Сдано: <span class="font-medium text-emerald-600">{{ summary.occupiedPremisesCount }}</span> · Свободно:
            <span class="font-medium text-slate-700">{{ summary.vacantPremisesCount }}</span>
            <template v-if="summary.maintenancePremisesCount > 0">
              · Ремонт: <span class="font-medium text-amber-600">{{ summary.maintenancePremisesCount }}</span>
            </template>
          </div>
        </div>

        <div class="card p-5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium uppercase tracking-wide text-slate-500">Ежемесячная аренда</span>
            <DoorOpen class="h-5 w-5 text-emerald-500" />
          </div>
          <div class="mt-2 text-2xl font-bold text-slate-900">{{ formatMoney(summary.monthlyRentTotal) }}</div>
          <div class="mt-1 text-xs text-slate-500">Активных договоров: {{ summary.activeLeasesCount }}</div>
        </div>

        <div class="card p-5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium uppercase tracking-wide text-slate-500">Просроченный долг</span>
            <AlertTriangle class="h-5 w-5" :class="summary.totalDebt > 0 ? 'text-rose-500' : 'text-emerald-500'" />
          </div>
          <div class="mt-2 text-2xl font-bold" :class="summary.totalDebt > 0 ? 'text-rose-600' : 'text-emerald-600'">
            {{ formatMoney(summary.totalDebt) }}
          </div>
          <div class="mt-1 text-xs text-slate-500">
            <div v-if="summary.totalDebt > 0">
              Аренда: {{ formatMoney(summary.rentDebtTotal) }} · ЖКХ: {{ formatMoney(summary.utilityDebtTotal) }}
            </div>
            <div>
              Предстоящие платежи: <strong class="text-slate-700">{{ formatMoney(summary.upcomingTotal) }}</strong>
            </div>
          </div>
        </div>

        <div class="card p-5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium uppercase tracking-wide text-slate-500">Приборы учета</span>
            <Gauge class="h-5 w-5 text-amber-500" />
          </div>
          <div class="mt-2 text-2xl font-bold text-slate-900">{{ summary.metersCount }}</div>
          <div class="mt-1 text-xs text-slate-500">
            Непрочитанных уведомлений:
            <span class="font-semibold text-indigo-600">{{ summary.unreadNotificationsCount }}</span>
          </div>
        </div>
      </div>

      <!-- Calendar -->
      <DashboardCalendar :leases="leases" :charges="charges" />

      <!-- Two-column details -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <!-- Debtors -->
        <div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 class="text-sm font-semibold text-slate-900">Арендаторы с просроченным долгом</h2>
            <RouterLink to="/tenants" class="text-xs font-medium text-indigo-600 hover:underline">Все арендаторы</RouterLink>
          </div>
          <div v-if="summary.debtorLeases.length === 0" class="p-6 text-center text-sm text-slate-500">
            Просроченных задолженностей нет
          </div>
          <div v-else class="divide-y divide-slate-100">
            <div
              v-for="lease in summary.debtorLeases"
              :key="lease.id"
              class="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
            >
              <div>
                <div class="text-sm font-semibold text-slate-900">{{ lease.tenantName }}</div>
                <div class="text-xs text-slate-500">{{ lease.propertyName }} — {{ lease.premiseName }}</div>
                <div class="mt-0.5 text-xs text-slate-500">
                  Аренда: {{ formatMoney(lease.rentDebt) }} · Счетчики: {{ formatMoney(lease.utilityDebt) }}
                </div>
              </div>
              <div class="text-right">
                <div class="text-sm font-bold text-rose-600">{{ formatMoney(lease.totalDebt) }}</div>
                <button
                  class="mt-1 text-xs font-medium text-indigo-600 hover:underline"
                  @click="router.push({ path: '/payments', query: { leaseId: String(lease.id) } })"
                >
                  Внести оплату →
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Upcoming & Overdue Charges -->
        <div class="card overflow-hidden">
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 class="text-sm font-semibold text-slate-900">Предстоящие и просроченные платежи (7 дн.)</h2>
            <RouterLink to="/payments" class="text-xs font-medium text-indigo-600 hover:underline">Весь график</RouterLink>
          </div>
          <div v-if="summary.upcomingAndOverdueCharges.length === 0" class="p-6 text-center text-sm text-slate-500">
            Ближайших неоплаченных начислений нет
          </div>
          <div v-else class="divide-y divide-slate-100">
            <div
              v-for="charge in summary.upcomingAndOverdueCharges"
              :key="charge.id"
              class="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
            >
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span
                    class="rounded-full px-2 py-0.5 text-[11px] font-medium"
                    :class="chargeStatusBadgeClass(charge.status)"
                  >
                    {{ chargeStatusLabel(charge.status) }}
                  </span>
                  <span class="text-xs text-slate-500">до {{ formatDate(charge.dueDate) }}</span>
                </div>
                <div class="mt-1 truncate text-sm font-medium text-slate-900">
                  {{ charge.tenantName }} · {{ chargeTypeLabel(charge.chargeType) }}
                </div>
                <div class="truncate text-xs text-slate-500">{{ charge.description || charge.premiseName }}</div>
              </div>
              <div class="text-right">
                <div
                  class="text-sm font-semibold"
                  :class="charge.overdueDebt > 0 ? 'text-rose-600' : 'text-slate-900'"
                >
                  {{ formatMoney(charge.remainingAmount) }}
                </div>
                <div v-if="charge.amountPaid > 0" class="text-[11px] text-slate-500">
                  оплачено {{ formatMoney(charge.amountPaid) }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
