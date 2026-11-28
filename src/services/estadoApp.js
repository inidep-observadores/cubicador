/**
 * Formato de public/estado.json, que permite poner la app en mantenimiento.
 * Módulo puro: lo usan la app, el comando `npm run mantenimiento` y las pruebas.
 */

export const MENSAJE_POR_DEFECTO = 'Esta app se encuentra en mantenimiento. Regrese más tarde, por favor.'
const LARGO_MAXIMO = 600

/**
 * Lee el contenido del archivo. Devuelve null si no se entiende, para que un
 * error al editarlo no bloquee (ni desbloquee) a nadie.
 */
export function leerEstado(data) {
  if (!data || typeof data.mantenimiento !== 'boolean') return null
  const mensaje = typeof data.mensaje === 'string' ? data.mensaje.trim().slice(0, LARGO_MAXIMO) : ''
  return { activo: data.mantenimiento, mensaje: mensaje || MENSAJE_POR_DEFECTO }
}

/** El contenido del archivo, con el formato con que se guarda. */
export function textoEstado(activo, mensaje = '') {
  const data = { mantenimiento: activo, mensaje: activo ? (mensaje.trim() || MENSAJE_POR_DEFECTO) : '' }
  return JSON.stringify(data, null, 2) + '\n'
}
