<template>
  <div
    v-if="layout.manualOpen"
    class="fixed inset-0 z-[55] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm"
    :class="layout.isPhone ? '' : 'p-4'"
    @mousedown.self="closeManual"
  >
    <section
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-title"
      class="flex flex-col w-full bg-slate-900 border-slate-700 shadow-2xl select-text"
      :class="layout.isPhone ? 'h-full' : 'max-w-3xl h-[90vh] border rounded-xl'"
      @keydown.esc.prevent="onEscape"
    >
      <header class="shrink-0 flex items-center gap-2 px-4 py-2.5 border-b border-slate-800">
        <BookOpen class="w-4 h-4 text-sky-400" />
        <h2 id="manual-title" class="text-sm font-bold text-slate-100">Manual de uso</h2>
        <button
          @click="toTop"
          class="ml-auto flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition"
        >
          <ListTree class="w-3.5 h-3.5" />
          Índice
        </button>
        <a
          :href="pdfUrl"
          download="Manual-Cubicacion-3D.pdf"
          aria-label="Descargar el manual en PDF"
          title="Descargar el manual en PDF"
          class="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition"
        >
          <Download class="w-3.5 h-3.5" />
          PDF
        </a>
        <button
          ref="closeRef"
          @click="closeManual"
          aria-label="Cerrar el manual"
          title="Cerrar (Esc)"
          class="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <X class="w-4 h-4" />
        </button>
      </header>

      <div class="shrink-0 px-4 sm:px-6 py-2 border-b border-slate-800">
        <div class="relative">
          <Search class="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
          <input
            ref="searchRef"
            v-model="query"
            type="search"
            enterkeyhint="search"
            autocomplete="off"
            placeholder="Buscar en el manual (por ejemplo: respaldo)"
            aria-label="Buscar en el manual"
            class="w-full bg-slate-800 border border-slate-700 rounded-lg pl-8 pr-9 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500 [&::-webkit-search-cancel-button]:hidden"
            @keydown.enter.prevent="onEnter"
          />
          <button
            v-if="query"
            @click="clearSearch"
            aria-label="Borrar la búsqueda"
            title="Borrar (Esc)"
            class="absolute right-1 top-1/2 -translate-y-1/2 p-1.5 rounded text-slate-400 hover:text-white transition"
          >
            <X class="w-4 h-4" />
          </button>
        </div>
        <button
          v-if="searching && reading"
          @click="showResults"
          class="mt-1.5 flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300 py-1 transition"
        >
          <ArrowLeft class="w-3.5 h-3.5" />
          Volver a los resultados ({{ results.length }})
        </button>
      </div>

      <!-- Resultados de la búsqueda, por apartado -->
      <div v-if="searching && !reading" class="flex-1 overflow-y-auto px-4 sm:px-6 py-3">
        <p class="text-xs text-slate-500 mb-2" aria-live="polite">{{ summary }}</p>
        <ul class="space-y-1.5">
          <li v-for="r in results" :key="r.id">
            <button
              @click="openResult(r)"
              class="w-full text-left rounded-lg border border-slate-800 hover:border-sky-600 bg-slate-800/40 hover:bg-slate-800 px-3 py-2 transition"
            >
              <span class="block text-sm font-semibold text-slate-100">
                <template v-for="(t, i) in marked(r.titulo)" :key="i"><mark v-if="t.marca" class="manual-hit">{{ t.texto }}</mark><template v-else>{{ t.texto }}</template></template>
              </span>
              <span v-if="r.capitulo !== r.titulo" class="block text-[11px] text-sky-400">{{ r.capitulo }}</span>
              <span class="block text-xs text-slate-400 mt-0.5">
                <template v-for="(t, i) in marked(r.fragmento)" :key="i"><mark v-if="t.marca" class="manual-hit">{{ t.texto }}</mark><template v-else>{{ t.texto }}</template></template>
              </span>
            </button>
          </li>
        </ul>
      </div>

      <div
        v-show="!searching || reading"
        ref="bodyRef"
        class="manual-content flex-1 overflow-y-auto px-4 sm:px-6 py-4"
        @click="onClick"
        v-html="manualHtml"
      ></div>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { ArrowLeft, BookOpen, Download, ListTree, Search, X } from 'lucide-vue-next'
import { layout, openManual, closeManual } from '../services/layout'
import { dialogState } from '../services/dialog'
import { manualHtml } from '../services/manual'
import { apartados, buscar, terminos, resaltar } from '../services/buscarManual'
// Se genera con `npm run manual:pdf` desde el mismo texto que se ve acá
import pdfUrl from '../../docs/manual-de-usuario.pdf?url'

