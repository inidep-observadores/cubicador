/**
 * Activa o desactiva el modo mantenimiento (public/estado.json).
 *
 *   npm run mantenimiento                      muestra el estado
 *   npm run mantenimiento -- activar "texto"   con ese mensaje (o el habitual)
 *   npm run mantenimiento -- desactivar
 *
 * El cambio llega a los usuarios recién al publicarlo (commit y push).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { leerEstado, textoEstado } from '../src/services/estadoApp.js'

const ARCHIVO = fileURLToPath(new URL('../public/estado.json', import.meta.url))
const [accion, ...resto] = process.argv.slice(2)

if (accion === 'activar' || accion === 'desactivar') {
  writeFileSync(ARCHIVO, textoEstado(accion === 'activar', resto.join(' ')))
} else if (accion) {
  console.error(`No entiendo "${accion}". Usá: activar "mensaje", desactivar, o nada para ver el estado.`)
  process.exit(1)
}

const estado = leerEstado(JSON.parse(readFileSync(ARCHIVO, 'utf8')))
if (!estado) {
  console.error('public/estado.json no tiene el formato esperado.')
  process.exit(1)
}
console.log(estado.activo ? `EN MANTENIMIENTO\nMensaje: ${estado.mensaje}` : 'La app está ACTIVA.')
if (accion) console.log('\nFalta publicarlo: commit de public/estado.json y push.')
