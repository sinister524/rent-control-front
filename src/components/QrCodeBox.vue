<script setup lang="ts">
import { ref, watch } from 'vue';
import { generateQrSvg } from '../utils/qrcode';

const props = defineProps<{
  value: string;
}>();

const svgMarkup = ref('');
const error = ref<string | null>(null);

watch(
  () => props.value,
  async (val) => {
    if (!val) {
      svgMarkup.value = '';
      return;
    }
    try {
      error.value = null;
      svgMarkup.value = await generateQrSvg(val);
    } catch {
      error.value = 'Не удалось сформировать QR-код';
    }
  },
  { immediate: true }
);
</script>

<template>
  <div class="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
    <div v-if="error" class="py-8 text-xs text-rose-600">{{ error }}</div>
    <div v-else-if="svgMarkup" class="h-[220px] w-[220px]" v-html="svgMarkup" />
    <div v-else class="flex h-[220px] w-[220px] items-center justify-center text-xs text-slate-400">
      Генерация QR-кода...
    </div>
  </div>
</template>
