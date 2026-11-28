<template>
  <!--
    Control vertical propio: el range nativo vertical no se comporta igual en
    todos los navegadores. Arriba es más carga.
  -->
  <div
    ref="trackRef"
    role="slider"
    tabindex="0"
    aria-orientation="vertical"
    aria-label="Nivel de carga"
    aria-valuemin="0"
    :aria-valuemax="Number(max.toFixed(2))"
    :aria-valuenow="Number(modelValue.toFixed(2))"
    :aria-valuetext="valueText"
    class="relative w-11 shrink-0 cursor-ns-resize touch-none select-none rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
    @pointerdown="onDown"
    @pointermove="onMove"
    @keydown="onKey"
  >
    <div class="absolute inset-y-0 left-1/2 -translate-x-1/2 w-4 rounded-full bg-slate-800 border border-slate-700 overflow-hidden">
      <div class="absolute inset-x-0 bottom-0 bg-teal-500/70" :style="{ height: percent + '%' }"></div>
    </div>
    <div
      class="absolute left-1/2 -translate-x-1/2 translate-y-1/2 w-9 h-4 rounded-md bg-teal-300 border border-white/70 shadow-lg pointer-events-none"
      :style="{ bottom: percent + '%' }"
    ></div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  modelValue: { type: Number, required: true },
  max: { type: Number, required: true },
  step: { type: Number, default: 0.01 },
  valueText: { type: String, default: undefined }
})
const emit = defineEmits(['update:modelValue'])

const trackRef = ref(null)
const percent = computed(() => props.max > 0 ? Math.min(100, Math.max(0, props.modelValue / props.max * 100)) : 0)

function set(value) {
  const v = Math.round(value / props.step) * props.step
  // Los extremos se pueden alcanzar aunque no caigan en un paso exacto
  const end = value >= props.max ? props.max : value <= 0 ? 0 : v
  emit('update:modelValue', Math.min(props.max, Math.max(0, end)))
}

function fromPointer(event) {
  const r = trackRef.value.getBoundingClientRect()
  set((r.bottom - event.clientY) / r.height * props.max)
}

function onDown(event) {
  if (event.button !== 0) return
  event.preventDefault()
  trackRef.value.focus()
  trackRef.value.setPointerCapture(event.pointerId)
  fromPointer(event)
}

function onMove(event) {
  if (trackRef.value.hasPointerCapture(event.pointerId)) fromPointer(event)
}

const KEYS = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05, PageUp: 0.25, PageDown: -0.25 }

function onKey(event) {
  let value
  if (event.key in KEYS) value = props.modelValue + KEYS[event.key]
  else if (event.key === 'Home') value = 0
  else if (event.key === 'End') value = props.max
  else return
  event.preventDefault()
  event.stopPropagation()
  set(value)
}
</script>
