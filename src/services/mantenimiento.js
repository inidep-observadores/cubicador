/**
 * Modo mantenimiento: la app consulta estado.json en el servidor al abrir, al
 * volver a ella, al reconectar y cada pocos minutos.
 *
 * Sin conexión vale lo último que se vio: quien ya vio el aviso sigue sin entrar
 * hasta conectarse, y quien nunca lo vio sigue trabajando. La consulta nunca
 * demora la apertura.
 */
import { reactive } from 'vue'
import { leerEstado, MENSAJE_POR_DEFECTO } from './estadoApp.js'

const KEY = 'cubicacion_mantenimiento'
const CHECK_EVERY_MS = 5 * 60 * 1000
const TIMEOUT_MS = 8000
const RETRY_MS = 4000

function recordado() {
  try {
    return leerEstado(JSON.parse(localStorage.getItem(KEY)))
  } catch {
    return null
  }
}

const inicial = recordado()

export const mantenimiento = reactive({
  visible: inicial?.activo ?? false,
  mensaje: inicial?.mensaje ?? MENSAJE_POR_DEFECTO
})

let options = null
let pendiente = false // hay que mostrar el aviso apenas la app quede en reposo
let consulta = null
let reintento = null

function recordar(estado) {
  try {
    if (estado.activo) localStorage.setItem(KEY, JSON.stringify({ mantenimiento: true, mensaje: estado.mensaje }))
    else localStorage.removeItem(KEY)
  } catch {
    // sin almacenamiento: el aviso vale mientras la app esté abierta
  }
}

function isUserTyping() {
  const el = document.activeElement
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
}

/** Muestra el aviso sin cortar una edición a medias y con lo pendiente guardado. */
async function bloquear() {
  clearTimeout(reintento)
  if (!pendiente || mantenimiento.visible) return
  const oculta = document.visibilityState === 'hidden'
  if (!oculta && (!options.isIdle() || isUserTyping())) {
    reintento = setTimeout(bloquear, RETRY_MS)
    return
  }
  try {
    await options.beforeBlock()
  } catch (err) {
    console.warn('No se pudo guardar antes de mostrar el aviso; se reintenta.', err)
    reintento = setTimeout(bloquear, RETRY_MS)
    return
  }
  if (pendiente) mantenimiento.visible = true
}

async function leerDelServidor() {
  try {
    const respuesta = await fetch(`${import.meta.env.BASE_URL}estado.json?t=${Date.now()}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS)
    })
    return respuesta.ok ? leerEstado(await respuesta.json()) : null
  } catch {
    return null // sin conexión, servidor caído o archivo ilegible
  }
}

/**
 * Consulta el servidor y aplica lo que diga. Devuelve el estado leído, o null
 * si no se pudo saber (en ese caso no cambia nada).
 */
export function comprobarEstado() {
  consulta ??= leerDelServidor().then(estado => {
    if (estado) {
      recordar(estado)
      mantenimiento.mensaje = estado.mensaje
      pendiente = estado.activo
      if (estado.activo) bloquear()
      else mantenimiento.visible = false
    }
    return estado
  }).finally(() => { consulta = null })
  return consulta
}

/**
 * @param {{ isIdle: () => boolean, beforeBlock: () => Promise<void> }} opts
 */
export function setupMantenimiento(opts) {
  options = opts
  pendiente = mantenimiento.visible
  comprobarEstado()
  setInterval(comprobarEstado, CHECK_EVERY_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') comprobarEstado()
    else bloquear()
  })
  window.addEventListener('online', comprobarEstado)
}
