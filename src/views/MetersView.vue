<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { Archive, ArchiveRestore, Calculator, Gauge, Pencil, Plus, Trash2 } from 'lucide-vue-next';
import { api } from '../api/client';
import type {
  AllocationRule,
  MeterDto,
  MeterReadingDto,
  MeterReadingPreviewDto,
  PremiseDto,
  PropertyDto,
} from '../types/api';
import { allocationRuleLabel, formatDate, formatMoney, todayIso } from '../utils/format';
import { useAppFeedback } from '../composables/useAppFeedback';
import ModalDialog from '../components/ModalDialog.vue';

const { notify } = useAppFeedback();

const properties = ref<PropertyDto[]>([]);
const premises = ref<PremiseDto[]>([]);
const meters = ref<MeterDto[]>([]);
const readings = ref<MeterReadingDto[]>([]);
const filterPropertyId = ref<number | ''>('');
const viewMode = ref<'active' | 'archived'>('active');
const loading = ref(true);

// Meter Modal
const meterModalOpen = ref(false);
const editingMeterId = ref<number | null>(null);
const meterForm = reactive({
  propertyId: 0,
  premiseId: '' as number | '',
  meterType: 'Электроэнергия',
  name: '',
  serialNumber: '',
  unit: 'кВт·ч',
  tariffRate: 6.5,
  initialValue: 0,
  allocationRule: 'BY_AREA' as AllocationRule,
  active: true,
});

// Reading & Billing Modal
const readingModalOpen = ref(false);
const readingForm = reactive({
  meterId: 0,
  readingDate: todayIso(),
  previousValue: 0,
  currentValue: 0,
  tariffRate: 0,
  dueDate: '',
  createCharges: true,
  comment: '',
});
const preview = ref<MeterReadingPreviewDto | null>(null);
const previewError = ref<string | null>(null);

const meterTypeUnits: Record<string, string> = {
  Электроэнергия: 'кВт·ч',
  'Холодная вода': 'м³',
  'Горячая вода': 'м³',
  Газ: 'м³',
  Отопление: 'Гкал',
  Водоотведение: 'м³',
};

const premisesForMeterForm = computed(() =>
  premises.value.filter((pr) => pr.propertyId === Number(meterForm.propertyId))
);

const activeMeters = computed(() => meters.value.filter((m) => !m.archived && m.active));

const filteredMeters = computed(() => {
  const byArchive = meters.value.filter((m) => (viewMode.value === 'archived' ? m.archived : !m.archived));
  if (filterPropertyId.value === '') return byArchive;
  return byArchive.filter((m) => m.propertyId === Number(filterPropertyId.value));
});

const selectedReadingMeter = computed(() =>
  meters.value.find((m) => m.id === Number(readingForm.meterId)) ?? null
);

watch(
  () => meterForm.meterType,
  (type) => {
    if (meterTypeUnits[type] && !editingMeterId.value) {
      meterForm.unit = meterTypeUnits[type];
    }
  }
);

watch(
  () => meterForm.propertyId,
  () => {
    if (
      meterForm.premiseId !== '' &&
      !premisesForMeterForm.value.some((pr) => pr.id === Number(meterForm.premiseId))
    ) {
      meterForm.premiseId = '';
    }
  }
);

async function loadAll() {
  loading.value = true;
  try {
    const [propsData, premData, metersData, readingsData] = await Promise.all([
      api.getProperties(),
      api.getPremises(),
      api.getMeters(undefined, undefined, true),
      api.getMeterReadings(),
    ]);
    properties.value = propsData;
    premises.value = premData;
    meters.value = metersData;
    readings.value = readingsData;
  } catch (e) {
    notify((e as Error).message, 'error');
  } finally {
    loading.value = false;
  }
}

function openCreateMeter() {
  editingMeterId.value = null;
  meterForm.propertyId = properties.value[0]?.id ?? 0;
  meterForm.premiseId = '';
  meterForm.meterType = 'Электроэнергия';
  meterForm.name = '';
  meterForm.serialNumber = '';
  meterForm.unit = 'кВт·ч';
  meterForm.tariffRate = 6.5;
  meterForm.initialValue = 0;
  meterForm.allocationRule = 'BY_AREA';
  meterForm.active = true;
  meterModalOpen.value = true;
}

