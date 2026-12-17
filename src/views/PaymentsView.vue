<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { Pencil, Plus, Trash2, Wallet } from 'lucide-vue-next';
import { api } from '../api/client';
import type { ChargeDto, ChargeStatus, ChargeType, LeaseDto, PaymentDto, PaymentMethod } from '../types/api';
import {
  chargeStatusBadgeClass,
  chargeStatusLabel,
  chargeTypeLabel,
  formatDate,
  formatMoney,
  paymentMethodLabel,
  todayIso,
} from '../utils/format';
import { useAppFeedback } from '../composables/useAppFeedback';
import ModalDialog from '../components/ModalDialog.vue';

const route = useRoute();
const { notify, refreshUnreadCount } = useAppFeedback();

const leases = ref<LeaseDto[]>([]);
const charges = ref<ChargeDto[]>([]);
const payments = ref<PaymentDto[]>([]);
const activeTab = ref<'schedule' | 'payments'>('schedule');
const loading = ref(true);

// Filters
const filterLeaseId = ref<number | ''>('');
const filterChargeType = ref<ChargeType | ''>('');
const filterChargeStatus = ref<ChargeStatus | 'UNPAID' | 'UPCOMING' | ''>('');

// Payment Modal
const paymentModalOpen = ref(false);
const payForm = reactive({
  leaseId: 0,
  paymentDate: todayIso(),
  totalAmount: 0,
  paymentMethod: 'CARD_TRANSFER' as PaymentMethod,
  mode: 'AUTO_FIFO' as 'AUTO_FIFO' | 'MANUAL',
  comment: '',
});
const manualAmounts = reactive<Record<number, number>>({});

// Extra / Edit Charge Modal
const chargeModalOpen = ref(false);
const editingChargeId = ref<number | null>(null);
const chargeForm = reactive({
  leaseId: 0,
  chargeType: 'OTHER' as ChargeType,
  periodStart: todayIso(),
  periodEnd: todayIso(),
  dueDate: todayIso(),
  amountDue: 0,
  description: '',
});

const selectedPayLease = computed(() =>
  leases.value.find((l) => l.id === Number(payForm.leaseId)) ?? null
);

const unpaidChargesForPayLease = computed(() =>
  charges.value
    .filter((c) => c.leaseId === Number(payForm.leaseId) && c.remainingAmount > 0)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
);

const manualAllocatedSum = computed(() =>
  unpaidChargesForPayLease.value.reduce((sum, c) => sum + (Number(manualAmounts[c.id]) || 0), 0)
);

const totalUnpaidForPayLease = computed(() =>
  Number(unpaidChargesForPayLease.value.reduce((sum, c) => sum + c.remainingAmount, 0).toFixed(2))
);

const autoFifoOverpayment = computed(() => {
  if (payForm.mode !== 'AUTO_FIFO') return 0;
  const diff = Number(payForm.totalAmount) - totalUnpaidForPayLease.value;
  return diff > 0.009 ? Number(diff.toFixed(2)) : 0;
});

const filteredCharges = computed(() =>
  charges.value.filter((c) => {
    if (filterLeaseId.value !== '' && c.leaseId !== Number(filterLeaseId.value)) return false;
    if (filterChargeType.value !== '' && c.chargeType !== filterChargeType.value) return false;
    if (filterChargeStatus.value === 'UNPAID' && c.remainingAmount <= 0) return false;
    if (filterChargeStatus.value === 'UPCOMING' && (c.remainingAmount <= 0 || c.overdueDebt > 0)) return false;
    if (
      filterChargeStatus.value !== '' &&
      filterChargeStatus.value !== 'UNPAID' &&
      filterChargeStatus.value !== 'UPCOMING' &&
      c.status !== filterChargeStatus.value
    ) {
      return false;
    }
    return true;
  })
);

const filteredPayments = computed(() =>
  payments.value.filter((p) => filterLeaseId.value === '' || p.leaseId === Number(filterLeaseId.value))
);

watch(
  () => payForm.leaseId,
  () => {
    Object.keys(manualAmounts).forEach((k) => delete manualAmounts[Number(k)]);
    const lease = selectedPayLease.value;
    if (lease) {
      payForm.totalAmount =
        lease.totalDebt > 0
          ? lease.totalDebt
          : lease.upcomingAmount > 0
            ? lease.upcomingAmount
            : lease.monthlyRent;
    }
  }
);

