# TitulaFIAG

Revisor **orientativo** de anteproyectos e informes finales de titulación de la Facultad de Ingenierías Agroambientales (FIAG) de la Universidad Técnica de Manabí (UTM).

## Qué hace

1. Usted abre su documento Word (`.docx`).
2. La herramienta detecta, por la portada, si es **anteproyecto** o **informe final** y la **modalidad** (Proyecto de Investigación o Artículo Académico-científico). Usted puede confirmar o corregir lo detectado.
3. Verifica los lineamientos del *Instructivo de Titulación FIAG (abril 2026)* (Anexos 2 a 7) y, como marco general, el *Reglamento de Titulación UTM* (Art. 16 y 23). Cuando difieren, se aplica el Instructivo.
4. Muestra un informe con semáforo (rojo / amarillo / verde), hallazgos críticos, importantes y sugerencias, cada uno con ubicación, norma citada y cómo corregirlo en Word. El informe se descarga en PDF (botón «Descargar informe en PDF» → «Guardar como PDF»).

Reglas verificadas: formato (A4, márgenes, Times New Roman 12, interlineado, justificado, espaciado, títulos, sangría, paginación, secciones en página nueva, tablas y figuras), estructura y orden de secciones, extensión (estimada), referencias (cantidad, antigüedad, APA básico, cruce citas-referencias), y contenido (objetivos en infinitivo, resumen, palabras clave, abstract, revistas potenciales).

## Privacidad

El documento **nunca se sube**: no hay servidor. Todo se procesa en su navegador y se descarta al cerrar o recargar la página.

## Cómo usar

Abra el sitio publicado (GitHub Pages), seleccione o arrastre su `.docx`, confirme el tipo detectado, pulse «Revisar documento» y corrija en Word según el informe.

## Desarrollo

```bash
npm install
npm run dev      # servidor local
npm test         # genera los .docx de prueba (tests/fixtures) y ejecuta Vitest
npm run build    # comprueba tipos y construye dist/
```

Estructura: `src/lector` (lee el .docx), `src/clasificador`, `src/reglas`, `src/informe`, `src/ui`, `perfiles/` (un JSON por perfil), `tests/` (pruebas y generador de .docx sintéticos con la librería `docx`).

## Publicar en GitHub Pages

En el repositorio: **Settings → Pages → Source: GitHub Actions**. El flujo `.github/workflows/deploy.yml` ejecuta las pruebas, construye y publica en cada push a `main` (el sitio queda en `https://<usuario>.github.io/TitulaFIAG/`; la base está configurada en `vite.config.ts`).

## Actualizar las reglas cuando cambie el instructivo

- Umbrales, márgenes, fuentes, secciones obligatorias, rangos de páginas y mínimos de referencias/citas están en `perfiles/*.json`. Edite el valor y la cita de la norma (`normas`).
- Sinónimos de títulos de sección: `perfiles/_sinonimos.json`.
- Constantes globales (caracteres por página, tolerancias): `src/config.ts`.
- Reglas nuevas: agregue una función en `src/reglas/` que devuelva `Verificacion` y regístrela en `src/reglas/index.ts`; añada una variante en `tests/generador/generar.ts` y su caso en `tests/reglas.test.ts`.

## Limitaciones

- Las páginas por sección y el total son **estimados** (≈ 2 400 caracteres por página) salvo que el archivo traiga el conteo de Word (`docProps/app.xml`); los `.docx` exportados desde Google Docs u otros programas pueden no traerlo.
- Los títulos se detectan por estilo, esquema o negrita; las secciones se reconocen por coincidencia aproximada de nombres. Documentos con estructura muy atípica pueden dar falsos avisos.
- El interlineado «exacto» (p. ej. 18 pt) se reporta como distinto de 1,5 líneas.
- La verificación de revistas potenciales y de formato APA es heurística y básica.
- No se verifica: numeración de Anexos, contenido de portada distinto de título/leyenda/modalidad, plagio, ortografía ni calidad científica. Para el informe final de artículo solo se revisan las páginas preliminares.
- Es una ayuda: **no reemplaza** a la Comisión de Titulación ni al tutor.
