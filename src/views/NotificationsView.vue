<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { AlertCircle, Bell, CalendarClock, Check, CheckCheck, RefreshCw } from 'lucide-vue-next';
import { api } from '../api/client';
import type { NotificationDto, NotificationType } from '../types/api';
import { formatDate, notificationTypeLabel } from '../utils/format';
import { useAppFeedback } from '../composables/useAppFeedback';

const router = useRouter();
const { notify, refreshUnreadCount } = useAppFeedback();

const notifications = ref<NotificationDto[]>([]);
const showUnreadOnly = ref(false);
const loading = ref(true);

const visibleNotifications = computed(() =>
  showUnreadOnly.value ? notifications.value.filter((n) => !n.read) : notifications.value
);

async function load() {
  loading.value = true;
  try {
    notifications.value = await api.getNotifications();
    await refreshUnreadCount();
  } catch (e) {
    notify((e as Error).message, 'error');
  } finally {
    loading.value = false;
  }
}

async function checkNow() {
  try {
    const res = await api.checkNotificationsNow();
    notify(`Проверка выполнена. Новых уведомлений: ${res.createdNotifications}`);
    await load();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function markRead(n: NotificationDto) {
  try {
    await api.markNotificationRead(n.id);
    n.read = true;
    await refreshUnreadCount();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function markAllRead() {
  try {
    await api.markAllNotificationsRead();
    notifications.value.forEach((n) => {
      n.read = true;
    });
    await refreshUnreadCount();
    notify('Все уведомления отмечены как прочитанные');
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

function badgeClass(type: NotificationType): string {
  if (type === 'DEBT_OVERDUE') return 'bg-rose-100 text-rose-700';
  if (type === 'BILLING_TODAY') return 'bg-amber-100 text-amber-800';
  return 'bg-indigo-100 text-indigo-700';
}

function borderAccentClass(type: NotificationType): string {
  if (type === 'DEBT_OVERDUE') return 'border-l-rose-500';
  if (type === 'BILLING_TODAY') return 'border-l-amber-500';
  return 'border-l-indigo-500';
}

onMounted(load);
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Уведомления</h1>
        <p class="text-sm text-slate-500">
          Автоматические напоминания за 3 дня до расчетной даты, в день оплаты и о просроченной задолженности
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button class="btn-secondary" @click="checkNow">
          <RefreshCw class="h-4 w-4" />
          Проверить сейчас
        </button>
        <button class="btn-primary" @click="markAllRead">
          <CheckCheck class="h-4 w-4" />
          Прочитать все
        </button>
      </div>
    </div>

    <div class="flex items-center gap-2">
      <button
        class="rounded-lg px-3 py-1.5 text-xs font-medium"
        :class="!showUnreadOnly ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-600'"
        @click="showUnreadOnly = false"
      >
        Все ({{ notifications.length }})
      </button>
      <button
        class="rounded-lg px-3 py-1.5 text-xs font-medium"
        :class="showUnreadOnly ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-600'"
        @click="showUnreadOnly = true"
      >
        Непрочитанные ({{ notifications.filter((n) => !n.read).length }})
      </button>
    </div>

    <div v-if="loading" class="card p-8 text-center text-sm text-slate-500">Загрузка уведомлений...</div>

    <div v-else-if="visibleNotifications.length === 0" class="card p-10 text-center text-sm text-slate-500">
      <Bell class="mx-auto mb-2 h-8 w-8 text-slate-300" />
      Нет уведомлений для отображения.
    </div>

    <div v-else class="space-y-3">
      <div
        v-for="n in visibleNotifications"
        :key="n.id"
        class="card border-l-4 p-4 transition"
        :class="[borderAccentClass(n.notificationType), n.read ? 'opacity-65' : '']"
      >
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium" :class="badgeClass(n.notificationType)">
                <AlertCircle v-if="n.notificationType === 'DEBT_OVERDUE'" class="h-3 w-3" />
                <CalendarClock v-else class="h-3 w-3" />
                {{ notificationTypeLabel(n.notificationType) }}
              </span>
              <span class="text-xs text-slate-400">{{ formatDate(n.triggerDate) }}</span>
              <span v-if="!n.read" class="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">Новое</span>
            </div>
            <h3 class="text-sm font-semibold text-slate-900">{{ n.title }}</h3>
            <p class="text-xs text-slate-600">{{ n.message }}</p>
          </div>

          <div class="flex shrink-0 items-center gap-2">
            <button
              class="btn-secondary !px-2.5 !py-1.5 text-xs"
              @click="router.push({ path: '/payments', query: { leaseId: String(n.leaseId) } })"
            >
              Перейти к оплате
            </button>
            <button
              v-if="!n.read"
              class="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
              title="Отметить прочитанным"
              @click="markRead(n)"
            >
              <Check class="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