async function loadAll() {
  loading.value = true;
  try {
    const [leasesData, chargesData, paymentsData] = await Promise.all([
      api.getLeases(),
      api.getCharges(),
      api.getPayments(),
    ]);
    leases.value = leasesData;
    charges.value = chargesData;
    payments.value = paymentsData;
    await refreshUnreadCount();
  } catch (e) {
    notify((e as Error).message, 'error');
  } finally {
    loading.value = false;
  }
}

function openPaymentModal(leaseId?: number) {
  const targetLease =
    leases.value.find((l) => l.id === leaseId) ??
    leases.value.find((l) => l.totalDebt > 0) ??
    leases.value[0];

  if (!targetLease) {
    notify('Сначала добавьте арендатора и договор аренды', 'error');
    return;
  }

  Object.keys(manualAmounts).forEach((k) => delete manualAmounts[Number(k)]);
  payForm.leaseId = targetLease.id;
  payForm.paymentDate = todayIso();
  payForm.totalAmount =
    targetLease.totalDebt > 0
      ? targetLease.totalDebt
      : targetLease.upcomingAmount > 0
        ? targetLease.upcomingAmount
        : targetLease.monthlyRent;
  payForm.paymentMethod = 'CARD_TRANSFER';
  payForm.mode = 'AUTO_FIFO';
  payForm.comment = '';
  paymentModalOpen.value = true;
}

function fillQuickAmount(amount: number) {
  if (amount > 0) {
    payForm.totalAmount = Number(amount.toFixed(2));
  }
}

function fillManualCharge(charge: ChargeDto) {
  manualAmounts[charge.id] = charge.remainingAmount;
  payForm.totalAmount = Number(manualAllocatedSum.value.toFixed(2));
}

