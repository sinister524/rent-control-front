<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { Archive, ArchiveRestore, Building2, DoorOpen, Pencil, Plus, Trash2 } from 'lucide-vue-next';
import { api } from '../api/client';
import type { PremiseDto, PremiseStatus, PropertyDto } from '../types/api';
import { premiseStatusLabel } from '../utils/format';
import { useAppFeedback } from '../composables/useAppFeedback';
import ModalDialog from '../components/ModalDialog.vue';

const { notify } = useAppFeedback();

const properties = ref<PropertyDto[]>([]);
const premises = ref<PremiseDto[]>([]);
const selectedPropertyId = ref<number | null>(null);
const viewMode = ref<'active' | 'archived'>('active');
const loading = ref(true);

const propertyModalOpen = ref(false);
const editingPropertyId = ref<number | null>(null);
const propForm = reactive({
  name: '',
  address: '',
  description: '',
});

const premiseModalOpen = ref(false);
const editingPremiseId = ref<number | null>(null);
const premiseForm = reactive({
  propertyId: 0,
  nameOrNumber: '',
  premiseType: 'Жилое',
  floor: '' as string | number,
  areaSqm: '' as string | number,
  roomsCount: '' as string | number,
  status: 'VACANT' as PremiseStatus,
  notes: '',
});

const visibleProperties = computed(() =>
  properties.value.filter((p) => (viewMode.value === 'archived' ? p.archived : !p.archived))
);

const selectedProperty = computed(() =>
  properties.value.find((p) => p.id === selectedPropertyId.value) ?? null
);

const filteredPremises = computed(() => {
  const byArchive = premises.value.filter((pr) =>
    viewMode.value === 'archived' ? pr.archived : !pr.archived && !pr.propertyArchived
  );
  if (!selectedPropertyId.value) return byArchive;
  return byArchive.filter((pr) => pr.propertyId === selectedPropertyId.value);
});

const isEditingOccupiedPremise = computed(() => {
  if (!editingPremiseId.value) return false;
  const original = premises.value.find((p) => p.id === editingPremiseId.value);
  return original?.status === 'OCCUPIED';
});

async function loadAll() {
  loading.value = true;
  try {
    const [propsData, premData] = await Promise.all([api.getProperties(true), api.getPremises(undefined, true)]);
    properties.value = propsData;
    premises.value = premData;
    if (selectedPropertyId.value && !propsData.some((p) => p.id === selectedPropertyId.value)) {
      selectedPropertyId.value = null;
    }
  } catch (e) {
    notify((e as Error).message, 'error');
  } finally {
    loading.value = false;
  }
}

function openCreateProperty() {
  editingPropertyId.value = null;
  propForm.name = '';
  propForm.address = '';
  propForm.description = '';
  propertyModalOpen.value = true;
}

function openEditProperty(p: PropertyDto) {
  editingPropertyId.value = p.id;
  propForm.name = p.name;
  propForm.address = p.address;
  propForm.description = p.description ?? '';
  propertyModalOpen.value = true;
}

