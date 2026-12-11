import { ref } from 'vue';
import { api } from '../api/client';

const unreadCount = ref(0);
const toastMessage = ref<string | null>(null);
const toastKind = ref<'success' | 'error'>('success');
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export function useAppFeedback() {
  async function refreshUnreadCount() {
    try {
      const res = await api.getUnreadNotificationsCount();
      unreadCount.value = res.unreadCount;
    } catch {
      // ignore transient network errors
    }
  }

  function notify(message: string, kind: 'success' | 'error' = 'success') {
    toastMessage.value = message;
    toastKind.value = kind;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastMessage.value = null;
    }, 4000);
  }

  return {
    unreadCount,
    toastMessage,
    toastKind,
    refreshUnreadCount,
    notify,
  };
}
