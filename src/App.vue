<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  AlertTriangle,
  Bell,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  Gauge,
  LayoutDashboard,
  Menu,
  QrCode,
  Users,
  Wallet,
  Wifi,
  X,
} from 'lucide-vue-next';
import { api } from './api/client';
import type { SystemInfoDto } from './types/api';
import { useAppFeedback } from './composables/useAppFeedback';
import { adaptUrlForCurrentPort } from './utils/qrcode';
import ModalDialog from './components/ModalDialog.vue';
import QrCodeBox from './components/QrCodeBox.vue';

const route = useRoute();
const { unreadCount, currentFeedback, refreshUnreadCount, notify, dismissFeedback } = useAppFeedback();
const mobileMenuOpen = ref(false);
const lanModalOpen = ref(false);
const systemInfo = ref<SystemInfoDto | null>(null);
const selectedQrUrl = ref('');
const copied = ref(false);

const currentPort = typeof window !== 'undefined' ? window.location.port : '';

const availableLanUrls = computed(() => {
  if (!systemInfo.value) return [];
  return systemInfo.value.lanUrls.map((u) => adaptUrlForCurrentPort(u, currentPort));
});

const localDisplayUrl = computed(() => {
  if (!systemInfo.value) return '';
  return adaptUrlForCurrentPort(systemInfo.value.localUrl, currentPort);
});

const activeQrUrl = computed(() => {
  if (selectedQrUrl.value) return selectedQrUrl.value;
  return availableLanUrls.value[0] || localDisplayUrl.value;
});

const navItems = [
  { to: '/', label: 'Сводка', icon: LayoutDashboard },
  { to: '/calendar', label: 'Календарь', icon: CalendarDays },
  { to: '/properties', label: 'Объекты и помещения', icon: Building2 },
  { to: '/meters', label: 'Счетчики и показания', icon: Gauge },
  { to: '/tenants', label: 'Арендаторы и договоры', icon: Users },
  { to: '/payments', label: 'График и оплаты', icon: Wallet },
  { to: '/notifications', label: 'Уведомления', icon: Bell },
];

async function openLanInfo() {
  lanModalOpen.value = true;
  copied.value = false;
  if (!systemInfo.value) {
    try {
      systemInfo.value = await api.getSystemInfo();
      selectedQrUrl.value = availableLanUrls.value[0] || localDisplayUrl.value;
    } catch {
      // ignore
    }
  } else if (!selectedQrUrl.value) {
    selectedQrUrl.value = availableLanUrls.value[0] || localDisplayUrl.value;
  }
}

