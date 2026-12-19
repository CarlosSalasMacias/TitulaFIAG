import { contarPalabras, normalizar, primerasPalabras } from '../lector/texto';
import type { Parrafo } from '../lector/tipos';
import { principal, ubicacion, type Contexto } from './contexto';
import type { Hallazgo, Verificacion } from './tipos';
import { hallazgo, verificacion } from './util';

const CAT = 'Contenido' as const;

const NO_VERBOS = new Set(['lugar', 'taller', 'mujer', 'primer', 'tercer', 'cualquier', 'militar', 'popular', 'regular', 'particular', 'similar', 'familiar']);
const RE_INF = /^[a-zñ]{3,}(ar|er|ir)(se|me|te|lo|la|le|los|las|les|nos|os)*$/;

export function esInfinitivo(frase: string): { ok: boolean; palabra: string } {
  const limpio = frase.replace(/^[\s•·\-–—*]+/, '').replace(/^(?:\d+|[a-zA-Z])[.)]\s*/, '').replace(/^["“«(]+/, '').trim();
  const palabra = limpio.split(/\s+/)[0] ?? '';
  const n = normalizar(palabra).replace(/[^a-zñ]/g, '');
  return { ok: RE_INF.test(n) && !NO_VERBOS.has(n), palabra };
}

interface Objetivos { general: { texto: string; p: Parrafo }[]; especificos: { texto: string; p: Parrafo }[]; sinRotulos: { texto: string; p: Parrafo }[] }

export function extraerObjetivos(ps: Parrafo[]): Objetivos {
  const o: Objetivos = { general: [], especificos: [], sinRotulos: [] };
  let modo: 'ninguno' | 'general' | 'especificos' = 'ninguno';
  for (const p of ps) {
    if (p.enTabla) continue;
    const t = p.texto.replace(/\s+/g, ' ').trim();
    if (!t) continue;
    const mg = /^objetivo\s+general\s*[:.\-–—]*\s*(.*)$/i.exec(t);
    const me = /^objetivos?\s+espec[ií]ficos?\s*[:.\-–—]*\s*(.*)$/i.exec(t);
    if (mg) { modo = 'general'; if (mg[1]) { o.general.push({ texto: mg[1], p }); modo = 'ninguno'; } continue; }
    if (me) { modo = 'especificos'; if (me[1]) o.especificos.push({ texto: me[1], p }); continue; }
    if (modo === 'general') { o.general.push({ texto: t, p }); modo = 'ninguno'; }
    else if (modo === 'especificos') o.especificos.push({ texto: t, p });
    else if (contarPalabras(t) >= 3) o.sinRotulos.push({ texto: t, p });
  }
  return o;
}

export function reglasContenido(ctx: Contexto): Verificacion[] {
  const pf = ctx.perfil;
  const norma = pf.normas.contenido ?? pf.normas.estructura;
  const res: Verificacion[] = [];
  const c = pf.contenido;

  if (c.objetivos) {
    // En el artículo los objetivos van dentro de la Introducción; en el proyecto y el informe, en «Objetivos».
    const sec = principal(ctx, 'objetivos') ?? (pf.modalidad === 'articulo' ? principal(ctx, 'introduccion') : null);
    const titulo = 'Objetivos redactados con verbo en infinitivo';
    if (!sec) res.push(verificacion('contenido.objetivos', CAT, titulo, norma, [], { noEvaluable: true, detalle: 'No se encontró la sección de objetivos.' }));
    else {
      const o = extraerObjetivos([sec.titulo.parrafo, ...sec.contenido]); // el título puede ser «Objetivo general»
      const hs: Hallazgo[] = [];
      const enArticulo = pf.modalidad === 'articulo' && sec.def.id === 'introduccion';
      const items = [...o.general.map((x) => ({ ...x, tipo: 'general' })), ...o.especificos.map((x) => ({ ...x, tipo: 'específico' }))];
      if (!enArticulo) {
        if (!o.general.length && !o.especificos.length && !o.sinRotulos.length) {
          hs.push(hallazgo('contenido.objetivos', 'importante', 'No se identifican el objetivo general ni los objetivos específicos en la sección de objetivos.', norma,
            'Escriba «Objetivo general» y «Objetivos específicos» como rótulos, cada uno seguido de su redacción con verbo en infinitivo.', { ubicacion: ubicacion(ctx, sec.titulo.parrafo) }));
        } else {
          if (!o.general.length) hs.push(hallazgo('contenido.objetivos', 'importante', 'No se identifica el «Objetivo general» (debe encabezarse con ese rótulo).', norma,
            'Agregue el rótulo «Objetivo general:» seguido del objetivo, redactado con verbo en infinitivo.', { ubicacion: ubicacion(ctx, sec.titulo.parrafo) }));
          if (!o.especificos.length) hs.push(hallazgo('contenido.objetivos', 'importante', 'No se identifican los «Objetivos específicos» (deben encabezarse con ese rótulo).', norma,
            'Agregue el rótulo «Objetivos específicos:» seguido de la lista de objetivos, cada uno con verbo en infinitivo.', { ubicacion: ubicacion(ctx, sec.titulo.parrafo) }));
          if (!o.general.length && !o.especificos.length) items.push(...o.sinRotulos.map((x) => ({ ...x, tipo: 'sin rótulo' })));
        }
      }
      for (const it of items) {
        const r = esInfinitivo(it.texto);
        if (!r.ok) hs.push(hallazgo('contenido.objetivos', 'importante',
          `El objetivo ${it.tipo} no inicia con verbo en infinitivo: empieza con «${r.palabra}».`, norma,
          'Redacte el objetivo iniciando con un verbo en infinitivo (-ar, -er, -ir): por ejemplo «Evaluar…», «Determinar…», «Analizar…» en lugar de «Evaluación de…» o «Determinación de…».',
          { ubicacion: `${sec.def.nombre} · «${primerasPalabras(it.texto, 8)}»` }));
      }
      res.push(verificacion('contenido.objetivos', CAT, titulo, norma, hs));
    }
  }

  if (c.resumen) {
    const rs = principal(ctx, 'resumen');
    const normaR = pf.normas.contenido ?? norma;
    const reClave = /^\s*palabras?\s+clave\s*[:.\-–—]?\s*(.*)$/i;
    if (!rs) {
      for (const [id, t] of [['contenido.resumen_palabras', `Resumen de máximo ${c.resumen.maxPalabras} palabras`], ['contenido.palabras_clave', `Exactamente ${c.resumen.palabrasClave} palabras clave`], ['contenido.palabras_clave_titulo', 'Palabras clave que no estén en el título']] as const) {
        res.push(verificacion(id, CAT, t, normaR, [], { noEvaluable: true, detalle: 'No se encontró el Resumen.' }));
      }
    } else {
      const cuerpo = rs.contenido.filter((q) => !q.enTabla);
      const idxClave = cuerpo.findIndex((q) => reClave.test(q.texto.trim()));
      const prosa = cuerpo.filter((q, i) => i !== idxClave && !reClave.test(q.texto.trim()));
      const nPal = prosa.reduce((a, q) => a + contarPalabras(q.texto), 0);
      res.push(verificacion('contenido.resumen_palabras', CAT, `Resumen de máximo ${c.resumen.maxPalabras} palabras`, normaR, nPal > c.resumen.maxPalabras ? [hallazgo('contenido.resumen_palabras', 'importante',
        `El resumen tiene ${nPal} palabras y el máximo es ${c.resumen.maxPalabras}.`, normaR, 'Sintetice el resumen: objetivo, método, resultados principales y conclusión en un solo bloque.', { ubicacion: ubicacion(ctx, rs.titulo.parrafo) })] : [], { detalle: `${nPal} palabras` }));

      const m = idxClave >= 0 ? reClave.exec(cuerpo[idxClave].texto.trim()) : null;
      let lista = m ? m[1] : '';
      if (m && !lista.trim() && cuerpo[idxClave + 1]) lista = cuerpo[idxClave + 1].texto;
      const claves = lista.split(/[,;·]/).map((k) => k.replace(/[.\s]+$/, '').trim()).filter(Boolean);
      const hsK: Hallazgo[] = [];
      if (idxClave < 0) hsK.push(hallazgo('contenido.palabras_clave', 'importante', 'No se encontró la línea «Palabras clave:» en el resumen.', normaR,
        `Agregue al final del resumen la línea «Palabras clave:» con exactamente ${c.resumen.palabrasClave} palabras separadas por comas.`, { ubicacion: ubicacion(ctx, rs.titulo.parrafo) }));
      else if (claves.length !== c.resumen.palabrasClave) hsK.push(hallazgo('contenido.palabras_clave', 'importante',
        `Hay ${claves.length} palabras clave y se exigen exactamente ${c.resumen.palabrasClave}.`, normaR, `Deje exactamente ${c.resumen.palabrasClave} palabras clave, separadas por comas.`, { ubicacion: ubicacion(ctx, cuerpo[idxClave]) }));
      res.push(verificacion('contenido.palabras_clave', CAT, `Exactamente ${c.resumen.palabrasClave} palabras clave`, normaR, hsK));

      const tit = ctx.tituloPortada ? ' ' + normalizar(ctx.tituloPortada).replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ') + ' ' : null;
      const repetidas = tit ? claves.filter((k) => { const kn = normalizar(k).replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim(); return kn && tit.includes(' ' + kn + ' '); }) : [];
      res.push(verificacion('contenido.palabras_clave_titulo', CAT, 'Palabras clave que no estén en el título', normaR,
        repetidas.length ? [hallazgo('contenido.palabras_clave_titulo', 'importante',
          `Las palabras clave ${repetidas.map((k) => `«${k}»`).join(', ')} ya están en el título; no deben repetirse.`, normaR,
          'Sustituya esas palabras clave por términos que no aparezcan en el título (sinónimos o conceptos relacionados).', { ubicacion: ubicacion(ctx, cuerpo[idxClave]) })] : [],
        !tit || idxClave < 0 ? { noEvaluable: !tit, detalle: !tit ? 'No se pudo identificar el título de la portada.' : undefined } : {}));
    }
  }

  if (c.abstract) {
    const ab = principal(ctx, 'abstract');
    const norma2 = pf.normas.contenido ?? norma;
    if (!ab) res.push(verificacion('contenido.keywords_en', CAT, 'Abstract con Keywords', norma2, [], { noEvaluable: true, detalle: 'No se encontró el Abstract (ver sección de estructura).' }));
    else {
      const q = ab.contenido.find((x) => /^\s*key\s*-?\s*words?\s*[:.\-–—]?/i.test(x.texto));
      const hs: Hallazgo[] = [];
      if (!q) hs.push(hallazgo('contenido.keywords_en', 'importante', 'El Abstract no incluye la línea «Keywords:».', norma2,
        'Agregue al final del Abstract la línea «Keywords:» con la traducción de las palabras clave.', { ubicacion: ubicacion(ctx, ab.titulo.parrafo) }));
      else {
        const n = q.texto.replace(/^\s*key\s*-?\s*words?\s*[:.\-–—]?/i, '').split(/[,;·]/).map((k) => k.trim()).filter(Boolean).length;
        if (c.resumen && n !== c.resumen.palabrasClave) hs.push(hallazgo('contenido.keywords_en', 'sugerencia', `Hay ${n} keywords; deben corresponder a las ${c.resumen.palabrasClave} palabras clave.`, norma2,
          'Traduzca al inglés las mismas palabras clave del resumen.', { ubicacion: ubicacion(ctx, q) }));
      }
      res.push(verificacion('contenido.keywords_en', CAT, 'Abstract con Keywords', norma2, hs));
    }
  }

  if (c.revistas) {
    const sec = principal(ctx, c.revistas.seccion);
    const titulo = `Se mencionan ${c.revistas.min} revistas potenciales (heurística)`;
    const norma2 = pf.normas.contenido ?? norma;
    if (!sec) res.push(verificacion('contenido.revistas', CAT, titulo, norma2, [], { noEvaluable: true }));
    else {
      const reRev = /latindex|scopus|\bwos\b|web of science|\bsjr\b|\bjcr\b|issn|revista|journal/i;
      const ps = sec.contenido.filter((q) => !q.enTabla && reRev.test(q.texto) && !/potenciales|siguientes revistas|las revistas|revistas (?:en|donde|a las)/i.test(q.texto.slice(0, 80)));
      const items = ps.filter((q) => q.numerado || contarPalabras(q.texto) <= 40).length;
      const marcas = sec.contenido.reduce((a, q) => a + (q.texto.match(/latindex|scopus|\bwos\b|web of science/gi)?.length ?? 0), 0);
      const n = Math.max(items, Math.min(marcas, 20));
      res.push(verificacion('contenido.revistas', CAT, titulo, norma2, n < c.revistas.min ? [hallazgo('contenido.revistas', 'sugerencia',
        `No se identifican ${c.revistas.min} revistas potenciales en la metodología (se detectaron ${n}). Esta es una verificación aproximada.`, norma2,
        'En la metodología liste cinco revistas del área (Latindex 2.0, Scopus o WoS) donde podría publicar el artículo, una por línea, indicando el indexador.', { ubicacion: ubicacion(ctx, sec.titulo.parrafo) })] : [], { detalle: `${n} detectadas (heurística)` }));
    }
  }
  return res;
}