async function submitProperty() {
  try {
    const payload = {
      name: propForm.name,
      address: propForm.address,
      description: propForm.description || null,
    };
    if (editingPropertyId.value) {
      await api.updateProperty(editingPropertyId.value, payload);
      notify('Объект недвижимости обновлен');
    } else {
      const created = await api.createProperty(payload);
      selectedPropertyId.value = created.id;
      notify('Объект недвижимости создан');
    }
    propertyModalOpen.value = false;
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function archiveProperty(p: PropertyDto) {
  const warning =
    `Отправить объект «${p.name}» в архив?\n\n` +
    `Внимание: все связанные объекты также будут отправлены в архив:\n` +
    `• Помещения: ${p.premisesCount} шт.\n` +
    `• Счетчики: ${p.metersCount} шт.\n` +
    `• Действующие договоры аренды: ${p.activeLeasesCount} шт.\n\n` +
    `Арендаторы при этом остаются активными в базе.`;
  if (!confirm(warning)) return;
  try {
    await api.archiveProperty(p.id);
    if (selectedPropertyId.value === p.id) selectedPropertyId.value = null;
    notify('Объект недвижимости и все связанные записи отправлены в архив');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function unarchiveProperty(p: PropertyDto) {
  try {
    await api.unarchiveProperty(p.id);
    notify('Объект недвижимости восстановлен из архива');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function removeProperty(p: PropertyDto) {
  if (!confirm(`Удалить объект «${p.name}»?`)) return;
  try {
    await api.deleteProperty(p.id);
    notify('Объект удален');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

function openCreatePremise(propertyId?: number) {
  editingPremiseId.value = null;
  premiseForm.propertyId = propertyId ?? selectedPropertyId.value ?? properties.value[0]?.id ?? 0;
  premiseForm.nameOrNumber = '';
  premiseForm.premiseType = 'Жилое';
  premiseForm.floor = '';
  premiseForm.areaSqm = '';
  premiseForm.roomsCount = '';
  premiseForm.status = 'VACANT';
  premiseForm.notes = '';
  premiseModalOpen.value = true;
}

function openEditPremise(pr: PremiseDto) {
  editingPremiseId.value = pr.id;
  premiseForm.propertyId = pr.propertyId;
  premiseForm.nameOrNumber = pr.nameOrNumber;
  premiseForm.premiseType = pr.premiseType;
  premiseForm.floor = pr.floor ?? '';
  premiseForm.areaSqm = pr.areaSqm ?? '';
  premiseForm.roomsCount = pr.roomsCount ?? '';
  premiseForm.status = pr.status;
  premiseForm.notes = pr.notes ?? '';
  premiseModalOpen.value = true;
}

async function submitPremise() {
  try {
    const payload = {
      propertyId: Number(premiseForm.propertyId),
      nameOrNumber: premiseForm.nameOrNumber,
      premiseType: premiseForm.premiseType,
      floor: premiseForm.floor === '' ? null : Number(premiseForm.floor),
      areaSqm: premiseForm.areaSqm === '' ? null : Number(premiseForm.areaSqm),
      roomsCount: premiseForm.roomsCount === '' ? null : Number(premiseForm.roomsCount),
      status: premiseForm.status,
      notes: premiseForm.notes || null,
    };
    if (editingPremiseId.value) {
      await api.updatePremise(editingPremiseId.value, payload);
      notify('Помещение обновлено');
    } else {
      await api.createPremise(payload);
      notify('Помещение добавлено');
    }
    premiseModalOpen.value = false;
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function archivePremise(pr: PremiseDto) {
  const warning =
    `Отправить помещение «${pr.nameOrNumber}» в архив?\n\n` +
    `Внимание: при отправке в архив все связанные объекты также будут отправлены в архив:\n` +
    `• Связанные счетчики: ${pr.metersCount} шт.\n` +
    `• Действующие и связанные договоры аренды (всего: ${pr.leasesCount} шт.)\n\n` +
    `Арендатор при этом НЕ отправляется в архив и остается активным.`;
  if (!confirm(warning)) return;
  try {
    await api.archivePremise(pr.id);
    notify('Помещение отправлено в архив');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function unarchivePremise(pr: PremiseDto) {
  try {
    await api.unarchivePremise(pr.id);
    notify('Помещение восстановлено из архива');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

async function removePremise(pr: PremiseDto) {
  if (!confirm(`Удалить помещение «${pr.nameOrNumber}»?`)) return;
  try {
    await api.deletePremise(pr.id);
    notify('Помещение удалено');
    await loadAll();
  } catch (e) {
    notify((e as Error).message, 'error');
  }
}

function statusBadgeClass(status: PremiseStatus): string {
  if (status === 'OCCUPIED') return 'bg-emerald-100 text-emerald-700';
  if (status === 'MAINTENANCE') return 'bg-amber-100 text-amber-800';
  return 'bg-slate-100 text-slate-700';
}

onMounted(loadAll);
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">Объекты недвижимости и помещения</h1>
        <p class="text-sm text-slate-500">Создавайте здания и управляйте помещениями с их параметрами</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button class="btn-secondary" :disabled="properties.filter((p) => !p.archived).length === 0" @click="openCreatePremise()">
          <DoorOpen class="h-4 w-4" />
          Добавить помещение
        </button>
        <button class="btn-primary" @click="openCreateProperty">
          <Plus class="h-4 w-4" />
          Новый объект
        </button>
      </div>
    </div>

    <div class="flex items-center gap-2">
      <button
        class="rounded-lg px-3 py-1.5 text-xs font-medium transition"
        :class="viewMode === 'active' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-600'"
        @click="viewMode = 'active'; selectedPropertyId = null"
      >
        Активные ({{ properties.filter((p) => !p.archived).length }})
      </button>
      <button
        class="rounded-lg px-3 py-1.5 text-xs font-medium transition"
        :class="viewMode === 'archived' ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-600'"
        @click="viewMode = 'archived'; selectedPropertyId = null"
      >
        Архив ({{ properties.filter((p) => p.archived).length }})
      </button>
    </div>

    <div v-if="loading" class="card p-8 text-center text-sm text-slate-500">Загрузка...</div>

    <div v-else class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <!-- Properties List -->
      <div class="space-y-3 lg:col-span-5">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-semibold text-slate-700">Объекты недвижимости ({{ visibleProperties.length }})</h2>
          <button
            v-if="selectedPropertyId !== null"
            class="text-xs font-medium text-indigo-600 hover:underline"
            @click="selectedPropertyId = null"
          >
            Показать все помещения
          </button>
        </div>

        <div v-if="visibleProperties.length === 0" class="card p-6 text-center text-sm text-slate-500">
          {{ viewMode === 'archived' ? 'Архив объектов недвижимости пуст.' : 'Пока нет объектов недвижимости. Нажмите «Новый объект», чтобы начать.' }}
        </div>

        <div
          v-for="prop in visibleProperties"
          :key="prop.id"
          class="card cursor-pointer p-4 transition"
          :class="[
            selectedPropertyId === prop.id ? 'border-indigo-500 ring-2 ring-indigo-500/20' : 'hover:border-slate-300',
            prop.archived ? 'opacity-80' : ''
          ]"
          @click="selectedPropertyId = selectedPropertyId === prop.id ? null : prop.id"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <Building2 class="h-4 w-4 shrink-0 text-indigo-600" />
                <h3 class="truncate text-sm font-semibold text-slate-900">{{ prop.name }}</h3>
                <span v-if="prop.archived" class="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                  Архив
                </span>
              </div>
              <p class="mt-1 text-xs text-slate-600">{{ prop.address }}</p>
              <p v-if="prop.description" class="mt-1 text-xs text-slate-500">{{ prop.description }}</p>
            </div>
            <div class="flex shrink-0 items-center gap-1" @click.stop>
              <button v-if="!prop.archived" class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Редактировать" @click="openEditProperty(prop)">
                <Pencil class="h-4 w-4" />
              </button>
              <button v-if="!prop.archived" class="rounded-lg p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-700" title="Отправить в архив" @click="archiveProperty(prop)">
                <Archive class="h-4 w-4" />
              </button>
              <button v-if="prop.archived" class="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700" title="Восстановить из архива" @click="unarchiveProperty(prop)">
                <ArchiveRestore class="h-4 w-4" />
              </button>
              <button class="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Удалить" @click="removeProperty(prop)">
                <Trash2 class="h-4 w-4" />
              </button>
            </div>
          </div>

          <div class="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500">
            <span>Помещений: <strong class="text-slate-800">{{ prop.premisesCount }}</strong> · Счетчиков: <strong class="text-slate-800">{{ prop.metersCount }}</strong></span>
            <button
              v-if="!prop.archived"
              class="font-medium text-indigo-600 hover:underline"
              @click.stop="openCreatePremise(prop.id)"
            >
              + Помещение
            </button>
          </div>
        </div>
      </div>

      <!-- Premises List -->
      <div class="space-y-3 lg:col-span-7">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-semibold text-slate-700">
            Помещения
            <span v-if="selectedProperty" class="font-normal text-slate-500">— {{ selectedProperty.name }}</span>
            ({{ filteredPremises.length }})
          </h2>
        </div>

        <div v-if="filteredPremises.length === 0" class="card p-6 text-center text-sm text-slate-500">
          В выбранном списке пока нет помещений.
        </div>

        <div v-else class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div v-for="pr in filteredPremises" :key="pr.id" class="card flex flex-col justify-between p-4">
            <div>
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="flex items-center gap-1.5">
                    <span class="inline-block rounded-full px-2 py-0.5 text-[11px] font-medium" :class="statusBadgeClass(pr.status)">
                      {{ premiseStatusLabel(pr.status) }}
                    </span>
                    <span v-if="pr.archived" class="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                      Архив
                    </span>
                  </div>
                  <h3 class="mt-1.5 text-sm font-semibold text-slate-900">{{ pr.nameOrNumber }}</h3>
                  <div class="text-xs text-slate-500">{{ pr.propertyName }} · {{ pr.premiseType }}</div>
                </div>
                <div class="flex items-center gap-1">
                  <button v-if="!pr.archived" class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Редактировать" @click="openEditPremise(pr)">
                    <Pencil class="h-3.5 w-3.5" />
                  </button>
                  <button v-if="!pr.archived" class="rounded-lg p-1 text-slate-400 hover:bg-amber-50 hover:text-amber-700" title="Отправить в архив" @click="archivePremise(pr)">
                    <Archive class="h-3.5 w-3.5" />
                  </button>
                  <button v-if="pr.archived" class="rounded-lg p-1 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700" title="Восстановить из архива" @click="unarchivePremise(pr)">
                    <ArchiveRestore class="h-3.5 w-3.5" />
                  </button>
                  <button class="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Удалить" @click="removePremise(pr)">
                    <Trash2 class="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div class="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2 text-center text-xs">
                <div>
                  <div class="text-[10px] text-slate-400">Площадь</div>
                  <div class="font-semibold text-slate-800">{{ pr.areaSqm ? `${pr.areaSqm} м²` : '—' }}</div>
                </div>
                <div>
                  <div class="text-[10px] text-slate-400">Этаж</div>
                  <div class="font-semibold text-slate-800">{{ pr.floor ?? '—' }}</div>
                </div>
                <div>
                  <div class="text-[10px] text-slate-400">Комнат</div>
                  <div class="font-semibold text-slate-800">{{ pr.roomsCount ?? '—' }}</div>
                </div>
              </div>

              <p v-if="pr.notes" class="mt-2.5 text-xs text-slate-500">{{ pr.notes }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Property Modal -->
    <ModalDialog :open="propertyModalOpen" :title="editingPropertyId ? 'Редактировать объект недвижимости' : 'Новый объект недвижимости'" max-width-class="max-w-lg" @close="propertyModalOpen = false">
      <form class="space-y-4" @submit.prevent="submitProperty">
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700">Наименование объекта *</label>
          <input v-model="propForm.name" required class="input-field" placeholder="Например: БЦ Восток или ЖК Солнечный д. 5" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700">Адрес *</label>
          <input v-model="propForm.address" required class="input-field" placeholder="г. Москва, ул. Ленина, д. 10" />
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700">Описание / примечание</label>
          <textarea v-model="propForm.description" rows="3" class="input-field" placeholder="Дополнительные сведения об объекте" />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-secondary" @click="propertyModalOpen = false">Отмена</button>
          <button type="submit" class="btn-primary">Сохранить</button>
        </div>
      </form>
    </ModalDialog>

    <!-- Premise Modal -->
    <ModalDialog :open="premiseModalOpen" :title="editingPremiseId ? 'Редактировать помещение' : 'Новое помещение'" max-width-class="max-w-lg" @close="premiseModalOpen = false">
      <form class="space-y-4" @submit.prevent="submitPremise">
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700">Объект недвижимости *</label>
          <select v-model.number="premiseForm.propertyId" required class="input-field">
            <option v-for="p in properties.filter((item) => !item.archived)" :key="p.id" :value="p.id">{{ p.name }} ({{ p.address }})</option>
          </select>
        </div>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Номер / название помещения *</label>
            <input v-model="premiseForm.nameOrNumber" required class="input-field" placeholder="Офис 302 или Кв. 14" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Тип помещения *</label>
            <select v-model="premiseForm.premiseType" required class="input-field">
              <option value="Жилое">Жилое</option>
              <option value="Офисное">Офисное</option>
              <option value="Торговое">Торговое</option>
              <option value="Складское">Складское</option>
              <option value="Коммерческое">Коммерческое</option>
            </select>
          </div>
        </div>
        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Площадь (м²)</label>
            <input v-model="premiseForm.areaSqm" type="number" step="0.1" min="0.1" class="input-field" placeholder="45.5" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Этаж</label>
            <input v-model="premiseForm.floor" type="number" class="input-field" placeholder="3" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-700">Комнат</label>
            <input v-model="premiseForm.roomsCount" type="number" min="0" class="input-field" placeholder="2" />
          </div>
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700">Статус</label>
          <select v-model="premiseForm.status" class="input-field disabled:bg-slate-100 disabled:text-slate-500" :disabled="isEditingOccupiedPremise">
            <option value="VACANT">Свободно</option>
            <option v-if="isEditingOccupiedPremise" value="OCCUPIED">Сдано</option>
            <option value="MAINTENANCE">Ремонт</option>
          </select>
          <p v-if="isEditingOccupiedPremise" class="mt-1 text-[11px] text-slate-500">
            Помещение занято по действующему договору аренды. Чтобы освободить его, прекратите действие договора в разделе «Арендаторы и договоры».
          </p>
        </div>
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-700">Параметры / примечание</label>
          <textarea v-model="premiseForm.notes" rows="2" class="input-field" placeholder="Мебель, кондиционер, выделенная мощность и т.д." />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="btn-secondary" @click="premiseModalOpen = false">Отмена</button>
          <button type="submit" class="btn-primary">Сохранить</button>
        </div>
      </form>
    </ModalDialog>
  </div>
</template>
