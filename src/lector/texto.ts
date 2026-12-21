/** Utilidades de texto en español. */

export function sinTildes(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** minúsculas, sin tildes, espacios colapsados */
export function normalizar(s: string): string {
  return sinTildes(s).toLowerCase().replace(/\s+/g, ' ').trim();
}

export function palabras(s: string): string[] {
  return s.split(/\s+/).map((w) => w.trim()).filter((w) => /[\p{L}\p{N}]/u.test(w));
}

export function contarPalabras(s: string): number {
  return palabras(s).length;
}

export function primerasPalabras(s: string, n = 8): string {
  const p = s.replace(/\s+/g, ' ').trim().split(' ');
  return p.slice(0, n).join(' ') + (p.length > n ? '…' : '');
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

export function similitud(a: string, b: string): number {
  const mx = Math.max(a.length, b.length);
  return mx === 0 ? 1 : 1 - levenshtein(a, b) / mx;
}

const CONECTORES = new Set([
  'de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'o', 'u', 'en', 'a', 'al', 'con', 'por', 'para', 'sin', 'sobre',
  'entre', 'un', 'una', 'su', 'sus', 'que', 'se', 'como', 'bajo', 'ante', 'desde', 'hacia', 'the', 'of', 'and', 'in', 'for',
]);

export type CasoTitulo = 'oracion' | 'mayusculas' | 'titulo';

/**
 * Clasifica un título: "oracion" (solo la primera en mayúscula; se toleran siglas y nombres propios aislados),
 * "mayusculas" (todo en mayúsculas) o "titulo" (Title Case: la mayoría de las palabras significativas capitalizadas).
 */
export function clasificarMayusculas(texto: string, forzarMayusculas = false): CasoTitulo {
  const limpio = texto.replace(/^[\d.\s]+/, '').replace(/^cap[ií]tulo\s+[ivxlc\d]+[.:\s-]*/i, '');
  const letras = limpio.replace(/[^\p{L}]/gu, '');
  if (letras.length >= 4 && (forzarMayusculas || letras === letras.toUpperCase())) return 'mayusculas';
  const pal = palabras(limpio).slice(1).filter((w) => {
    const n = sinTildes(w).toLowerCase().replace(/[^a-z]/g, '');
    return n.length > 3 && !CONECTORES.has(n);
  });
  if (pal.length < 2) return 'oracion';
  const cap = pal.filter((w) => /^[\p{Lu}]/u.test(w.replace(/^[^\p{L}]+/u, '')) && !/^[\p{Lu}]{2,}$/u.test(w.replace(/[^\p{L}]/gu, ''))).length;
  // En formato «Título» también la última palabra de contenido lleva mayúscula: «Regulación de la Unión Europea para cacao» no lo es
  const ultima = pal[pal.length - 1].replace(/^[^\p{L}]+/u, '');
  return cap / pal.length >= 0.6 && cap >= 2 && /^[\p{Lu}]/u.test(ultima) ? 'titulo' : 'oracion';
}
