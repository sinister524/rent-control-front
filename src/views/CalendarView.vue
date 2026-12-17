<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { CalendarDays, ChevronLeft, ChevronRight, Filter } from 'lucide-vue-next';
import { api } from '../api/client';
import type { ChargeDto, LeaseDto, PropertyDto } from '../types/api';
import { useAppFeedback } from '../composables/useAppFeedback';
import {
  type CalendarEvent,
  type CalendarEventType,
  WEEKDAY_LABELS_SHORT,
  buildCalendarEvents,
  buildMonthGrid,
  calendarEventChipClass,
  calendarEventDotClass,
  calendarEventTypeLabel,
  formatMonthYear,
  shiftMonth,
} from '../utils/calendar';
import { formatDate, formatMoney, todayIso } from '../utils/format';
import CalendarEventCard from '../components/CalendarEventCard.vue';

const { notify } = useAppFeedback();

const loading = ref(true);
const properties = ref<PropertyDto[]>([]);
const leases = ref<LeaseDto[]>([]);
const charges = ref<ChargeDto[]>([]);

const selectedPropertyId = ref<number | ''>('');
const selectedEventType = ref<CalendarEventType | ''>('');
const showPaid = ref(true);

const now = new Date();
const viewYear = ref(now.getFullYear());
const viewMonth = ref(now.getMonth());
const selectedDate = ref(todayIso());

async function load() {
  loading.value = true;
  try {
    const [propsRes, leasesRes, chargesRes] = await Promise.all([
      api.getProperties(false),
      api.getLeases({ includeArchived: false }),
      api.getCharges(),
    ]);
    properties.value = propsRes;
    leases.value = leasesRes;
    charges.value = chargesRes;
  } catch (e) {
    notify((e as Error).message, 'error');
  } finally {
    loading.value = false;
  }
}

const rawMonthEvents = computed(() =>
  buildCalendarEvents(leases.value, charges.value, viewYear.value, viewMonth.value),
);

const filteredEvents = computed(() =>
  rawMonthEvents.value.filter((ev) => {
    if (selectedPropertyId.value !== '' && ev.propertyId !== selectedPropertyId.value) return false;
    if (selectedEventType.value !== '' && ev.type !== selectedEventType.value) return false;
    if (!showPaid.value && ev.type === 'BILLING' && ev.chargeStatus === 'PAID') return false;
    return true;
  }),
);

const gridCells = computed(() =>
  buildMonthGrid(viewYear.value, viewMonth.value, filteredEvents.value),
);

const selectedDayEvents = computed(() =>
  filteredEvents.value.filter((ev) => ev.date === selectedDate.value),
);

const monthStats = computed(() => {
  let billingCount = 0;
  let unpaidTotal = 0;
  let checkIns = 0;
  let checkOuts = 0;

  for (const ev of filteredEvents.value) {
    if (ev.type === 'BILLING') {
      billingCount += 1;
      if (ev.chargeStatus !== 'PAID') {
        unpaidTotal += ev.remainingAmount ?? ev.amountDue ?? 0;
      }
    } else if (ev.type === 'CHECK_IN') {
      checkIns += 1;
    } else if (ev.type === 'CHECK_OUT') {
      checkOuts += 1;
    }
  }

  return { billingCount, unpaidTotal, checkIns, checkOuts };
});

watch([viewYear, viewMonth], ([y, m]) => {
  const today = todayIso();
  const prefix = `${y}-${String(m + 1).padStart(2, '0')}`;
  if (today.startsWith(prefix)) {
    selectedDate.value = today;
  } else {
    const firstWithEvent = filteredEvents.value[0]?.date;
    selectedDate.value = firstWithEvent ?? `${prefix}-01`;
  }
});

function moveMonth(delta: number) {
  const next = shiftMonth(viewYear.value, viewMonth.value, delta);
  viewYear.value = next.year;
  viewMonth.value = next.monthIndex0;
}

function goToday() {
  const t = new Date();
  viewYear.value = t.getFullYear();
  viewMonth.value = t.getMonth();
  selectedDate.value = todayIso();
}

function chipLabel(ev: CalendarEvent): string {
  if (ev.type === 'CHECK_IN') return `Заезд: ${ev.tenantName}`;
  if (ev.type === 'CHECK_OUT') return `Выезд: ${ev.tenantName}`;
  const amt = ev.chargeStatus === 'PAID' ? ev.amountDue : (ev.remainingAmount ?? ev.amountDue);
  return `${ev.tenantName} · ${formatMoney(amt)}`;
}

