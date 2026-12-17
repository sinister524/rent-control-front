<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-vue-next';
import type { ChargeDto, LeaseDto } from '../types/api';
import {
  WEEKDAY_LABELS_SHORT,
  buildCalendarEvents,
  buildMonthGrid,
  calendarEventDotClass,
  calendarEventTypeLabel,
  formatMonthYear,
  shiftMonth,
} from '../utils/calendar';
import { formatDate, todayIso } from '../utils/format';
import CalendarEventCard from './CalendarEventCard.vue';

const props = defineProps<{
  leases: LeaseDto[];
  charges: ChargeDto[];
}>();

const now = new Date();
const viewYear = ref(now.getFullYear());
const viewMonth = ref(now.getMonth());
const selectedDate = ref(todayIso());

const monthEvents = computed(() =>
  buildCalendarEvents(props.leases, props.charges, viewYear.value, viewMonth.value),
);

const gridCells = computed(() =>
  buildMonthGrid(viewYear.value, viewMonth.value, monthEvents.value),
);

const selectedDayEvents = computed(() =>
  monthEvents.value.filter((ev) => ev.date === selectedDate.value),
);

watch([viewYear, viewMonth], ([y, m]) => {
  const today = todayIso();
  const prefix = `${y}-${String(m + 1).padStart(2, '0')}`;
  if (today.startsWith(prefix)) {
    selectedDate.value = today;
  } else {
    const firstWithEvent = monthEvents.value[0]?.date;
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
</script>

<template>
  <div class="card overflow-hidden">
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
      <div class="flex items-center gap-2">
        <CalendarDays class="h-4 w-4 text-indigo-600" />
        <h2 class="text-sm font-semibold text-slate-900">Календарь событий</h2>
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <div class="hidden items-center gap-3 text-[11px] text-slate-500 sm:flex">
          <span class="inline-flex items-center gap-1">
            <span class="h-2 w-2 rounded-full bg-indigo-500" />
            Расчетная дата
          </span>
          <span class="inline-flex items-center gap-1">
            <span class="h-2 w-2 rounded-full bg-rose-500" />
            Просрочка
          </span>
          <span class="inline-flex items-center gap-1">
            <span class="h-2 w-2 rounded-full bg-emerald-500" />
            Заезд
          </span>
          <span class="inline-flex items-center gap-1">
            <span class="h-2 w-2 rounded-full bg-amber-500" />
            Выезд
          </span>
        </div>
        <RouterLink to="/calendar" class="text-xs font-medium text-indigo-600 hover:underline">
          Подробнее в календаре →
        </RouterLink>
      </div>
    </div>

    <div class="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
      <!-- Compact Month Grid -->
      <div class="p-4 lg:col-span-7">
        <div class="mb-3 flex items-center justify-between">
          <div class="text-sm font-semibold text-slate-900">
            {{ formatMonthYear(viewYear, viewMonth) }}
          </div>
          <div class="flex items-center gap-1">
            <button
              type="button"
              class="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
              @click="goToday"
            >
              Сегодня
            </button>
            <button
              type="button"
              class="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-slate-50"
              aria-label="Предыдущий месяц"
              @click="moveMonth(-1)"
            >
              <ChevronLeft class="h-4 w-4" />
            </button>
            <button
              type="button"
              class="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-slate-50"
              aria-label="Следующий месяц"
              @click="moveMonth(1)"
            >
              <ChevronRight class="h-4 w-4" />
            </button>
          </div>
        </div>

        <div class="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-400">
          <div v-for="day in WEEKDAY_LABELS_SHORT" :key="day" class="py-1">{{ day }}</div>
        </div>

        <div class="grid grid-cols-7 gap-1">
          <button
            v-for="cell in gridCells"
            :key="cell.date"
            type="button"
            class="flex h-12 flex-col items-center justify-between rounded-lg border p-1.5 text-xs transition"
            :class="[
              cell.date === selectedDate
                ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500'
                : cell.inCurrentMonth
                  ? 'border-slate-100 bg-white hover:border-slate-300 hover:bg-slate-50'
                  : 'border-transparent bg-slate-50/60 text-slate-400 hover:bg-slate-100/70',
            ]"
            @click="selectedDate = cell.date"
          >
            <span
              class="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-medium"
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
            <div v-if="cell.events.length > 0" class="flex max-w-full items-center gap-0.5">
              <span
                v-for="ev in cell.events.slice(0, 4)"
                :key="ev.id"
                class="h-1.5 w-1.5 rounded-full"
                :class="calendarEventDotClass(ev)"
                :title="`${calendarEventTypeLabel(ev)}: ${ev.tenantName}`"
              />
              <span v-if="cell.events.length > 4" class="text-[9px] font-semibold text-slate-400">+</span>
            </div>
            <div v-else class="h-1.5" />
          </button>
        </div>
      </div>

      <!-- Selected Day Events -->
      <div class="flex flex-col lg:col-span-5">
        <div class="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-4 py-2.5">
          <span class="text-xs font-semibold text-slate-700">
            События на {{ formatDate(selectedDate) }}
          </span>
          <span class="text-[11px] text-slate-500">
            {{ selectedDayEvents.length }}
          </span>
        </div>

        <div v-if="selectedDayEvents.length === 0" class="flex flex-1 items-center justify-center p-6 text-center text-sm text-slate-500">
          На выбранную дату событий нет
        </div>
        <div v-else class="max-h-72 divide-y divide-slate-100 overflow-y-auto">
          <CalendarEventCard v-for="ev in selectedDayEvents" :key="ev.id" :event="ev" compact />
        </div>
      </div>
    </div>
  </div>
</template>
