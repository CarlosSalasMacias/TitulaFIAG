import { clasificar, type Clasificacion } from '../clasificador';
import { renderInforme } from '../informe/render';
import { leerDocx } from '../lector/docx';
import type { Documento } from '../lector/tipos';
import { obtenerPerfil, PERFILES } from '../perfiles';
import { revisar } from '../reglas';
import { h } from './dom';

const MAX_MB = 25;

const NOMBRE_TIPO = { anteproyecto: 'Anteproyecto', informe_final: 'Informe final' } as const;
const NOMBRE_MOD = { proyecto: 'Proyecto de Investigación', articulo: 'Artículo Académico-científico' } as const;

export function iniciarApp(raiz: HTMLElement): void {
  let doc: Documento | null = null;
  let nombre = '';
  let anteproyecto: Documento | null = null;

  const estado = h('p', { class: 'estado', role: 'status', 'aria-live': 'polite' });
  const zonaDeteccion = h('section', { class: 'tarjeta no-print', hidden: true, 'aria-labelledby': 'tit-det' });
  const zonaInforme = h('div', { id: 'zona-informe' });

  const input = h('input', { type: 'file', id: 'archivo', accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document', class: 'archivo-input' });
  const etiqueta = h('label', { for: 'archivo', class: 'dropzone', tabindex: '-1' },
    h('strong', {}, 'Seleccione su documento Word (.docx)'),
    h('span', {}, 'o arrástrelo y suéltelo aquí'),
    h('span', { class: 'nota' }, `Máximo ${MAX_MB} MB. Los archivos .doc antiguos deben guardarse como .docx.`));

  function mostrarError(msg: string): void {
    estado.textContent = '';
    estado.className = 'estado error';
    estado.textContent = msg;
  }

  async function cargar(file: File): Promise<void> {
    zonaDeteccion.hidden = true;
    zonaInforme.replaceChildren();
    if (!/\.docx$/i.test(file.name)) {
      mostrarError('El archivo debe ser un documento de Word con extensión .docx. Si tiene un .doc, ábralo en Word y use Archivo > Guardar como > Documento de Word (.docx).');
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) { mostrarError(`El archivo supera los ${MAX_MB} MB.`); return; }
    estado.className = 'estado';
    estado.textContent = 'Leyendo el documento en su navegador…';
    try {
      doc = await leerDocx(await file.arrayBuffer(), file.name);
      nombre = file.name;
      anteproyecto = null;
    } catch (e) {
      doc = null;
      mostrarError(`No se pudo leer el archivo: ${(e as Error).message}. Verifique que no esté dañado ni protegido con contraseña.`);
      return;
    }
    estado.textContent = '';
    mostrarDeteccion(clasificar(doc));
  }

  function mostrarDeteccion(c: Clasificacion): void {
    const selTipo = h('select', { id: 'sel-tipo' },
      h('option', { value: '' }, '— Seleccione —'),
      ...(Object.keys(NOMBRE_TIPO) as (keyof typeof NOMBRE_TIPO)[]).map((k) => h('option', { value: k }, NOMBRE_TIPO[k])));
    const selMod = h('select', { id: 'sel-mod' },
      h('option', { value: '' }, '— Seleccione —'),
      ...(Object.keys(NOMBRE_MOD) as (keyof typeof NOMBRE_MOD)[]).map((k) => h('option', { value: k }, NOMBRE_MOD[k])));
    selTipo.value = c.tipo ?? '';
    selMod.value = c.modalidad ?? '';
    const boton = h('button', { type: 'button', class: 'primario' }, 'Revisar documento');
    const aviso = h('p', { class: 'aviso', hidden: true });
    // Anteproyecto aprobado (opcional): solo para el informe final, para comparar tema y objetivos
    const inputAnt = h('input', { type: 'file', id: 'archivo-ant', accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    const estadoAnt = h('span', { class: 'nota', role: 'status', 'aria-live': 'polite' });
    const zonaAnt = h('div', { class: 'campo-ant' },
      h('label', { for: 'archivo-ant' }, 'Anteproyecto aprobado (opcional, .docx): para comprobar que el tema y los objetivos sean los mismos'),
      inputAnt, estadoAnt);
    const actualizarAnt = (): void => { zonaAnt.hidden = selTipo.value !== 'informe_final'; };
    selTipo.addEventListener('change', actualizarAnt);
    actualizarAnt();
    inputAnt.addEventListener('change', () => {
      const f = inputAnt.files?.[0];
      anteproyecto = null;
      if (!f) { estadoAnt.textContent = ''; return; }
      if (!/\.docx$/i.test(f.name)) { estadoAnt.textContent = 'El anteproyecto debe ser un archivo .docx.'; return; }
      estadoAnt.textContent = 'Leyendo el anteproyecto…';
      void f.arrayBuffer().then((b) => leerDocx(b, f.name)).then((d) => { anteproyecto = d; estadoAnt.textContent = `Anteproyecto cargado: ${f.name}`; })
        .catch((e: Error) => { estadoAnt.textContent = `No se pudo leer el anteproyecto: ${e.message}`; });
    });
    const confianzaBaja = c.confianzaTipo === 'baja' || c.confianzaModalidad === 'baja' || !c.tipo || !c.modalidad;

    boton.addEventListener('click', () => {
      if (!doc || !selTipo.value || !selMod.value) {
        aviso.hidden = false; aviso.textContent = 'Seleccione el tipo de documento y la modalidad para continuar.'; return;
      }
      aviso.hidden = true;
      const perfil = obtenerPerfil(selTipo.value as 'anteproyecto' | 'informe_final', selMod.value as 'proyecto' | 'articulo');
      const res = revisar(doc, perfil, { anteproyecto: selTipo.value === 'informe_final' ? anteproyecto : null });
      zonaInforme.replaceChildren(
        h('div', { class: 'acciones no-print' },
          h('button', { type: 'button', class: 'primario', onclick: () => { const t = document.title; document.title = `Informe TitulaFIAG - ${nombre.replace(/\.docx$/i, '')}`; window.print(); document.title = t; } }, 'Descargar informe en PDF'),
          h('span', { class: 'nota' }, 'Se abrirá el cuadro de impresión: elija «Guardar como PDF».')),
        renderInforme(res, nombre));
      zonaInforme.scrollIntoView({ behavior: 'smooth' });
    });

    zonaDeteccion.replaceChildren(
      h('h2', { id: 'tit-det' }, 'Tipo de documento detectado'),
      h('p', {}, `Archivo: ${nombre}`),
      h('ul', { class: 'evidencias' }, ...c.evidencias.map((e) => h('li', {}, e))),
      h('p', { class: confianzaBaja ? 'aviso' : 'ok' },
        `Confianza: tipo ${c.confianzaTipo}, modalidad ${c.confianzaModalidad}. ${confianzaBaja ? 'Confirme o corrija los valores antes de revisar.' : 'Puede corregirlos si no son correctos.'}`),
      h('div', { class: 'campos' },
        h('label', { for: 'sel-tipo' }, 'Tipo de documento'), selTipo,
        h('label', { for: 'sel-mod' }, 'Modalidad'), selMod),
      zonaAnt, aviso, boton);
    zonaDeteccion.hidden = false;
    zonaDeteccion.scrollIntoView({ behavior: 'smooth' });
  }

  input.addEventListener('change', () => { const f = input.files?.[0]; if (f) void cargar(f); });
  for (const ev of ['dragenter', 'dragover']) etiqueta.addEventListener(ev, (e) => { e.preventDefault(); etiqueta.classList.add('arrastrando'); });
  for (const ev of ['dragleave', 'drop']) etiqueta.addEventListener(ev, (e) => { e.preventDefault(); etiqueta.classList.remove('arrastrando'); });
  etiqueta.addEventListener('drop', (e) => { const f = (e as DragEvent).dataTransfer?.files?.[0]; if (f) void cargar(f); });

  raiz.replaceChildren(
    h('header', { class: 'cabecera no-print' },
      h('h1', {}, 'TitulaFIAG'),
      h('p', { class: 'sub' }, 'Revisor orientativo de anteproyectos e informes finales de titulación · Facultad de Ingenierías Agroambientales, UTM')),
    h('main', {},
      h('section', { class: 'tarjeta no-print', 'aria-labelledby': 'tit-subir' },
        h('h2', { id: 'tit-subir' }, '1. Abra su documento'),
        h('p', { class: 'privacidad' }, '🔒 Su archivo no se sube a ningún servidor: se lee y se revisa dentro de su navegador y se descarta al cerrar o recargar la página.'),
        input, etiqueta, estado),
      zonaDeteccion,
      zonaInforme,
      h('footer', { class: 'pie no-print' },
        h('p', {}, `Reglas basadas en el Instructivo de Titulación FIAG (abril 2026) y el Reglamento de Titulación UTM. Perfiles disponibles: ${PERFILES.map((p) => p.nombre).join('; ')}.`),
        h('p', {}, 'Herramienta de apoyo: no reemplaza la revisión de la Comisión de Titulación.'))));
}
