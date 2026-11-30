<template>
  <!-- Fuera de #app: al imprimir se oculta la aplicación y queda solo la hoja -->
  <Teleport to="body">
    <div
      class="calibration-overlay fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-2 sm:p-4"
      @mousedown.self="emit('close')"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="calibration-title"
        class="calibration-card flex flex-col w-full max-w-2xl max-h-full bg-slate-900 border border-slate-700 rounded-xl shadow-2xl select-text"
        @keydown.esc.prevent="emit('close')"
      >
        <div class="no-print shrink-0 flex flex-wrap items-center gap-2 px-3 py-2.5 border-b border-slate-800">
          <label class="flex items-center gap-2 text-xs text-slate-300">
            Cada
            <select
              v-model.number="step"
              class="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-sm text-white focus:outline-none focus:border-teal-500"
            >
              <option v-for="p in PASOS_CM" :key="p" :value="p">{{ p }} cm</option>
            </select>
          </label>
          <button
            ref="printRef"
            type="button"
            @click="print"
            class="ml-auto flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold text-white bg-teal-600 hover:bg-teal-500 transition"
          >
            <Printer class="w-4 h-4" />
            Imprimir o guardar PDF
          </button>
          <button
            type="button"
            @click="emit('close')"
            class="px-3 py-2 rounded-lg text-sm font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition"
          >
            Cerrar
          </button>
        </div>

        <!-- La hoja: en pantalla se ve igual que impresa -->
        <div class="calibration-scroll min-h-0 overflow-auto p-2 sm:p-3">
          <div class="calibration-sheet bg-white text-slate-900 rounded-md p-3 sm:p-5">
            <h2 id="calibration-title" class="text-base font-bold">Tabla de calibración</h2>
            <dl class="grid grid-cols-2 gap-x-4 gap-y-0.5 mt-2 mb-3 text-xs">
              <div v-for="d in details" :key="d.label" class="flex gap-1">
                <dt class="text-slate-500">{{ d.label }}:</dt>
                <dd class="font-semibold">{{ d.value }}</dd>
              </div>
            </dl>
            <p class="mb-2 border-2 border-slate-900 rounded px-2 py-1.5 text-xs font-bold">
              Calculada para carga horizontal (0°). No contempla la inclinación de la carga.
            </p>
            <p v-if="!store.volumenEsReal" class="text-xs font-semibold mb-2">
              ⚠ El volumen del pozo es aproximado: los valores de esta tabla también.
            </p>

            <table class="w-full border-collapse text-xs tabular-nums">
              <thead>
                <!-- Solo impreso: se repite en cada hoja, por si se separan -->
                <tr class="hidden print:table-row">
                  <th :colspan="COLUMNS.length" class="border-0 pb-1 text-left font-semibold">
                    {{ buque }} · {{ pozo }} · {{ formatDecimal(store.densidadEstiba / 1000) }} t/m³ ·
                    CARGA HORIZONTAL (0°), sin inclinación
                  </th>
                </tr>
                <tr>
                  <th v-for="c in COLUMNS" :key="c" class="border border-slate-400 bg-slate-200 px-1.5 py-1 text-right font-semibold">{{ c }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(f, i) in rows" :key="i" class="even:bg-slate-100">
                  <td class="border border-slate-300 px-1.5 py-0.5 text-right font-bold">{{ n(f.height) }}</td>
                  <td class="border border-slate-300 px-1.5 py-0.5 text-right">{{ n(f.missing) }}</td>
                  <td class="border border-slate-300 px-1.5 py-0.5 text-right">{{ n(f.volume) }}</td>
                  <td class="border border-slate-300 px-1.5 py-0.5 text-right font-bold">{{ n(f.tons) }}</td>
                  <td class="border border-slate-300 px-1.5 py-0.5 text-right">{{ Math.round(f.percent) }}</td>
                </tr>
              </tbody>
            </table>

            <p class="text-[11px] text-slate-600 mt-3">
              Carga pareja y horizontal, sin inclinación, escora ni asiento. «Altura» se mide desde el punto más bajo del pozo y
              «Falta» desde el más alto. La captura se calcula con el factor indicado.
            </p>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { Printer } from 'lucide-vue-next'
import { useEditorStore } from '../stores/editorStore'
import { calibrationRows, calibrationTitle, PASOS_CM } from '../services/calibracion'
import { formatDecimal } from '../services/decimal'

const props = defineProps({
  // Sólido del pozo ({ positions, index })
  geometry: { type: Object, required: true }
})
const emit = defineEmits(['close'])

const store = useEditorStore()
const COLUMNS = ['Altura (m)', 'Falta (m)', 'Volumen (m³)', 'Captura (t)', 'Lleno (%)']

// El intervalo elegido se recuerda
const KEY = 'cubicacion_calibracion_paso'
function readStep() {
  try {
    const saved = Number(localStorage.getItem(KEY))
    return PASOS_CM.includes(saved) ? saved : 10
  } catch {
    return 10
  }
}
const stored = ref(readStep())
const step = computed({
  get: () => stored.value,
  set: (value) => {
    stored.value = value
    try {
      localStorage.setItem(KEY, value)
    } catch {
      // sin almacenamiento: vale para esta vez
    }
  }
})

const rows = computed(() => calibrationRows(props.geometry, step.value, store.densidadEstiba))
const n = (value) => value.toFixed(2).replace('.', ',')

const buque = computed(() => store.selectedBuque?.nombre ?? '')
const pozo = computed(() => store.selectedPozo?.nombre ?? '')
const details = computed(() => {
  const full = rows.value.at(-1)
  return [
    { label: 'Buque', value: buque.value },
    { label: 'Pozo', value: pozo.value },
    { label: 'Volumen total', value: full ? `${n(full.volume)} m³` : '—' },
    { label: 'Alto', value: full ? `${n(full.height)} m` : '—' },
    { label: 'Factor', value: `${formatDecimal(store.densidadEstiba / 1000)} t/m³` },
    { label: 'Fecha', value: new Date().toLocaleDateString('es-AR') }
  ]
})

// Al imprimir (también con Ctrl+P), el título de la página es el nombre del PDF
let originalTitle = null
const setTitle = () => {
  originalTitle ??= document.title
  document.title = calibrationTitle(buque.value, pozo.value)
}
const restoreTitle = () => {
  if (originalTitle !== null) document.title = originalTitle
  originalTitle = null
}
const print = () => window.print()

const printRef = ref(null)
let previousFocus = null
onMounted(() => {
  previousFocus = document.activeElement
  printRef.value?.focus()
  window.addEventListener('beforeprint', setTitle)
  window.addEventListener('afterprint', restoreTitle)
})
onBeforeUnmount(() => {
  window.removeEventListener('beforeprint', setTitle)
  window.removeEventListener('afterprint', restoreTitle)
  restoreTitle()
  previousFocus?.focus?.()
})
</script>

<!-- Sin `scoped`: al imprimir hay que cambiar la página entera -->
<style>
@media print {
  @page {
    size: A4;
    margin: 14mm;
  }
  html:has(.calibration-overlay),
  body:has(.calibration-overlay) {
    height: auto !important;
    overflow: visible !important;
    background: white !important;
  }
  body:has(.calibration-overlay) > :not(.calibration-overlay) {
    display: none !important;
  }
  .calibration-overlay {
    position: static !important;
    display: block !important;
    padding: 0 !important;
    background: white !important;
    backdrop-filter: none !important;
  }
  .calibration-card {
    display: block !important;
    max-width: none !important;
    max-height: none !important;
    background: white !important;
    border: 0 !important;
    box-shadow: none !important;
  }
  .calibration-scroll {
    overflow: visible !important;
    padding: 0 !important;
  }
  .calibration-sheet {
    padding: 0 !important;
    border-radius: 0 !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .calibration-sheet tr {
    break-inside: avoid;
  }
  .calibration-overlay .no-print {
    display: none !important;
  }
}
</style>
