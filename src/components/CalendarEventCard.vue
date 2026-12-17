<script setup lang="ts">
import { useRouter } from 'vue-router';
import { CalendarCheck, LogIn, LogOut } from 'lucide-vue-next';
import type { CalendarEvent } from '../utils/calendar';
import {
  chargeStatusBadgeClass,
  chargeStatusLabel,
  chargeTypeLabel,
  formatDate,
  formatMoney,
} from '../utils/format';

defineProps<{
  event: CalendarEvent;
  compact?: boolean;
}>();

const router = useRouter();
</script>

<template>
  <div class="flex flex-wrap items-start justify-between gap-2.5 px-4 py-3">
    <div class="min-w-0 flex-1">
      <div class="flex flex-wrap items-center gap-1.5">
        <template v-if="event.type === 'CHECK_IN'">
          <span class="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
            <LogIn class="h-3 w-3" />
            Заезд
          </span>
        </template>
        <template v-else-if="event.type === 'CHECK_OUT'">
          <span class="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
            <LogOut class="h-3 w-3" />
            Выезд
          </span>
        </template>
        <template v-else>
          <span
            class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
            :class="event.chargeStatus ? chargeStatusBadgeClass(event.chargeStatus) : 'bg-indigo-100 text-indigo-700'"
          >
            <CalendarCheck class="h-3 w-3" />
            {{ event.isProjected ? 'По договору (план)' : chargeStatusLabel(event.chargeStatus!) }}
          </span>
          <span v-if="event.chargeType" class="text-[11px] font-medium text-slate-500">
            {{ chargeTypeLabel(event.chargeType) }}
          </span>
        </template>
      </div>

      <div class="mt-1 truncate text-sm font-semibold text-slate-900">{{ event.tenantName }}</div>
      <div class="truncate text-xs text-slate-500">{{ event.propertyName }} — {{ event.premiseName }}</div>

      <div v-if="!compact && event.type === 'BILLING' && event.description" class="mt-0.5 text-xs text-slate-500">
        {{ event.description }}
      </div>
      <div v-if="!compact && (event.type === 'CHECK_IN' || event.type === 'CHECK_OUT')" class="mt-0.5 text-xs text-slate-500">
        Договор: с {{ formatDate(event.checkInDate) }}
        <template v-if="event.checkOutDate">по {{ formatDate(event.checkOutDate) }}</template>
        <template v-else>· бессрочный</template>
      </div>
    </div>

    <div class="shrink-0 text-right">
      <template v-if="event.type === 'BILLING'">
        <div
          class="text-sm font-semibold"
          :class="
            event.overdueDebt && event.overdueDebt > 0
              ? 'text-rose-600'
              : event.chargeStatus === 'PAID'
                ? 'text-emerald-600'
                : 'text-slate-900'
          "
        >
          {{
            formatMoney(
              event.chargeStatus === 'PAID'
                ? event.amountDue
                : (event.remainingAmount ?? event.amountDue),
            )
          }}
        </div>
        <div v-if="event.amountPaid && event.amountPaid > 0 && event.chargeStatus !== 'PAID'" class="text-[11px] text-slate-500">
          оплачено {{ formatMoney(event.amountPaid) }}
        </div>
        <button
          v-if="event.chargeStatus !== 'PAID'"
          type="button"
          class="mt-1 text-xs font-medium text-indigo-600 hover:underline"
          @click="router.push({ path: '/payments', query: { leaseId: String(event.leaseId) } })"
        >
          Внести оплату →
        </button>
      </template>
      <template v-else>
        <div class="text-xs font-medium text-slate-700">{{ formatMoney(event.monthlyRent) }} / мес.</div>
        <button
          type="button"
          class="mt-1 text-xs font-medium text-indigo-600 hover:underline"
          @click="router.push('/tenants')"
        >
          Договоры →
        </button>
      </template>
    </div>
  </div>
</template>