async function submitPayment() {
  try {
    const allocations =
      payForm.mode === 'MANUAL'
        ? unpaidChargesForPayLease.value
            .map((c) => ({ chargeId: c.id, allocatedAmount: Number(manualAmounts[c.id]) || 0 }))
            .filter((item) => item.allocatedAmount > 0)
        : undefined;

    await api.createPayment({
      leaseId: Number(payForm.leaseId),
      paymentDate: payForm.paymentDate,
      totalAmount: Number(payForm.totalAmount),
      paymentMethod: payForm.paymentMethod,
      mode: payForm.mode,
      allocations,
      comment: payForm.comment || null,
    });
    notify('Платеж проведен, долг пересчитан');
    paymentModalOpen.value = false;
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function removePayment(p: PaymentDto) {
  if (!confirm(`Удалить платеж от ${formatDate(p.paymentDate)} на сумму ${formatMoney(p.totalAmount)}? Долг по связанным начислениям будет восстановлен.`)) {
    return;
  }
  try {
    await api.deletePayment(p.id);
    notify('Платеж удален, остатки долга пересчитаны');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

function openCreateCharge() {
  const target = leases.value[0];
  if (!target) {
    notify('Сначала добавьте договор аренды', 'error');
    return;
  }
  editingChargeId.value = null;
  chargeForm.leaseId = filterLeaseId.value !== '' ? Number(filterLeaseId.value) : target.id;
  chargeForm.chargeType = 'OTHER';
  chargeForm.periodStart = todayIso();
  chargeForm.periodEnd = todayIso();
  chargeForm.dueDate = todayIso();
  chargeForm.amountDue = 0;
  chargeForm.description = '';
  chargeModalOpen.value = true;
}

function openEditCharge(c: ChargeDto) {
  editingChargeId.value = c.id;
  chargeForm.leaseId = c.leaseId;
  chargeForm.chargeType = c.chargeType;
  chargeForm.periodStart = c.periodStart;
  chargeForm.periodEnd = c.periodEnd;
  chargeForm.dueDate = c.dueDate;
  chargeForm.amountDue = c.amountDue;
  chargeForm.description = c.description ?? '';
  chargeModalOpen.value = true;
}

async function submitCharge() {
  try {
    const payload = {
      leaseId: Number(chargeForm.leaseId),
      chargeType: chargeForm.chargeType,
      periodStart: chargeForm.periodStart,
      periodEnd: chargeForm.periodEnd,
      dueDate: chargeForm.dueDate,
      amountDue: Number(chargeForm.amountDue),
      description: chargeForm.description || null,
    };
    if (editingChargeId.value) {
      await api.updateCharge(editingChargeId.value, payload);
      notify('Начисление обновлено');
    } else {
      await api.createCharge(payload);
      notify('Начисление добавлено в график');
    }
    chargeModalOpen.value = false;
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function applyAdvance(leaseId: number) {
  try {
    const res = await api.applyLeaseAdvance(leaseId);
    if (res.appliedAmount > 0) {
      notify(`Аванс зачтён на сумму ${formatMoney(res.appliedAmount)}`);
    } else {
      notify('Нет открытых начислений для зачёта аванса');
    }
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function removeCharge(c: ChargeDto) {
  if (!confirm(`Удалить начисление «${c.description || chargeTypeLabel(c.chargeType)}» на сумму ${formatMoney(c.amountDue)}?`)) {
    return;
  }
  try {
    await api.deleteCharge(c.id);
    notify('Начисление удалено');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

onMounted(async () => {
  await loadAll();
  const queryLeaseId = Number(route.query.leaseId);
  if (queryLeaseId > 0) {
    filterLeaseId.value = queryLeaseId;
    openPaymentModal(queryLeaseId);
  }
});
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">График платежей и оплаты</h1>
        <p class="text-sm text-slate-500">Отслеживание долгов по аренде и счетчикам, прием и распределение оплат</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button class="btn-secondary" :disabled="leases.length === 0" @click="openCreateCharge">
          <Plus class="h-4 w-4" />
          Разовое начисление
        </button>
        <button class="btn-primary" :disabled="leases.length === 0" @click="openPaymentModal()">
          <Wallet class="h-4 w-4" />
          Принять платеж
        </button>
      </div>
    </div>

    <!-- Tabs & Filters -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
        <button
          class="rounded-lg px-3.5 py-1.5 text-xs font-medium transition"
          :class="activeTab === 'schedule' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'"
          @click="activeTab = 'schedule'"
        >
          График и долги ({{ filteredCharges.length }})
        </button>
        <button
          class="rounded-lg px-3.5 py-1.5 text-xs font-medium transition"
          :class="activeTab === 'payments' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'"
          @click="activeTab = 'payments'"
        >
          История платежей ({{ filteredPayments.length }})
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <select v-model="filterLeaseId" class="input-field !w-auto text-xs">
          <option value="">Все арендаторы</option>
          <option v-for="l in leases" :key="l.id" :value="l.id">
            {{ l.tenantName }} ({{ l.premiseName }})
          </option>
        </select>
        <select v-if="activeTab === 'schedule'" v-model="filterChargeType" class="input-field !w-auto text-xs">
          <option value="">Все типы</option>
          <option value="RENT">Аренда</option>
          <option value="UTILITY">Счетчики / ЖКХ</option>
          <option value="OTHER">Прочее</option>
        </select>
        <select v-if="activeTab === 'schedule'" v-model="filterChargeStatus" class="input-field !w-auto text-xs">
          <option value="">Все статусы</option>
          <option value="OVERDUE">Только долг (просрочено)</option>
          <option value="UPCOMING">Предстоящие / Запланировано</option>
          <option value="UNPAID">Все неоплаченные</option>
          <option value="PAID">Оплачено</option>
        </select>
      </div>
    </div>

    <div v-if="loading" class="card p-8 text-center text-sm text-slate-500">Загрузка...</div>

    <!-- Schedule Table -->
    <div v-else-if="activeTab === 'schedule'" class="card overflow-hidden">
      <div v-if="filteredCharges.length === 0" class="p-8 text-center text-sm text-slate-500">
        Начисления по выбранным фильтрам отсутствуют.
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full border-collapse text-left text-xs">
          <thead class="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th class="px-4 py-2.5 font-medium">Расчетная дата</th>
              <th class="px-4 py-2.5 font-medium">Арендатор / Помещение</th>
              <th class="px-4 py-2.5 font-medium">Статья</th>
              <th class="px-4 py-2.5 font-medium">Начислено</th>
              <th class="px-4 py-2.5 font-medium">Оплачено</th>
              <th class="px-4 py-2.5 font-medium">Остаток / Долг</th>
              <th class="px-4 py-2.5 font-medium">Статус</th>
              <th class="px-4 py-2.5 text-right font-medium">Действия</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="c in filteredCharges" :key="c.id" class="hover:bg-slate-50">
              <td class="whitespace-nowrap px-4 py-2.5 font-medium text-slate-900">{{ formatDate(c.dueDate) }}</td>
              <td class="px-4 py-2.5">
                <div class="font-medium text-slate-900">{{ c.tenantName }}</div>
                <div class="text-[11px] text-slate-500">{{ c.propertyName }} — {{ c.premiseName }}</div>
              </td>
              <td class="px-4 py-2.5">
                <span
                  class="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                  :class="c.chargeType === 'RENT' ? 'bg-indigo-50 text-indigo-700' : 'bg-amber-50 text-amber-800'"
                >
                  {{ chargeTypeLabel(c.chargeType) }}
                </span>
                <div class="mt-0.5 text-[11px] text-slate-600">{{ c.description }}</div>
              </td>
              <td class="whitespace-nowrap px-4 py-2.5 font-medium">{{ formatMoney(c.amountDue) }}</td>
              <td class="whitespace-nowrap px-4 py-2.5 text-emerald-700">{{ formatMoney(c.amountPaid) }}</td>
              <td class="whitespace-nowrap px-4 py-2.5">
                <span v-if="c.overdueDebt > 0" class="font-bold text-rose-600">
                  Долг {{ formatMoney(c.overdueDebt) }}
                </span>
                <span v-else-if="c.remainingAmount > 0" class="font-medium text-slate-700">
                  {{ formatMoney(c.remainingAmount) }}
                </span>
                <span v-else class="text-slate-400">—</span>
              </td>
              <td class="whitespace-nowrap px-4 py-2.5">
                <span
                  class="rounded-full px-2 py-0.5 text-[10px] font-medium"
                  :class="chargeStatusBadgeClass(c.status)"
                >
                  {{ chargeStatusLabel(c.status) }}
                </span>
              </td>
              <td class="whitespace-nowrap px-4 py-2.5 text-right">
                <div class="inline-flex items-center gap-1">
                  <button
                    v-if="c.remainingAmount > 0"
                    class="rounded-md bg-indigo-50 px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100"
                    @click="openPaymentModal(c.leaseId)"
                  >
                    Оплатить
                  </button>
                  <button
                    class="rounded p-1 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"
                    title="Редактировать начисление"
                    @click="openEditCharge(c)"
                  >
                    <Pencil class="h-3.5 w-3.5" />
                  </button>
                  <button
                    v-if="c.amountPaid === 0"
                    class="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Удалить начисление"
                    @click="removeCharge(c)"
                  >
                    <Trash2 class="h-3.5 w-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Payments History Table -->
    <div v-else class="card overflow-hidden">
      <div v-if="filteredPayments.length === 0" class="p-8 text-center text-sm text-slate-500">
        Платежи еще не поступали.
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full border-collapse text-left text-xs">
          <thead class="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th class="px-4 py-2.5 font-medium">Дата</th>
              <th class="px-4 py-2.5 font-medium">Арендатор / Помещение</th>
              <th class="px-4 py-2.5 font-medium">Сумма</th>
              <th class="px-4 py-2.5 font-medium">Способ</th>
              <th class="px-4 py-2.5 font-medium">Распределение по начислениям</th>
              <th class="px-4 py-2.5 text-right font-medium">Действия</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="p in filteredPayments" :key="p.id" class="hover:bg-slate-50">
              <td class="whitespace-nowrap px-4 py-2.5 font-medium text-slate-900">{{ formatDate(p.paymentDate) }}</td>
              <td class="px-4 py-2.5">
                <div class="font-medium text-slate-900">{{ p.tenantName }}</div>
                <div class="text-[11px] text-slate-500">{{ p.propertyName }} — {{ p.premiseName }}</div>
              </td>
              <td class="whitespace-nowrap px-4 py-2.5 font-bold text-emerald-700">{{ formatMoney(p.totalAmount) }}</td>
              <td class="whitespace-nowrap px-4 py-2.5 text-slate-600">{{ paymentMethodLabel(p.paymentMethod) }}</td>
              <td class="px-4 py-2.5">
                <div class="flex flex-wrap gap-1">
                  <span
                    v-for="a in p.allocations"
                    :key="a.id"
                    class="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px]"
                  >
                    {{ chargeTypeLabel(a.chargeType) }} ({{ formatDate(a.chargeDueDate) }}):
                    <strong>{{ formatMoney(a.allocatedAmount) }}</strong>
                  </span>
                  <span
                    v-if="p.unallocatedRemainder > 0"
                    class="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800"
                  >
                    Аванс: {{ formatMoney(p.unallocatedRemainder) }}
                  </span>
                </div>
                <div v-if="p.comment" class="mt-1 text-[11px] text-slate-500">{{ p.comment }}</div>
              </td>
              <td class="whitespace-nowrap px-4 py-2.5 text-right">
                <button class="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Удалить платеж" @click="removePayment(p)">
                  <Trash2 class="h-4 w-4" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Payment Entry Modal -->
    <ModalDialog :open="paymentModalOpen" title="Форма ввода платежа от арендатора" max-width-class="max-w-xl" @close="paymentModalOpen = false">
      <form class="space-y-4" @submit.prevent="submitPayment">
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700">Арендатор / Договор *</label>
          <select v-model.number="payForm.leaseId" required class="input-field">
            <option v-for="l in leases" :key="l.id" :value="l.id">
              {{ l.tenantName }} — {{ l.propertyName }} / {{ l.premiseName }}
              ({{ l.totalDebt > 0 ? `долг: ${formatMoney(l.totalDebt)}` : `предстоящие: ${formatMoney(l.upcomingAmount)}` }})
            </option>
          </select>
          <div v-if="selectedPayLease" class="mt-2 flex flex-wrap gap-1.5 text-[11px]">
            <button
              v-if="selectedPayLease.totalDebt > 0"
              type="button"
              class="rounded-md bg-rose-50 px-2 py-1 text-rose-700 hover:bg-rose-100"
              @click="fillQuickAmount(selectedPayLease.totalDebt)"
            >
              Просроченный долг: <strong>{{ formatMoney(selectedPayLease.totalDebt) }}</strong>
            </button>
            <button
              v-if="selectedPayLease.upcomingAmount > 0"
              type="button"
              class="rounded-md bg-indigo-50 px-2 py-1 text-indigo-700 hover:bg-indigo-100"
              @click="fillQuickAmount(selectedPayLease.upcomingAmount)"
            >
              Предстоящие платежи: <strong>{{ formatMoney(selectedPayLease.upcomingAmount) }}</strong>
            </button>
            <button
              v-if="selectedPayLease.totalDebt > 0 && selectedPayLease.upcomingAmount > 0"
              type="button"
              class="rounded-md bg-slate-100 px-2 py-1 hover:bg-slate-200"
              @click="fillQuickAmount(selectedPayLease.totalDebt + selectedPayLease.upcomingAmount)"
            >
              Всё к оплате: <strong>{{ formatMoney(selectedPayLease.totalDebt + selectedPayLease.upcomingAmount) }}</strong>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Дата оплаты *</label>
            <input v-model="payForm.paymentDate" type="date" required class="input-field" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Сумма платежа (₽) *</label>
            <input v-model.number="payForm.totalAmount" type="number" step="0.01" min="0.01" required class="input-field font-semibold" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Способ оплаты *</label>
            <select v-model="payForm.paymentMethod" required class="input-field">
              <option value="CARD_TRANSFER">Перевод на карту</option>
              <option value="CASH">Наличные</option>
              <option value="BANK_ACCOUNT">Расчетный счет</option>
            </select>
          </div>
        </div>

        <!-- Allocation Mode -->
        <div class="space-y-2">
          <label class="block text-xs font-medium text-slate-700">Распределение оплаты</label>
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              class="rounded-lg border px-3 py-2 text-xs font-medium"
              :class="payForm.mode === 'AUTO_FIFO' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-300 bg-white text-slate-600'"
              @click="payForm.mode = 'AUTO_FIFO'"
            >
              Автоматически (сначала старые долги)
            </button>
            <button
              type="button"
              class="rounded-lg border px-3 py-2 text-xs font-medium"
              :class="payForm.mode === 'MANUAL' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-300 bg-white text-slate-600'"
              @click="payForm.mode = 'MANUAL'"
            >
              Выбрать статьи вручную
            </button>
          </div>
        </div>

        <!-- Auto FIFO Overpayment Notice & Advance Info -->
        <div
          v-if="selectedPayLease && selectedPayLease.advanceBalance > 0"
          class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
        >
          <span>На балансе договора есть аванс: <strong>{{ formatMoney(selectedPayLease.advanceBalance) }}</strong></span>
          <button
            type="button"
            class="rounded bg-emerald-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-emerald-700"
            @click="applyAdvance(selectedPayLease.id)"
          >
            Зачесть аванс
          </button>
        </div>
        <div
          v-if="autoFifoOverpayment > 0"
          class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
        >
          Сумма превышает текущие открытые начисления на <strong>{{ formatMoney(autoFifoOverpayment) }}</strong> — остаток будет сохранён как аванс арендатора.
        </div>

        <!-- Manual Allocation Picker -->
        <div v-if="payForm.mode === 'MANUAL'" class="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div class="flex items-center justify-between text-xs">
            <span class="font-medium text-slate-700">Неоплаченные начисления арендатора</span>
            <span class="font-semibold text-indigo-700">Распределено: {{ formatMoney(manualAllocatedSum) }}</span>
          </div>
          <div v-if="unpaidChargesForPayLease.length === 0" class="text-xs text-slate-500">
            Нет открытых начислений для ручного распределения.
          </div>
          <div v-else class="max-h-52 space-y-1.5 overflow-y-auto pr-1">
            <div
              v-for="c in unpaidChargesForPayLease"
              :key="c.id"
              class="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2 text-xs"
            >
              <div class="min-w-0">
                <div class="font-medium text-slate-900">
                  {{ chargeTypeLabel(c.chargeType) }} · до {{ formatDate(c.dueDate) }}
                </div>
                <div class="truncate text-[11px] text-slate-500">
                  {{ c.description }} ({{ c.overdueDebt > 0 ? 'долг' : 'к оплате' }}: {{ formatMoney(c.remainingAmount) }})
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  class="rounded bg-slate-100 px-1.5 py-1 text-[10px] font-medium hover:bg-slate-200"
                  @click="fillManualCharge(c)"
                >
                  Всё
                </button>
                <input
                  v-model.number="manualAmounts[c.id]"
                  type="number"
                  step="0.01"
                  min="0"
                  :max="c.remainingAmount"
                  class="input-field !w-24 !py-1 text-right text-xs"
                  placeholder="0.00"
                />
              </div>
            </div>
          </div>
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700">Комментарий</label>
          <input v-model="payForm.comment" class="input-field" placeholder="Например: перевод Сбербанк, за декабрь + свет" />
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-secondary" @click="paymentModalOpen = false">Отмена</button>
          <button type="submit" class="btn-primary">Провести платеж</button>
        </div>
      </form>
    </ModalDialog>

    <!-- Extra / Edit Charge Modal -->
    <ModalDialog
      :open="chargeModalOpen"
      :title="editingChargeId ? 'Редактировать начисление' : 'Добавить разовое начисление'"
      max-width-class="max-w-lg"
      @close="chargeModalOpen = false"
    >
      <form class="space-y-4" @submit.prevent="submitCharge">
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700">Договор аренды *</label>
          <select v-model.number="chargeForm.leaseId" :disabled="Boolean(editingChargeId)" required class="input-field">
            <option v-for="l in leases" :key="l.id" :value="l.id">{{ l.tenantName }} — {{ l.premiseName }}</option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Тип *</label>
            <select v-model="chargeForm.chargeType" :disabled="Boolean(editingChargeId)" required class="input-field">
              <option value="RENT">Аренда</option>
              <option value="UTILITY">Счетчики / ЖКХ</option>
              <option value="OTHER">Прочее / пени</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Сумма (₽) *</label>
            <input v-model.number="chargeForm.amountDue" type="number" step="0.01" min="0" required class="input-field" />
          </div>
        </div>
        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Начало периода</label>
            <input v-model="chargeForm.periodStart" type="date" required class="input-field" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Конец периода</label>
            <input v-model="chargeForm.periodEnd" type="date" required class="input-field" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Срок оплаты *</label>
            <input v-model="chargeForm.dueDate" type="date" required class="input-field" />
          </div>
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700">Описание</label>
          <input v-model="chargeForm.description" class="input-field" placeholder="Например: уборка, интернет или доплата" />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-secondary" @click="chargeModalOpen = false">Отмена</button>
          <button type="submit" class="btn-primary">{{ editingChargeId ? 'Сохранить' : 'Добавить' }}</button>
        </div>
      </form>
    </ModalDialog>
  </div>
</template>
