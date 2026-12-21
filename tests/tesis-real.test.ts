import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { leerDocx } from '../src/lector/docx';
import { segmentar } from '../src/lector/segmentar';
import { clasificarMayusculas } from '../src/lector/texto';
import { obtenerPerfil, todosLosSinonimos } from '../src/perfiles';
import { revisar } from '../src/reglas';

// Casos tomados de una tesis real (informe final) revisada con la app.

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
async function docxDesdeCuerpo(cuerpo: string): Promise<ArrayBuffer> {
  const z = new JSZip();
  z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`);
  z.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  z.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  z.file('word/styles.xml', `<?xml version="1.0" encoding="UTF-8"?><w:styles xmlns:w="${W}"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:sz w:val="24"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Ttulo1"><w:name w:val="heading 1"/><w:pPr><w:jc w:val="center"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Ttulo2"><w:name w:val="heading 2"/><w:pPr><w:jc w:val="both"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style></w:styles>`);
  z.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="${W}"><w:body>${cuerpo}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>`);
  return z.generateAsync({ type: 'arraybuffer' });
}
const p = (texto: string, pPr = '', rPr = '', antes = '') => `<w:p><w:pPr>${pPr}</w:pPr>${antes}<w:r><w:rPr>${rPr}</w:rPr><w:t xml:space="preserve">${texto}</w:t></w:r></w:p>`;

describe('títulos en una tesis real', () => {
  it('«Índice de figuras» con el campo TOC en el mismo párrafo del título', async () => {
    const titulo = `<w:p><w:pPr><w:pStyle w:val="Ttulo1"/></w:pPr><w:r><w:lastRenderedPageBreak/><w:t>Índice de figuras</w:t></w:r><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> TOC \\h \\z \\c "Figura" </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r></w:p>`;
    const entrada = `<w:p><w:r><w:t>Figura 1. pH del suelo</w:t></w:r><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> PAGEREF _Toc1 \\h </w:instrText></w:r><w:r><w:t>34</w:t></w:r></w:p>`;
    const doc = await leerDocx(await docxDesdeCuerpo(p('Portada') + titulo + entrada), 't.docx');
    const est = segmentar(doc, todosLosSinonimos());
    expect(est.titulos.map((t) => t.limpio)).toContain('Índice de figuras');
    expect(est.titulos.map((t) => t.limpio)).not.toContain('Figura 1. pH del suelo34');
    expect(doc.parrafos[1].paginaRenderizadaAlInicio).toBe(true);
  });

  it('una ecuación centrada en negrita no es un título', async () => {
    const neg = '<w:b/>';
    const doc = await leerDocx(await docxDesdeCuerpo(p('Portada') + p('Metodología', '<w:pStyle w:val="Ttulo1"/>') + p('CF = C_Cd / C_ref', '<w:jc w:val="center"/>', neg) + p('Er = Tr × CF', '<w:jc w:val="center"/>', neg)), 't.docx');
    const est = segmentar(doc, todosLosSinonimos());
    expect(est.titulos.map((t) => t.limpio)).toEqual(['Metodología']);
  });

  it('mayúsculas: una sigla sola no es un título en MAYÚSCULAS; la última palabra decide el formato «Título»', () => {
    expect(clasificarMayusculas('Regulación de la Unión Europea para cacao')).toBe('oracion');
    expect(clasificarMayusculas('Fase 2: Diseño y Desarrollo Tecnológico')).toBe('titulo');
    expect(clasificarMayusculas('Marco Teórico de la Investigación')).toBe('titulo');
  });
});

describe('reglas sobre una tesis real', () => {
  it('objetivos con subtítulos, sigla en un subtítulo y el rol «Tutor» bajo una firma', async () => {
    const h1 = '<w:pStyle w:val="Ttulo1"/><w:pageBreakBefore/>';
    const h2 = '<w:pStyle w:val="Ttulo2"/>';
    const cuerpo = p('Trabajo de titulación. Presentado como requisito para la obtención del título de Ingeniero Agrícola')
      + p('Certificación del tutor del trabajo de titulación', h1) + p('Texto de la certificación del tutor.') + p('Tutor', '<w:jc w:val="center"/>', '<w:b/>')
      + p('Objetivos', h1)
      + p('Objetivo general', h2) + p('Determinar la relación entre las propiedades del suelo y el cadmio.')
      + p('Objetivos específicos', h2) + p('Caracterizar las propiedades fisicoquímicas del suelo.') + p('Estimar el riesgo ambiental del cadmio.')
      + p('Capítulo I: Marco teórico', h1) + p('1.7.1. TULSMA', h2) + p('El TULSMA es la norma ambiental vigente.');
    const doc = await leerDocx(await docxDesdeCuerpo(cuerpo), 't.docx');
    const r = revisar(doc, obtenerPerfil('informe_final', 'proyecto'), { anioActual: 2026 });
    const ids = r.hallazgos.map((h) => h.id);
    expect(ids).not.toContain('contenido.objetivos');
    expect(ids).not.toContain('formato.titulos_mayusculas');
    expect(r.hallazgos.find((h) => h.id === 'formato.titulos')?.mensaje ?? '').not.toContain('Tutor');
    expect(r.hallazgos.find((h) => h.id === 'formato.pagina_nueva')?.mensaje ?? '').not.toContain('Tutor');
  });
});
