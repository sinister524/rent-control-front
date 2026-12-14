import { computed, ref } from 'vue';
import { api } from '../api/client';

export interface FeedbackItem {
  id: number;
  message: string;
  kind: 'success' | 'error';
}

const unreadCount = ref(0);
const feedbackQueue = ref<FeedbackItem[]>([]);
let nextFeedbackId = 1;

export function useAppFeedback() {
  const currentFeedback = computed(() => feedbackQueue.value[0] ?? null);

  async function refreshUnreadCount() {
    try {
      const res = await api.getUnreadNotificationsCount();
      unreadCount.value = res.unreadCount;
    } catch {
      // ignore transient network errors
    }
  }

  function notify(message: string, kind: 'success' | 'error' = 'success') {
    feedbackQueue.value.push({
      id: nextFeedbackId++,
      message,
      kind,
    });
  }

  function dismissFeedback() {
    if (feedbackQueue.value.length > 0) {
      feedbackQueue.value.shift();
    }
  }

  return {
    unreadCount,
    currentFeedback,
    refreshUnreadCount,
    notify,
    dismissFeedback,
  };
}
