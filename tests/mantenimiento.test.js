import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { leerEstado, textoEstado, MENSAJE_POR_DEFECTO } from '../src/services/estadoApp.js'

const raiz = (ruta) => readFileSync(new URL('../' + ruta, import.meta.url), 'utf8')

test('mantenimiento: lee el estado y completa el mensaje', () => {
  assert.deepEqual(leerEstado({ mantenimiento: true, mensaje: '  Volvemos el lunes.  ' }),
    { activo: true, mensaje: 'Volvemos el lunes.' })
  assert.deepEqual(leerEstado({ mantenimiento: true }), { activo: true, mensaje: MENSAJE_POR_DEFECTO })
  assert.equal(leerEstado({ mantenimiento: false, mensaje: '' }).activo, false)
})

test('mantenimiento: un archivo mal escrito no cambia nada', () => {
  for (const data of [null, undefined, {}, [], 'true', { mantenimiento: 'true' }, { mantenimiento: 1 }]) {
    assert.equal(leerEstado(data), null, JSON.stringify(data))
  }
})

test('mantenimiento: lo que escribe el comando se puede volver a leer', () => {
  const activo = JSON.parse(textoEstado(true, 'Línea "uno"\nlínea dos'))
  assert.deepEqual(leerEstado(activo), { activo: true, mensaje: 'Línea "uno"\nlínea dos' })
  assert.equal(JSON.parse(textoEstado(true)).mensaje, MENSAJE_POR_DEFECTO)
  assert.deepEqual(JSON.parse(textoEstado(false, 'se ignora')), { mantenimiento: false, mensaje: '' })
})

test('mantenimiento: el archivo publicado es válido', () => {
  // Se puede editar a mano: que un error de sintaxis no llegue al servidor
  assert.notEqual(leerEstado(JSON.parse(raiz('public/estado.json'))), null)
})

test('mantenimiento: el archivo no se guarda en caché', () => {
  assert.match(raiz('netlify.toml'), /for = "\/estado\.json"[\s\S]*Cache-Control = "no-store"/)
  // Tampoco lo debe precargar el service worker
  assert.doesNotMatch(raiz('vite.config.js'), /globPatterns:.*json/)
})