function openEditMeter(m: MeterDto) {
  editingMeterId.value = m.id;
  meterForm.propertyId = m.propertyId;
  meterForm.premiseId = m.premiseId ?? '';
  meterForm.meterType = m.meterType;
  meterForm.name = m.name;
  meterForm.serialNumber = m.serialNumber ?? '';
  meterForm.unit = m.unit;
  meterForm.tariffRate = m.tariffRate;
  meterForm.initialValue = m.initialValue;
  meterForm.allocationRule = m.allocationRule;
  meterForm.active = m.active;
  meterModalOpen.value = true;
}

async function submitMeter() {
  try {
    const payload = {
      propertyId: Number(meterForm.propertyId),
      premiseId: meterForm.premiseId === '' ? null : Number(meterForm.premiseId),
      meterType: meterForm.meterType,
      name: meterForm.name,
      serialNumber: meterForm.serialNumber || null,
      unit: meterForm.unit,
      tariffRate: Number(meterForm.tariffRate),
      initialValue: Number(meterForm.initialValue),
      allocationRule: meterForm.premiseId === '' ? meterForm.allocationRule : ('NONE' as AllocationRule),
      active: meterForm.active,
    };
    if (editingMeterId.value) {
      await api.updateMeter(editingMeterId.value, payload);
      notify('Счетчик обновлен');
    } else {
      await api.createMeter(payload);
      notify('Счетчик добавлен');
    }
    meterModalOpen.value = false;
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function archiveMeter(m: MeterDto) {
  if (!confirm(`Отправить счетчик «${m.name}» в архив?\n\nИстория показаний и уже выставленные начисления сохранятся.`)) return;
  try {
    await api.archiveMeter(m.id);
    notify('Счетчик отправлен в архив');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function unarchiveMeter(m: MeterDto) {
  try {
    await api.unarchiveMeter(m.id);
    notify('Счетчик восстановлен из архива');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function removeMeter(m: MeterDto) {
  if (!confirm(`Удалить счетчик «${m.name}»?`)) return;
  try {
    await api.deleteMeter(m.id);
    notify('Счетчик удален');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

function openReadingForm(meter?: MeterDto) {
  const target = meter ?? activeMeters.value[0];
  if (!target) {
    notify('Сначала добавьте хотя бы один счетчик', 'error');
    return;
  }
  readingForm.meterId = target.id;
  readingForm.readingDate = todayIso();
  readingForm.previousValue = target.latestValue;
  readingForm.currentValue = target.latestValue;
  readingForm.tariffRate = target.tariffRate;
  readingForm.dueDate = '';
  readingForm.createCharges = true;
  readingForm.comment = '';
  preview.value = null;
  previewError.value = null;
  readingModalOpen.value = true;
}

function onReadingMeterChanged() {
  const m = selectedReadingMeter.value;
  if (m) {
    readingForm.previousValue = m.latestValue;
    readingForm.currentValue = m.latestValue;
    readingForm.tariffRate = m.tariffRate;
    preview.value = null;
    previewError.value = null;
  }
}

async function calculatePreview() {
  previewError.value = null;
  try {
    preview.value = await api.previewMeterReading({
      meterId: Number(readingForm.meterId),
      readingDate: readingForm.readingDate,
      previousValue: Number(readingForm.previousValue),
      currentValue: Number(readingForm.currentValue),
      tariffRate: Number(readingForm.tariffRate),
      dueDate: readingForm.dueDate || null,
      createCharges: readingForm.createCharges,
      comment: readingForm.comment || null,
    });
  } catch (e) {
    preview.value = null;
    previewError.value = (e as Error).message;
  }
}

async function submitReading() {
  try {
    const saved = await api.createMeterReading({
      meterId: Number(readingForm.meterId),
      readingDate: readingForm.readingDate,
      previousValue: Number(readingForm.previousValue),
      currentValue: Number(readingForm.currentValue),
      tariffRate: Number(readingForm.tariffRate),
      dueDate: readingForm.dueDate || null,
      createCharges: readingForm.createCharges,
      comment: readingForm.comment || null,
    });
    notify(`Показания сохранены. Создано начислений арендаторам: ${saved.generatedChargesCount}`);
    readingModalOpen.value = false;
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function removeReading(r: MeterReadingDto) {
  if (!confirm(`Удалить показание от ${formatDate(r.readingDate)} (${r.meterName}) и связанные неоплаченные начисления?`)) {
    return;
  }
  try {
    await api.deleteMeterReading(r.id);
    notify('Показание удалено');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

onMounted(loadAll);
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Счетчики и расчет коммунальных услуг</h1>
        <p class="text-sm text-slate-500">Индивидуальные счетчики помещений и общеобъектовые приборы учета</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button class="btn-secondary" :disabled="activeMeters.length === 0" @click="openReadingForm()">
          <Calculator class="h-4 w-4" />
          Ввести показания и рассчитать
        </button>
        <button class="btn-primary" :disabled="properties.length === 0" @click="openCreateMeter">
          <Plus class="h-4 w-4" />
          Добавить счетчик
        </button>
      </div>
    </div>

    <!-- Filter & Archive Tabs -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <button
          class="rounded-lg px-3 py-1.5 text-xs font-medium transition"
          :class="viewMode === 'active' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-600'"
          @click="viewMode = 'active'"
        >
          Активные ({{ activeMeters.length }})
        </button>
        <button
          class="rounded-lg px-3 py-1.5 text-xs font-medium transition"
          :class="viewMode === 'archived' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-600'"
          @click="viewMode = 'archived'"
        >
          Архив ({{ meters.length - activeMeters.length }})
        </button>
      </div>
      <div class="flex items-center gap-3">
        <select v-model="filterPropertyId" class="input-field max-w-xs">
          <option value="">Все объекты недвижимости</option>
          <option v-for="p in properties" :key="p.id" :value="p.id">{{ p.name }}</option>
        </select>
        <span class="text-xs text-slate-500">Показано: {{ filteredMeters.length }}</span>
      </div>
    </div>

    <div v-if="loading" class="card p-8 text-center text-sm text-slate-500">Загрузка счетчиков...</div>

    <template v-else>
      <!-- Meters Grid -->
      <div v-if="filteredMeters.length === 0" class="card p-8 text-center text-sm text-slate-500">
        Счетчики еще не добавлены. Добавьте счетчик в объект недвижимости или помещение.
      </div>
      <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <div v-for="m in filteredMeters" :key="m.id" class="card flex flex-col justify-between p-4">
          <div>
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span
                    class="rounded-full px-2 py-0.5 text-[11px] font-medium"
                    :class="m.premiseId ? 'bg-indigo-50 text-indigo-700' : 'bg-amber-50 text-amber-800'"
                  >
                    {{ m.premiseId ? 'Индивидуальный' : 'Общеобъектовый' }}
                  </span>
                  <span class="text-xs font-medium text-slate-500">{{ m.meterType }}</span>
                </div>
                <h3 class="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <Gauge class="h-4 w-4 shrink-0 text-indigo-600" />
                  <span class="truncate">{{ m.name }}</span>
                </h3>
                <div class="mt-0.5 text-xs text-slate-500">
                  {{ m.propertyName }}<span v-if="m.premiseName"> — {{ m.premiseName }}</span>
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-1">
                <button v-if="!m.archived" class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Редактировать" @click="openEditMeter(m)">
                  <Pencil class="h-3.5 w-3.5" />
                </button>
                <button v-if="!m.archived" class="rounded-lg p-1 text-slate-400 hover:bg-amber-50 hover:text-amber-700" title="Отправить в архив" @click="archiveMeter(m)">
                  <Archive class="h-3.5 w-3.5" />
                </button>
                <button v-if="m.archived" class="rounded-lg p-1 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700" title="Восстановить из архива" @click="unarchiveMeter(m)">
                  <ArchiveRestore class="h-3.5 w-3.5" />
                </button>
                <button class="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Удалить" @click="removeMeter(m)">
                  <Trash2 class="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div class="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs">
              <div>
                <div class="text-[10px] text-slate-400">Последнее показание</div>
                <div class="font-mono font-semibold text-slate-900">{{ m.latestValue }} {{ m.unit }}</div>
                <div class="text-[10px] text-slate-400">
                  {{ m.latestReadingDate ? formatDate(m.latestReadingDate) : 'Начальное' }}
                </div>
              </div>
              <div>
                <div class="text-[10px] text-slate-400">Текущий тариф</div>
                <div class="font-semibold text-slate-900">{{ formatMoney(m.tariffRate) }} / {{ m.unit }}</div>
                <div v-if="m.serialNumber" class="truncate text-[10px] text-slate-400">№ {{ m.serialNumber }}</div>
              </div>
            </div>

            <div v-if="!m.premiseId" class="mt-2 text-[11px] text-slate-500">
              Распределение: <span class="font-medium text-slate-700">{{ allocationRuleLabel(m.allocationRule) }}</span>
            </div>
          </div>

          <button v-if="!m.archived" class="btn-secondary mt-3 w-full text-xs" @click="openReadingForm(m)">
            <Calculator class="h-3.5 w-3.5" />
            Ввести показания
          </button>
          <div v-else class="mt-3 rounded-lg bg-slate-100 py-1.5 text-center text-[11px] font-medium text-slate-500">
            В архиве
          </div>
        </div>
      </div>

      <!-- Readings History Table -->
      <div class="card overflow-hidden">
        <div class="border-b border-slate-200 px-5 py-3.5">
          <h2 class="text-sm font-semibold text-slate-900">Журнал показаний и расчетов ({{ readings.length }})</h2>
        </div>
        <div v-if="readings.length === 0" class="p-6 text-center text-sm text-slate-500">
          Показания счетчиков еще не вводились.
        </div>
        <div v-else class="overflow-x-auto">
          <table class="w-full border-collapse text-left text-xs">
            <thead class="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th class="px-4 py-2.5 font-medium">Дата</th>
                <th class="px-4 py-2.5 font-medium">Счетчик / Объект</th>
                <th class="px-4 py-2.5 font-medium">Показания</th>
                <th class="px-4 py-2.5 font-medium">Расход</th>
                <th class="px-4 py-2.5 font-medium">Тариф</th>
                <th class="px-4 py-2.5 font-medium">Сумма</th>
                <th class="px-4 py-2.5 font-medium">Начисления</th>
                <th class="px-4 py-2.5 text-right font-medium">Действия</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="r in readings" :key="r.id" class="hover:bg-slate-50">
                <td class="whitespace-nowrap px-4 py-2.5 font-medium text-slate-900">{{ formatDate(r.readingDate) }}</td>
                <td class="px-4 py-2.5">
                  <div class="font-medium text-slate-900">{{ r.meterName }} ({{ r.meterType }})</div>
                  <div class="text-[11px] text-slate-500">{{ r.propertyName }}<span v-if="r.premiseName"> — {{ r.premiseName }}</span></div>
                </td>
                <td class="whitespace-nowrap px-4 py-2.5 font-mono text-slate-700">{{ r.previousValue }} → {{ r.currentValue }}</td>
                <td class="whitespace-nowrap px-4 py-2.5 font-mono font-semibold text-slate-900">{{ r.consumption }} {{ r.unit }}</td>
                <td class="whitespace-nowrap px-4 py-2.5 text-slate-600">{{ formatMoney(r.tariffApplied) }}</td>
                <td class="whitespace-nowrap px-4 py-2.5 font-semibold text-indigo-700">{{ formatMoney(r.calculatedAmount) }}</td>
                <td class="whitespace-nowrap px-4 py-2.5 text-slate-600">{{ r.generatedChargesCount }} шт.</td>
                <td class="whitespace-nowrap px-4 py-2.5 text-right">
                  <button class="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Удалить" @click="removeReading(r)">
                    <Trash2 class="h-4 w-4" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- Create / Edit Meter Modal -->
    <ModalDialog :open="meterModalOpen" :title="editingMeterId ? 'Редактировать счетчик' : 'Новый счетчик'" max-width-class="max-w-lg" @close="meterModalOpen = false">
      <form class="space-y-4" @submit.prevent="submitMeter">
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Объект недвижимости *</label>
            <select v-model.number="meterForm.propertyId" required class="input-field">
              <option v-for="p in properties" :key="p.id" :value="p.id">{{ p.name }}</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Помещение (пусто = общий счетчик)</label>
            <select v-model="meterForm.premiseId" class="input-field">
              <option value="">Общеобъектовый счетчик</option>
              <option v-for="pr in premisesForMeterForm" :key="pr.id" :value="pr.id">{{ pr.nameOrNumber }}</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Тип счетчика *</label>
            <select v-model="meterForm.meterType" required class="input-field">
              <option v-for="t in Object.keys(meterTypeUnits)" :key="t" :value="t">{{ t }}</option>
              <option value="Другое">Другое</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Название / маркировка *</label>
            <input v-model="meterForm.name" required class="input-field" placeholder="Например: Эл-во ввод 1 или ХВС кухня" />
          </div>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Ед. изм. *</label>
            <input v-model="meterForm.unit" required class="input-field" placeholder="кВт·ч / м³" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Тариф (₽/ед.) *</label>
            <input v-model.number="meterForm.tariffRate" type="number" step="0.01" min="0" required class="input-field" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Нач. число *</label>
            <input v-model.number="meterForm.initialValue" type="number" step="0.001" min="0" required class="input-field" />
          </div>
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Серийный номер</label>
            <input v-model="meterForm.serialNumber" class="input-field" placeholder="№ 00451238" />
          </div>
          <div v-if="meterForm.premiseId === ''">
            <label class="mb-1 block text-xs font-medium text-slate-700">Распределение на арендаторов</label>
            <select v-model="meterForm.allocationRule" class="input-field">
              <option value="BY_AREA">Пропорционально площади</option>
              <option value="EQUAL">Поровну между арендаторами</option>
              <option value="NONE">Без распределения (внутренний)</option>
            </select>
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-secondary" @click="meterModalOpen = false">Отмена</button>
          <button type="submit" class="btn-primary">Сохранить счетчик</button>
        </div>
      </form>
    </ModalDialog>

    <!-- Enter Meter Reading & Calculate Utility Modal -->
    <ModalDialog :open="readingModalOpen" title="Ввод показаний и расчет коммунальных платежей" max-width-class="max-w-xl" @close="readingModalOpen = false">
      <form class="space-y-4" @submit.prevent="submitReading">
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700">Счетчик *</label>
          <select v-model.number="readingForm.meterId" required class="input-field" @change="onReadingMeterChanged">
            <option v-for="m in activeMeters" :key="m.id" :value="m.id">
              {{ m.name }} ({{ m.meterType }}) — {{ m.propertyName }}{{ m.premiseName ? ` / ${m.premiseName}` : ' (Общий)' }}
            </option>
          </select>
        </div>

        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Дата снятия *</label>
            <input v-model="readingForm.readingDate" type="date" required class="input-field" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Предыдущее число *</label>
            <input v-model.number="readingForm.previousValue" type="number" step="0.001" min="0" required class="input-field font-mono" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Текущее число *</label>
            <input v-model.number="readingForm.currentValue" type="number" step="0.001" min="0" required class="input-field font-mono" />
          </div>
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Тариф (₽ / {{ selectedReadingMeter?.unit }}) *</label>
            <input v-model.number="readingForm.tariffRate" type="number" step="0.01" min="0" required class="input-field" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Срок оплаты (по умолчанию +5 дн.)</label>
            <input v-model="readingForm.dueDate" type="date" class="input-field" />
          </div>
        </div>

        <label class="flex items-center gap-2 text-xs font-medium text-slate-700">
          <input v-model="readingForm.createCharges" type="checkbox" class="rounded border-slate-300 text-indigo-600" />
          Сразу начислить коммунальный платеж в график арендаторов
        </label>

        <div>
          <button type="button" class="btn-secondary w-full" @click="calculatePreview">
            <Calculator class="h-4 w-4" />
            Рассчитать предпросмотр для арендаторов
          </button>
        </div>

        <div v-if="previewError" class="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
          {{ previewError }}
        </div>

        <div v-if="preview" class="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-semibold text-indigo-950">Расход: {{ preview.consumption }} {{ preview.unit }}</span>
            <span class="text-sm font-bold text-indigo-700">Итого: {{ formatMoney(preview.calculatedAmount) }}</span>
          </div>
          <div
            v-for="(warn, idx) in preview.warnings ?? []"
            :key="idx"
            class="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900"
          >
            ⚠️ {{ warn }}
          </div>
          <div v-if="preview.shares.length === 0" class="text-slate-600">
            Начисления арендаторам не будут созданы (нет активного договора или выбрано правило «Без распределения»).
          </div>
          <div v-else class="space-y-1.5">
            <div class="font-medium text-slate-700">Распределение по арендаторам:</div>
            <div
              v-for="s in preview.shares"
              :key="s.leaseId"
              class="flex items-center justify-between rounded-lg bg-white px-3 py-2 border border-indigo-100"
            >
              <div>
                <span class="font-semibold text-slate-900">{{ s.tenantName }}</span>
                <span class="text-slate-500"> · {{ s.premiseName }} ({{ Math.round(s.shareRatio * 100) }}%)</span>
              </div>
              <span class="font-bold text-slate-900">{{ formatMoney(s.amount) }}</span>
            </div>
          </div>
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700">Комментарий</label>
          <input v-model="readingForm.comment" class="input-field" placeholder="Например: снятие показаний за ноябрь" />
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-secondary" @click="readingModalOpen = false">Отмена</button>
          <button type="submit" class="btn-primary">Сохранить и начислить</button>
        </div>
      </form>
    </ModalDialog>
  </div>
</template>