onMounted(load);
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Календарь</h1>
        <p class="text-sm text-slate-500">
          Подробный график расчетных дат, начислений, заездов и выездов арендаторов
        </p>
      </div>
    </div>

    <!-- Filters & Month Summary -->
    <div class="card p-4">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="flex flex-wrap items-center gap-3">
          <div class="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Filter class="h-3.5 w-3.5" />
            Фильтры:
          </div>
          <select v-model="selectedPropertyId" class="input-field !w-auto !py-1.5 text-xs">
            <option value="">Все объекты</option>
            <option v-for="prop in properties" :key="prop.id" :value="prop.id">{{ prop.name }}</option>
          </select>
          <select v-model="selectedEventType" class="input-field !w-auto !py-1.5 text-xs">
            <option value="">Все типы событий</option>
            <option value="BILLING">Расчетные даты</option>
            <option value="CHECK_IN">Заезд</option>
            <option value="CHECK_OUT">Выезд</option>
          </select>
          <label class="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
            <input
              v-model="showPaid"
              type="checkbox"
              class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Показывать оплаченные
          </label>
        </div>

        <div class="flex flex-wrap items-center gap-2 text-xs">
          <span class="rounded-full bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700">
            Расчетных дат: {{ monthStats.billingCount }}
            <template v-if="monthStats.unpaidTotal > 0">
              (к оплате {{ formatMoney(monthStats.unpaidTotal) }})
            </template>
          </span>
          <span class="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
            Заездов: {{ monthStats.checkIns }}
          </span>
          <span class="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
            Выездов: {{ monthStats.checkOuts }}
          </span>
        </div>
      </div>
    </div>

    <div v-if="loading" class="card p-8 text-center text-sm text-slate-500">Загрузка календаря...</div>

    <div v-else class="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <!-- Detailed Month Grid -->
      <div class="card overflow-hidden xl:col-span-8">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div class="flex items-center gap-2">
            <CalendarDays class="h-4 w-4 text-indigo-600" />
            <h2 class="text-base font-semibold text-slate-900">
              {{ formatMonthYear(viewYear, viewMonth) }}
            </h2>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              type="button"
              class="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              @click="goToday"
            >
              Сегодня
            </button>
            <button
              type="button"
              class="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
              aria-label="Предыдущий месяц"
              @click="moveMonth(-1)"
            >
              <ChevronLeft class="h-4 w-4" />
            </button>
            <button
              type="button"
              class="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
              aria-label="Следующий месяц"
              @click="moveMonth(1)"
            >
              <ChevronRight class="h-4 w-4" />
            </button>
          </div>
        </div>

        <div class="p-3 sm:p-4">
          <div class="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-slate-400">
            <div v-for="day in WEEKDAY_LABELS_SHORT" :key="day" class="py-1">{{ day }}</div>
          </div>

          <div class="grid grid-cols-7 gap-1.5">
            <button
              v-for="cell in gridCells"
              :key="cell.date"
              type="button"
              class="flex min-h-[58px] flex-col items-stretch justify-between rounded-lg border p-1.5 text-left transition sm:min-h-[104px]"
              :class="[
                cell.date === selectedDate
                  ? 'border-indigo-500 bg-indigo-50/60 ring-1 ring-indigo-500'
                  : cell.inCurrentMonth
                    ? 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                    : 'border-slate-100 bg-slate-50/60 text-slate-400 hover:bg-slate-100/70',
              ]"
              @click="selectedDate = cell.date"
            >
              <div class="flex items-center justify-between">
                <span
                  class="flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium"
                  :class="
                    cell.isToday
                      ? 'bg-indigo-600 font-bold text-white'
                      : cell.inCurrentMonth
                        ? 'text-slate-700'
                        : 'text-slate-400'
                  "
                >
                  {{ cell.dayNumber }}
                </span>
                <span v-if="cell.events.length > 0" class="hidden text-[10px] font-medium text-slate-400 sm:inline">
                  {{ cell.events.length }}
                </span>
              </div>

              <!-- Mobile dots -->
              <div v-if="cell.events.length > 0" class="mt-1 flex flex-wrap gap-1 sm:hidden">
                <span
                  v-for="ev in cell.events.slice(0, 4)"
                  :key="ev.id"
                  class="h-1.5 w-1.5 rounded-full"
                  :class="calendarEventDotClass(ev)"
                />
              </div>

              <!-- Desktop event chips -->
              <div v-if="cell.events.length > 0" class="mt-1 hidden space-y-1 sm:block">
                <div
                  v-for="ev in cell.events.slice(0, 3)"
                  :key="ev.id"
                  class="truncate rounded border px-1.5 py-0.5 text-[10px] font-medium leading-tight"
                  :class="calendarEventChipClass(ev)"
                  :title="`${calendarEventTypeLabel(ev)} — ${ev.tenantName} (${ev.propertyName} — ${ev.premiseName})`"
                >
                  {{ chipLabel(ev) }}
                </div>
                <div v-if="cell.events.length > 3" class="px-1 text-[10px] font-medium text-slate-500">
                  + ещё {{ cell.events.length - 3 }}
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>

      <!-- Detailed Day Inspector -->
      <div class="card flex flex-col overflow-hidden xl:col-span-4">
        <div class="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 class="text-sm font-semibold text-slate-900">События на {{ formatDate(selectedDate) }}</h2>
          <span class="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
            {{ selectedDayEvents.length }}
          </span>
        </div>

        <div v-if="selectedDayEvents.length === 0" class="flex flex-1 items-center justify-center p-8 text-center text-sm text-slate-500">
          На выбранную дату событий нет. Выберите другую дату в календаре.
        </div>
        <div v-else class="divide-y divide-slate-100">
          <CalendarEventCard v-for="ev in selectedDayEvents" :key="ev.id" :event="ev" />
        </div>
      </div>
    </div>
  </div>
</template>
