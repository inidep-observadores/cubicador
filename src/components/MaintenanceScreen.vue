<template>
  <!-- Reemplaza toda la app mientras está en mantenimiento -->
  <div class="fixed inset-0 z-50 bg-slate-950 flex items-center justify-center p-6 overflow-y-auto">
    <div class="max-w-md w-full text-center space-y-4 my-auto select-text">
      <Wrench class="w-10 h-10 mx-auto text-amber-300" />
      <h1 class="text-xl font-bold text-slate-100">En mantenimiento</h1>
      <p class="text-sm text-slate-300 whitespace-pre-line break-words">{{ mantenimiento.mensaje }}</p>

      <div class="flex flex-col items-stretch gap-2 max-w-[16rem] mx-auto">
        <button
          @click="retry"
          :disabled="checking"
          class="flex items-center justify-center gap-2 bg-sky-600 hover:bg-sky-500 text-white px-4 py-2.5 rounded-lg text-sm font-semibold transition disabled:opacity-60"
        >
          <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': checking }" />
          Reintentar
        </button>
        <button
          v-if="store.dbReady"
          @click="exportBackup"
          class="flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 px-4 py-2.5 rounded-lg text-sm font-semibold transition"
        >
          <Download class="w-4 h-4 text-emerald-400" />
          Exportar respaldo
        </button>
      </div>

      <p class="min-h-[1rem] text-xs text-amber-300" aria-live="polite">{{ notice }}</p>
      <p class="text-xs text-slate-500">Tus datos siguen guardados en este equipo.</p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { Wrench, RefreshCw, Download } from 'lucide-vue-next'
import { useEditorStore } from '../stores/editorStore'
import { mantenimiento, comprobarEstado } from '../services/mantenimiento'
import { alertDialog } from '../services/dialog'

const store = useEditorStore()
const checking = ref(false)
const notice = ref('')

async function retry() {
  checking.value = true
  notice.value = ''
  const estado = await comprobarEstado()
  checking.value = false
  // Si ya está activa, esta pantalla desaparece sola
  if (!estado) notice.value = 'No se pudo consultar. Revisá la conexión a internet.'
  else if (estado.activo) notice.value = 'La app sigue en mantenimiento.'
}

async function exportBackup() {
  try {
    await store.exportDatabase()
    notice.value = 'Respaldo descargado.'
  } catch (err) {
    await alertDialog({ title: 'No se pudo exportar', message: err.message || String(err) })
  }
}
</script>