const bodyRef = ref(null)
const closeRef = ref(null)
const searchRef = ref(null)
let previousFocus = null

// Búsqueda: con texto escrito se ven los resultados; al elegir uno se vuelve al
// manual, con las coincidencias marcadas
const SECTIONS = apartados(manualHtml)
const query = ref('')
const reading = ref(false)
const searching = computed(() => query.value.trim().length > 1)
const results = computed(() => searching.value ? buscar(SECTIONS, query.value) : [])
const summary = computed(() => {
  const n = results.value.length
  if (!n) return 'No hay resultados. Probá con otra palabra.'
  const cuantos = n === 1 ? '1 apartado' : `${n} apartados`
  return results.value[0].parcial ? `Nada tiene todas las palabras. Con algunas: ${cuantos}` : cuantos
})
const marked = (text) => resaltar(text, terminos(query.value))

watch(query, () => {
  reading.value = false
  clearHits()
})

function clearSearch() {
  query.value = ''
  searchRef.value?.focus()
}

function showResults() {
  reading.value = false
  clearHits()
}

function onEscape() {
  if (query.value) clearSearch()
  else closeManual()
}

function onEnter() {
  if (!reading.value && results.value.length) openResult(results.value[0])
  // En el teléfono, esconder el teclado deja ver los resultados
  else searchRef.value?.blur()
}

/** El título del apartado y lo que le sigue, hasta el próximo título. */
function sectionElements(id) {
  const heading = bodyRef.value?.querySelector(`[id="${CSS.escape(id)}"]`)
  if (!heading) return []
  const elements = [heading]
  for (let el = heading.nextElementSibling; el && !/^H[23]$/.test(el.tagName); el = el.nextElementSibling) elements.push(el)
  return elements
}

function highlight(element, words) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const nodes = []
  while (walker.nextNode()) nodes.push(walker.currentNode)
  for (const node of nodes) {
    const parts = resaltar(node.textContent, words)
    if (!parts.some(p => p.marca)) continue
    node.replaceWith(...parts.map(p => {
      if (!p.marca) return document.createTextNode(p.texto)
      const mark = document.createElement('mark')
      mark.className = 'manual-hit'
      mark.textContent = p.texto
      return mark
    }))
  }
}

function clearHits() {
  for (const mark of bodyRef.value?.querySelectorAll('mark.manual-hit') ?? []) {
    const parent = mark.parentNode
    mark.replaceWith(mark.textContent)
    parent.normalize()
  }
}

async function openResult(result) {
  reading.value = true
  searchRef.value?.blur()
  await nextTick()
  clearHits()
  const words = terminos(query.value)
  const elements = sectionElements(result.id)
  if (!elements.length) return
  elements.forEach(el => highlight(el, words))
  // El bloque donde aparecen más palabras distintas; si no, el título
  const distinct = (el) => new Set([...el.querySelectorAll('mark.manual-hit')].map(m => m.textContent.toLowerCase())).size
  const [heading, ...rest] = elements
  let target = heading
  let best = distinct(heading)
  for (const el of rest.flatMap(e => /^(UL|OL|TABLE)$/.test(e.tagName) ? [...e.querySelectorAll('li, tr')] : [e])) {
    if (distinct(el) > best) {
      best = distinct(el)
      target = el
    }
  }
  target.scrollIntoView({ block: target === heading ? 'start' : 'center' })
}

watch(() => layout.manualOpen, async open => {
  if (open) {
    previousFocus = document.activeElement
    await nextTick()
    closeRef.value?.focus()
  } else {
    query.value = ''
    previousFocus?.focus?.()
    previousFocus = null
  }
})

function toTop() {
  if (query.value) {
    query.value = ''
    nextTick(() => bodyRef.value?.scrollTo({ top: 0 }))
    return
  }
  bodyRef.value?.scrollTo({ top: 0, behavior: 'smooth' })
}

// Los enlaces del índice navegan dentro del manual, sin cambiar la dirección
function onClick(e) {
  const a = e.target.closest('a')
  const href = a?.getAttribute('href')
  if (!href?.startsWith('#')) return
  e.preventDefault()
  const target = document.getElementById(decodeURIComponent(href.slice(1)))
  if (target && bodyRef.value?.contains(target)) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

// F1 abre o cierra el manual desde cualquier parte de la app
function onKeyDown(e) {
  if (e.key !== 'F1') return
  e.preventDefault()
  if (dialogState.open) return
  if (layout.manualOpen) closeManual()
  else openManual()
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))
</script>
