# Presentación — Apoyo Familias

Material de apoyo para presentar el proyecto. El deck usa el sistema visual **«Ronda»** del sitio
rediseñado: formas curvas, aire, tarjetas tipo piedra y la paleta cálida del primer modelo
(terracota, crema, salvia, ciruela y miel). Las capturas se tomaron desde `localhost:3000` en modo
demostración. Está preparado para el curso **Desarrollo Ágil** y conserva la identidad de la
plataforma.

## Archivos

| Archivo | Para qué sirve |
| --- | --- |
| `Apoyo-Familias.pptx` | Presentación editable de 21 diapositivas en 16:9: 16 principales, un divisor y 4 de respaldo. Incluye notas del expositor. |
| `Apoyo-Familias.pdf` | Versión PDF para revisar, imprimir o exponer sin editar. Es el respaldo recomendado. |
| `vista-previa.png` | Miniatura de las 21 diapositivas para revisar el conjunto de un vistazo. |
| `Apoyo-Familias-ventana.pptx` | Respaldo del deck con el sistema visual anterior («Ventana»), por si hay que comparar. |
| `Apoyo-Familias-original.pptx` | Respaldo del deck original de 16 diapositivas, antes de la reestructuración. |
| `assets/` | Capturas del sitio, logos Ronda, diagrama de funcionamiento y recursos visuales del deck. |

## Recorrido del deck

**Principales (16)**

1. Portada y propósito.
2. El desafío de las familias.
3. Las cuatro rutas de apoyo.
4. Diagrama de funcionamiento (Figura 1 del informe).
5. Vista general de la plataforma.
6. Guías y rutinas.
7. Las 13 condiciones.
8. Red de apoyo y verificación.
9. Beneficios, becas y derechos.
10. Dashboard familiar.
11. Metodología XP, cambios de alcance y GitHub.
12. Validación cualitativa con estudiantes, familias y experiencia propia del autor.
13. Alcances y límites: lo que la plataforma no hace.
14. Estado, próximos pasos y cierre.
15. Referencias en formato APA 7.
16. Demo en línea: código QR a la demo visual en Vercel.

**Respaldo (para preguntas)**

- Divisor "Material de respaldo".
- R1. Lectura clínica rápida en las tarjetas: condición, cuándo consultar, primer paso y
  especialista siempre visibles, sin hover.
- R2. Anatomía de una ficha de condición y planilla editable.
- R3. Comunidad, moderación y seguridad.
- R4. Arquitectura y despliegue en Railway.

## Sistema visual Ronda

- **Tipografías:** Bricolage Grotesque para títulos y Lexend para texto, servidas localmente en
  `public/fonts/`. El deck usa esas mismas familias y quedaron instaladas en este equipo para
  generar el PDF; el PPTX no incrusta fuentes. Para exponer en otro computador, usa el PDF, que sí
  las incluye.
- **Paleta con roles:** terracota `#C65D3B` como primaria; crema `#FBF6EE` como papel; salvia
  `#5F7F5B` para salud y ODS 3; ciruela `#9C6B82` para comunidad y ODS 10; miel `#F2C879` para
  beneficios.
- **Formas:** círculos, radios amplios (14–48 px), sin bordes duros, sombras difusas y franjas
  redondeadas en lugar de bloques a sangre.
- **Marca:** cuatro círculos superpuestos en anillo (terracota, miel, salvia y ciruela), presentes
  en el favicon, la cabecera del sitio, el deck y la demo.

## Notas

- El contenido clínico se presenta explícitamente como **borrador educativo pendiente de
  validación profesional**. La plataforma no reemplaza evaluación, diagnóstico ni tratamiento.
- Las capturas corresponden al modo demostración; los datos y cuentas son de ejemplo.
  Antes de exponer, ejecuta el seed para que las cifras de las slides coincidan con la pantalla.
- La validación con estudiantes de pedagogía en educación diferencial, madres y padres de
  niños con TEA, y la experiencia propia del autor (hermanos dentro del espectro autista)
  se presenta como **validación cualitativa**: orienta decisiones de diseño, pero no es una
  muestra estadística ni reemplaza la revisión clínica.
- La slide 11 declara la adaptación de XP: sin pair programming, TDD ni integración continua
  formal; GitHub se usó como control de versiones y memoria del proyecto.
- La slide 16 incluye un QR a la demo visual alojada en
  `https://apoyofamiliasdemov5.vercel.app/`. Es una versión estática con datos de ejemplo; si no
  hay conexión, usa el PDF y las capturas como respaldo.
- La slide de referencias reúne las once fuentes citadas en el informe; la bibliografía
  completa está en la sección 8 del documento.
- Para actualizar una captura, reemplaza el archivo correspondiente en `assets/` y vuelve a
  insertarlo desde PowerPoint. La franja de tarjetas de guía (`guias-overlay-wide.png`) está
  compuesta a la proporción exacta del marco (3.392) para que se vean completas las filas
  «Cuándo consultar», «Primer paso» y «Especialista».