async function copyActiveUrl() {
  if (!activeQrUrl.value) return;
  try {
    await navigator.clipboard.writeText(activeQrUrl.value);
    copied.value = true;
    notify('Ссылка скопирована');
    setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch {
    notify('Не удалось скопировать ссылку', 'error');
  }
}

onMounted(() => {
  refreshUnreadCount();
});
</script>

<template>
  <div class="min-h-screen bg-slate-50 lg:flex">
    <!-- Desktop Sidebar -->
    <aside class="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:flex lg:flex-col">
      <div class="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
        <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
          <Building2 class="h-5 w-5" />
        </div>
        <div>
          <div class="text-sm font-bold text-slate-900">Rent Control</div>
          <div class="text-[11px] text-slate-500">Локальный учет аренды</div>
        </div>
      </div>

      <nav class="flex-1 space-y-1 p-3">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition"
          :class="
            route.path === item.to
              ? 'bg-indigo-50 text-indigo-700'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          "
        >
          <span class="flex items-center gap-2.5">
            <component :is="item.icon" class="h-4 w-4" />
            {{ item.label }}
          </span>
          <span
            v-if="item.to === '/notifications' && unreadCount > 0"
            class="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white"
          >
            {{ unreadCount }}
          </span>
        </RouterLink>
      </nav>

      <div class="border-t border-slate-200 p-3">
        <button
          type="button"
          class="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          @click="openLanInfo"
        >
          <Wifi class="h-4 w-4 text-emerald-600" />
          Доступ по локальной сети
        </button>
      </div>
    </aside>

    <!-- Main Column -->
    <div class="flex min-w-0 flex-1 flex-col">
      <!-- Top Bar -->
      <header class="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs lg:px-8">
        <div class="flex items-center gap-3 lg:hidden">
          <button
            type="button"
            class="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            @click="mobileMenuOpen = !mobileMenuOpen"
          >
            <Menu v-if="!mobileMenuOpen" class="h-5 w-5" />
            <X v-else class="h-5 w-5" />
          </button>
          <span class="text-sm font-bold text-slate-900">Rent Control</span>
        </div>

        <div class="hidden text-xs text-slate-500 lg:block">
          Данные хранятся локально в SQLite на этом устройстве
        </div>

        <div class="flex items-center gap-2">
          <button type="button" class="btn-secondary !px-2.5 !py-1.5 text-xs lg:hidden" @click="openLanInfo">
            <Wifi class="h-4 w-4 text-emerald-600" />
            Сеть
          </button>
          <RouterLink
            to="/notifications"
            class="relative inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Bell class="h-4 w-4" :class="unreadCount > 0 ? 'text-rose-600' : 'text-slate-500'" />
            <span class="hidden sm:inline">Уведомления</span>
            <span
              v-if="unreadCount > 0"
              class="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white"
            >
              {{ unreadCount }}
            </span>
          </RouterLink>
        </div>
      </header>

      <!-- Mobile Navigation Drawer -->
      <div v-if="mobileMenuOpen" class="border-b border-slate-200 bg-white p-3 lg:hidden">
        <nav class="space-y-1">
          <RouterLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium"
            :class="route.path === item.to ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600'"
            @click="mobileMenuOpen = false"
          >
            <span class="flex items-center gap-2.5">
              <component :is="item.icon" class="h-4 w-4" />
              {{ item.label }}
            </span>
            <span
              v-if="item.to === '/notifications' && unreadCount > 0"
              class="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] text-white"
            >
              {{ unreadCount }}
            </span>
          </RouterLink>
        </nav>
      </div>

      <!-- Page Content -->
      <main class="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
        <RouterView />
      </main>
    </div>

    <!-- Global Feedback Modal (with OK button) -->
    <Teleport to="body">
      <div
        v-if="currentFeedback"
        class="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        @click.self="dismissFeedback"
      >
        <div class="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div class="p-5">
            <div class="flex items-start gap-3">
              <div
                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                :class="currentFeedback.kind === 'error' ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-600'"
              >
                <AlertTriangle v-if="currentFeedback.kind === 'error'" class="h-5 w-5" />
                <CheckCircle2 v-else class="h-5 w-5" />
              </div>
              <div class="min-w-0 flex-1">
                <h3 class="text-sm font-semibold text-slate-900">
                  {{ currentFeedback.kind === 'error' ? 'Внимание' : 'Готово' }}
                </h3>
                <p class="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                  {{ currentFeedback.message }}
                </p>
              </div>
            </div>
            <div class="mt-5 flex justify-end">
              <button
                type="button"
                class="btn-primary min-w-[88px]"
                autofocus
                @click="dismissFeedback"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- LAN Info + QR Modal -->
    <ModalDialog :open="lanModalOpen" title="Доступ с телефона по локальной сети" max-width-class="max-w-lg" @close="lanModalOpen = false">
      <div v-if="systemInfo" class="space-y-4 text-sm">
        <div class="flex flex-col items-center gap-3">
          <QrCodeBox :value="activeQrUrl" />
          <p class="text-center text-xs text-slate-500">
            Наведите камеру телефона, подключенного к той же Wi-Fi сети, чтобы открыть приложение
          </p>
          <div class="flex w-full items-center gap-2">
            <code class="flex-1 truncate rounded-lg bg-emerald-50 px-3 py-2 font-mono text-xs font-semibold text-emerald-800">
              {{ activeQrUrl }}
            </code>
            <button type="button" class="btn-secondary shrink-0 !px-3 !py-2 text-xs" @click="copyActiveUrl">
              <Check v-if="copied" class="h-4 w-4 text-emerald-600" />
              <Copy v-else class="h-4 w-4" />
              {{ copied ? 'Скопировано' : 'Копировать' }}
            </button>
          </div>
        </div>

        <div v-if="availableLanUrls.length > 1" class="space-y-1.5">
          <div class="text-xs font-medium text-slate-500">Выберите сетевой интерфейс (IP):</div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="url in availableLanUrls"
              :key="url"
              type="button"
              class="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-xs transition"
              :class="
                activeQrUrl === url
                  ? 'border-indigo-600 bg-indigo-50 font-semibold text-indigo-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              "
              @click="selectedQrUrl = url"
            >
              <QrCode class="h-3.5 w-3.5" />
              {{ url }}
            </button>
          </div>
        </div>

        <div v-if="availableLanUrls.length === 0" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          Сетевые IP-адреса Wi-Fi/LAN не обнаружены — показан локальный адрес этого компьютера ({{ localDisplayUrl }}).
        </div>

        <div class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          <div class="font-semibold text-slate-800">Локальное хранилище данных</div>
          <div class="mt-1 break-all font-mono">БД: {{ systemInfo.databaseFile }}</div>
          <div class="mt-0.5 break-all font-mono">Папка: {{ systemInfo.dataDir }}</div>
        </div>
      </div>
      <div v-else class="text-sm text-slate-500">Загрузка сетевой информации...</div>
    </ModalDialog>
  </div>
</template>
