import { normalizar } from '../lector/texto';

export interface Cita {
  /** primer autor normalizado (sin tildes, minúsculas) */
  clave: string;
  /** año como texto: "2020", "s.f.", "en prensa" */
  anio: string;
  sufijo: string;
  original: string;
}

export interface EntradaRef {
  texto: string;
  /** texto previo al año, normalizado (autores) */
  autoresNorm: string;
  anio: string | null;
  sufijo: string;
}

const ANIO = String.raw`((?:19|20)\d\d)([a-z])?|s\.\s?f\.|n\.\s?d\.|en prensa`;
const RE_PARTE = new RegExp(String.raw`^([A-ZÁÉÍÓÚÑ].*?),?\s*(?:${ANIO})(?![\p{L}\d])`, 'u');
const RE_NARRATIVA = new RegExp(
  String.raw`((?:[A-ZÁÉÍÓÚÑ][\p{L}'’\-]*)(?:\s+(?:(?:y|e|&|de|del|la|las|los|van|von|der)\s+)+[A-ZÁÉÍÓÚÑ][\p{L}'’\-]*|\s+et al\.?)*)\s*\((?:(?:19|20)\d\d[a-z]?|s\.\s?f\.|en prensa)(?:[,;][^)]*)?\)`,
  'gu',
);
const RE_ANIO_SUELTO = new RegExp(String.raw`(?:(?:19|20)\d\d[a-z]?|s\.\s?f\.|n\.\s?d\.|en prensa)`);
const PREFIJOS = /^(?:ver|v[eé]ase|cf\.|p\.\s?ej\.,?|por ejemplo,?|e\.g\.,?|v\.\s?gr\.,?|tambi[eé]n|seg[uú]n)\s+/i;

/** Primer autor de un bloque "Pérez y López", "Pérez et al.", "Pérez, López y Díaz", "Organización X [OMS]" */
export function primerAutor(bloque: string): string {
  let b = bloque.replace(/\[[^\]]*\]/g, '').trim();
  b = b.split(/\s+(?:y|e|&|and)\s+|,|\s+et al\.?/i)[0];
  return normalizar(b.replace(/[.\s]+$/, ''));
}

function partirAnio(a: string): { anio: string; sufijo: string } {
  const m = /^((?:19|20)\d\d)([a-z])?$/.exec(a);
  if (m) return { anio: m[1], sufijo: m[2] ?? '' };
  const v = a.toLowerCase().replace(/\s+/g, ' ').replace(/^(s|n)\.\s?(f|d)\.$/, 's.f.');
  return { anio: v, sufijo: '' };
}

export function extraerCitas(texto: string): Cita[] {
  const citas: Cita[] = [];
  // Citas entre paréntesis
  const reGrupo = /\(([^()]*)\)/g;
  let g: RegExpExecArray | null;
  while ((g = reGrupo.exec(texto))) {
    const contenido = g[1];
    if (!RE_ANIO_SUELTO.test(contenido)) continue;
    for (let parte of contenido.split(';')) {
      parte = parte.trim().replace(PREFIJOS, '');
      const m = RE_PARTE.exec(parte);
      if (!m) continue;
      const anioTxt = m[2] ? m[2] + (m[3] ?? '') : /s\.\s?f\.|n\.\s?d\./i.test(parte) ? 's.f.' : 'en prensa';
      const { anio, sufijo } = partirAnio(anioTxt);
      const clave = primerAutor(m[1]);
      if (clave.length < 2) continue;
      citas.push({ clave, anio, sufijo, original: parte });
    }
  }
  // Citas narrativas: Autor (2020)
  RE_NARRATIVA.lastIndex = 0;
  let n: RegExpExecArray | null;
  while ((n = RE_NARRATIVA.exec(texto))) {
    const resto = n[0].slice(n[1].length);
    const am = new RegExp(ANIO, 'i').exec(resto);
    if (!am) continue;
    const anioTxt = am[1] ? am[1] + (am[2] ?? '') : /s\.\s?f\./i.test(am[0]) ? 's.f.' : 'en prensa';
    const { anio, sufijo } = partirAnio(anioTxt);
    citas.push({ clave: primerAutor(n[1]), anio, sufijo, original: n[0] });
  }
  return citas;
}

export function analizarEntrada(texto: string): EntradaRef {
  const t = texto.replace(/\s+/g, ' ').trim();
  const reParen = new RegExp(String.raw`\((?:${ANIO})\)`, 'i');
  const m = reParen.exec(t);
  let anio: string | null = null; let sufijo = ''; let antes = t;
  if (m) {
    const { anio: a, sufijo: s } = partirAnio((m[1] ? m[1] + (m[2] ?? '') : m[0].replace(/[()]/g, '')).toLowerCase());
    anio = a; sufijo = s; antes = t.slice(0, m.index);
  } else {
    const m2 = /\b((?:19|20)\d\d)([a-z])?\b/.exec(t);
    if (m2) { anio = m2[1]; sufijo = m2[2] ?? ''; antes = t.slice(0, m2.index); }
  }
  return { texto: t, autoresNorm: normalizar(antes.replace(/\[[^\]]*\]/g, '')).replace(/[\s.,(]+$/, ''), anio, sufijo };
}

/** ¿La cita corresponde a la entrada? (primer autor como prefijo de los autores + mismo año) */
export function citaCoincide(c: Cita, e: EntradaRef): boolean {
  if (!e.anio || c.anio !== e.anio) return false;
  if (c.sufijo && e.sufijo && c.sufijo !== e.sufijo) return false;
  const a = e.autoresNorm;
  if (a === c.clave) return true;
  if (a.startsWith(c.clave)) {
    const sig = a[c.clave.length];
    return sig === undefined || !/[a-z0-9]/.test(sig);
  }
  return false;
}
