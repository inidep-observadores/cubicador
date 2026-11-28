<template>
  <!-- Nivel de carga: cuánto hay en el pozo según hasta dónde está lleno -->
  <div class="bg-slate-900/95 backdrop-blur border border-teal-500/40 rounded-xl shadow-lg text-xs text-slate-300 p-2 space-y-2 select-none">
    <div class="flex items-center justify-between gap-3">
      <span class="text-[10px] font-bold uppercase tracking-wider text-teal-300">Nivel de carga</span>
      <button
        @click="emit('close')"
        title="Cerrar (Esc)"
        aria-label="Cerrar Nivel de carga"
        class="text-slate-500 hover:text-white rounded transition p-1"
      >
        <X class="w-3.5 h-3.5" />
      </button>
    </div>

    <p v-if="!geometry" class="text-slate-400 py-2">El pozo se está calculando o no tiene volumen.</p>

    <template v-else>
      <div class="grid grid-cols-2 gap-0.5 bg-slate-800 border border-slate-700 rounded-lg p-0.5" role="group" aria-label="Medir desde">
        <button
          v-for="r in REFERENCES"
          :key="r.id"
          @click="setReference(r.id)"
          :title="r.title"
          :aria-pressed="reference === r.id"
          :class="[reference === r.id ? 'bg-teal-600 text-white shadow' : 'text-slate-400 hover:text-white', layout.isTouch ? 'py-2' : 'py-1']"
          class="px-1.5 rounded font-medium transition"
        >{{ r.label }}</button>
      </div>

      <div class="flex gap-2">
        <VerticalSlider
          :model-value="height"
          :max="depth"
          :value-text="valueText"
          :class="layout.isShort ? 'h-28' : (layout.isPhone ? 'h-40' : 'h-52')"
          class="my-2"
          @update:model-value="emit('update:modelValue', $event)"
        />
        <div class="flex-1 min-w-0 flex flex-col justify-between gap-1">
          <label class="block space-y-0.5">
            <span class="text-[11px] text-slate-400">{{ reference === 'fondo' ? 'Altura de carga' : 'Falta para llenar' }}</span>
            <span class="flex items-center gap-1">
              <DecimalInput
                :model-value="shown"
                :min="0"
                :step="0.05"
                @update:model-value="onInput"
                class="w-full min-w-0 bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-right font-mono font-bold text-sm text-teal-300 focus:outline-none focus:border-teal-500"
              />
              <span class="text-slate-500">m</span>
            </span>
            <span class="block text-[10px] text-slate-500">de {{ formatDecimal(round(depth)) }} m de alto</span>
          </label>

          <div aria-live="polite" class="space-y-1">
            <div>
              <div class="text-[11px] text-slate-400">Volumen ocupado</div>
              <div class="font-mono font-bold text-sm text-sky-300">{{ volume.toFixed(2).replace('.', ',') }} m³</div>
              <div class="text-[10px] text-slate-500">{{ share }} % del pozo</div>
            </div>
            <div>
              <div class="text-[11px] text-slate-400">Captura estimada</div>
              <div class="font-mono font-bold text-base text-emerald-400">{{ tons.toFixed(2).replace('.', ',') }} t</div>
            </div>
          </div>
        </div>
      </div>

      <p v-if="!store.volumenEsReal" class="text-[11px] text-amber-300">⚠ El volumen del pozo es aproximado: este valor también.</p>
      <p v-else-if="!layout.isShort && !layout.isPhone" class="text-[10px] text-slate-500">Carga pareja y horizontal.</p>

      <button
        type="button"
        @click="emit('table')"
        class="w-full flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium transition"
        :class="layout.isTouch ? 'py-2' : 'py-1.5'"
      >
        <Table2 class="w-3.5 h-3.5 text-teal-300" />
        Tabla de calibración
      </button>
    </template>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { X, Table2 } from 'lucide-vue-next'
import { useEditorStore } from '../stores/editorStore'
import { layout } from '../services/layout'
import { formatDecimal } from '../services/decimal'
import { volumeBelow, verticalRange, convertLevel } from '../services/nivel'
import DecimalInput from './DecimalInput.vue'
import VerticalSlider from './VerticalSlider.vue'

const props = defineProps({
  // Sólido del pozo ({ positions, index }) o null mientras no esté calculado
  geometry: { type: Object, default: null },
  // Altura de la carga sobre el fondo, en metros; null = lleno
  modelValue: { type: Number, default: null }
})
const emit = defineEmits(['update:modelValue', 'close', 'table'])

const store = useEditorStore()

const REFERENCES = [
  { id: 'fondo', label: 'Desde abajo', title: 'Altura de la carga, medida desde el fondo del pozo' },
  { id: 'arriba', label: 'Desde arriba', title: 'Lo que falta para llenar, medido desde la parte más alta del pozo' }
]

// La forma de medir se recuerda
const KEY = 'cubicacion_nivel_referencia'
function readReference() {
  try {
    return localStorage.getItem(KEY) === 'arriba' ? 'arriba' : 'fondo'
  } catch {
    return 'fondo'
  }
}
const reference = ref(readReference())
function setReference(id) {
  reference.value = id
  try {
    localStorage.setItem(KEY, id)
  } catch {
    // sin almacenamiento: vale para esta sesión
  }
}

const range = computed(() => props.geometry ? verticalRange(props.geometry) : { min: 0, max: 0 })
const depth = computed(() => range.value.max - range.value.min)
const height = computed(() => Math.min(props.modelValue ?? depth.value, depth.value))
const round = (v) => Math.round(v * 100) / 100
const shown = computed(() => round(convertLevel(height.value, reference.value, depth.value)))

const volume = computed(() => props.geometry ? volumeBelow(props.geometry, range.value.min + height.value) : 0)
const full = computed(() => props.geometry ? volumeBelow(props.geometry, range.value.max) : 0)
const share = computed(() => full.value > 0 ? Math.round(volume.value / full.value * 100) : 0)
const tons = computed(() => volume.value * store.densidadEstiba / 1000)
const valueText = computed(() => `${formatDecimal(shown.value)} m, ${volume.value.toFixed(2)} metros cúbicos`)

function onInput(value) {
  emit('update:modelValue', convertLevel(value, reference.value, depth.value))
}
</script>
