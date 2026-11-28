/**
 * Búsqueda dentro del manual: sin distinguir mayúsculas ni acentos, y por
 * apartado (cada título de capítulo o subtítulo). Módulo puro.
 */

// Palabras que no ayudan a encontrar nada si vienen con otras
const VACIAS = new Set(['a', 'al', 'como', 'con', 'de', 'del', 'el', 'en', 'es', 'la', 'las', 'lo', 'los', 'mi', 'no', 'o', 'para', 'por', 'que', 'se', 'si', 'un', 'una', 'y',
  // Del modo de preguntar: "cómo hago…", "dónde puedo…"
  'cual', 'cuando', 'donde', 'hace', 'hacer', 'hago', 'puede', 'puedo', 'quiero', 'sirve'])
const LARGO_FRAGMENTO = 150

/**
 * Minúsculas y sin acentos, carácter por carácter: el resultado tiene el mismo
 * largo que el original, así las posiciones sirven para los dos.
 */
export function plegar(texto) {
  let salida = ''
  for (let i = 0; i < texto.length; i++) salida += texto[i].normalize('NFD')[0].toLowerCase()[0]
  return salida
}

/** Palabras a buscar, ya plegadas y sin plural simple ("respaldos" → "respaldo"). */
export function terminos(consulta) {
  const palabras = plegar(consulta).split(/[^\p{L}\p{N}.,]+/u).map(p => p.replace(/^[.,]+|[.,]+$/g, '')).filter(Boolean)
  const utiles = palabras.filter(p => p.length > 1 && !VACIAS.has(p))
  return [...new Set((utiles.length ? utiles : palabras).map(p => p.length > 3 ? p.replace(/s$/, '') : p))]
}

const ENTIDADES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" }
const textoPlano = (html) => html
  // El fin de un bloque separa palabras; las etiquetas en medio de una, no
  .replace(/<\/(p|li|tr|td|th|h\d|blockquote|ul|ol|table)>|<br\s*\/?>/g, ' ')
  .replace(/<[^>]*>/g, '')
  .replace(/&(amp|lt|gt|quot|#39);/g, e => ENTIDADES[e])
  .replace(/\s+/g, ' ')
  .trim()

/**
 * Apartados del manual a partir de su HTML.
 * @returns [{ id, titulo, capitulo, texto }]
 */
export function apartados(html) {
  const partes = html.split(/(?=<h[23] id=")/)
  const lista = []
  let capitulo = ''
  for (const parte of partes) {
    const m = parte.match(/^<h([23]) id="([^"]*)">([\s\S]*?)<\/h\1>/)
    if (!m) continue
    const titulo = textoPlano(m[3])
    if (m[1] === '2') capitulo = titulo
    // El índice repite los títulos: solo ensuciaría los resultados
    if (capitulo === 'Índice') continue
    lista.push({ id: m[2], titulo, capitulo, texto: textoPlano(parte.slice(m[0].length)) })
  }
  return lista
}

const contar = (texto, termino) => texto.split(termino).length - 1

function fragmento(texto, plegado, buscados) {
  const posiciones = buscados.map(t => plegado.indexOf(t)).filter(i => i >= 0)
  if (!posiciones.length) return texto.length > LARGO_FRAGMENTO ? texto.slice(0, LARGO_FRAGMENTO).trimEnd() + '…' : texto
  const desde = Math.max(0, Math.min(...posiciones) - 50)
  const inicio = desde === 0 ? 0 : texto.indexOf(' ', desde) + 1
  const corte = texto.slice(inicio, inicio + LARGO_FRAGMENTO).trimEnd()
  return (inicio > 0 ? '…' : '') + corte + (inicio + LARGO_FRAGMENTO < texto.length ? '…' : '')
}

/**
 * Apartados que contienen todas las palabras, primero los que las tienen en el
 * título y después los que más las repiten. Si ninguno las tiene todas, los que
 * tienen alguna, marcados con `parcial`.
 */
export function buscar(lista, consulta) {
  const buscados = terminos(consulta)
  if (!buscados.length || buscados.every(t => t.length < 2)) return []
  const puntuados = lista
    .map((a, orden) => {
      const titulo = plegar(`${a.titulo} ${a.capitulo}`)
      const texto = plegar(a.texto)
      const halladas = buscados.filter(t => titulo.includes(t) || texto.includes(t)).length
      if (!halladas) return null
      const enTitulo = buscados.filter(t => plegar(a.titulo).includes(t)).length
      const veces = buscados.reduce((n, t) => n + contar(texto, t), 0)
      // Un capítulo alcanzado solo por su nombre ya figura con su propio título
      if (!enTitulo && !veces) return null
      const puntaje = halladas * 1000 + enTitulo * 100 + Math.min(veces, 20)
      return { ...a, orden, halladas, puntaje, fragmento: fragmento(a.texto, texto, buscados) }
    })
    .filter(Boolean)
    .sort((a, b) => b.puntaje - a.puntaje || a.orden - b.orden)
  const completos = puntuados.filter(r => r.halladas === buscados.length)
  const elegidos = completos.length ? completos : puntuados.slice(0, 10)
  return elegidos.map(r => ({ ...r, parcial: !completos.length }))
}

/** Parte un texto en tramos, marcando los que coinciden, para resaltarlos. */
export function resaltar(texto, buscados) {
  const plegado = plegar(texto)
  const marcado = new Array(texto.length).fill(false)
  for (const t of buscados) {
    for (let i = plegado.indexOf(t); i >= 0 && t; i = plegado.indexOf(t, i + t.length)) marcado.fill(true, i, i + t.length)
  }
  const tramos = []
  for (let i = 0; i < texto.length; i++) {
    const ultimo = tramos.at(-1)
    if (ultimo && ultimo.marca === marcado[i]) ultimo.texto += texto[i]
    else tramos.push({ texto: texto[i], marca: marcado[i] })
  }
  return tramos
}
