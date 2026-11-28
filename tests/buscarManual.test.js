import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Marked } from 'marked'
import { slug } from '../src/services/slug.js'
import { plegar, terminos, apartados, buscar, resaltar } from '../src/services/buscarManual.js'

// El mismo manual y las mismas anclas que en la app
const marked = new Marked({
  renderer: {
    heading({ tokens, depth, text }) {
      return `<h${depth} id="${slug(text)}">${this.parser.parseInline(tokens)}</h${depth}>\n`
    }
  }
})
const html = marked.parse(readFileSync(new URL('../docs/06-manual-de-usuario.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n'))
const lista = apartados(html)
const titulos = (consulta) => buscar(lista, consulta).map(r => r.titulo)

test('buscador: ignora mayúsculas y acentos sin mover las posiciones', () => {
  assert.equal(plegar('Cámara ÑANDÚ ⚠ m³'), 'camara nandu ⚠ m³')
  assert.equal(plegar('Cámara ÑANDÚ ⚠ m³').length, 'Cámara ÑANDÚ ⚠ m³'.length)
})

test('buscador: descarta palabras vacías y plurales simples', () => {
  assert.deepEqual(terminos('¿Cómo hago los respaldos?'), ['respaldo'])
  assert.deepEqual(terminos('de la'), ['de', 'la'])
  assert.deepEqual(terminos('  '), [])
})

test('buscador: separa el manual en apartados, sin el índice', () => {
  assert.ok(lista.length > 40)
  assert.ok(lista.every(a => a.titulo && a.capitulo && a.id))
  assert.ok(!lista.some(a => a.capitulo === 'Índice'))
  assert.ok(lista.every(a => !/<[a-z]/.test(a.texto)), 'quedaron etiquetas')
  assert.equal(new Set(lista.map(a => a.id)).size, lista.length, 'anclas repetidas')
})

test('buscador: encuentra temas puntuales', () => {
  assert.equal(titulos('tabla de calibración')[0], 'Tabla de calibración para imprimir')
  assert.equal(titulos('nivel de carga')[0], 'Nivel de carga: pozo lleno en parte')
  assert.equal(titulos('espejo')[0], 'Espejo')
  assert.ok(titulos('exportar respaldo').includes('Exportar un respaldo'))
  assert.ok(titulos('camara').some(t => t.includes('cámara')))
  assert.ok(titulos('mantenimiento').includes('13. Problemas frecuentes'))
})

test('buscador: entiende preguntas escritas como se hablan', () => {
  assert.ok(titulos('¿Cómo hago un respaldo?').includes('Exportar un respaldo'))
  assert.equal(titulos('dónde puedo ver el nivel de carga')[0], 'Nivel de carga: pozo lleno en parte')
  assert.ok(buscar(lista, 'exportar un respaldo').every(r => !r.parcial))
})

test('buscador: si ningún apartado tiene todas las palabras, avisa que es parcial', () => {
  const resultados = buscar(lista, 'espejo xilofón')
  assert.equal(resultados[0].titulo, 'Espejo')
  assert.ok(resultados.length <= 10 && resultados.every(r => r.parcial))
})

test('buscador: no inventa resultados', () => {
  assert.deepEqual(titulos('xilofón'), [])
  assert.deepEqual(titulos(''), [])
  assert.deepEqual(titulos('a'), [])
})

test('buscador: cada resultado trae un fragmento donde se ve la palabra', () => {
  const [primero] = buscar(lista, 'pantoques')
  assert.match(plegar(primero.fragmento), /pantoque/)
  assert.ok(primero.fragmento.length <= 160)
})

test('buscador: resalta las coincidencias conservando el texto', () => {
  const tramos = resaltar('La Cámara del pozo', ['camara', 'pozo'])
  assert.equal(tramos.map(t => t.texto).join(''), 'La Cámara del pozo')
  assert.deepEqual(tramos.filter(t => t.marca).map(t => t.texto), ['Cámara', 'pozo'])
})
