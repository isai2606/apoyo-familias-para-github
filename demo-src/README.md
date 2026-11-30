# Apoyo Familias — demo estática para Vercel

Esta carpeta es una **copia visual y navegable** del sitio Apoyo Familias con el sistema visual
«Ronda». Conserva el diseño, los textos, las fichas y los datos de ejemplo del proyecto, pero
**no tiene backend, base de datos ni sesiones reales**.

Sirve para mostrar el recorrido completo en una URL pública antes de la entrega final. La versión
completa y funcional se despliega aparte, en Railway.

## Qué incluye

- Portada, guías, condiciones, pictogramas, beneficios, red de apoyo y hospitales.
- Fichas de las **21 guías** y las **13 condiciones**.
- Pantallas de ingreso y registro.
- Dashboard de familia con las fichas de ejemplo.
- Formularios de aporte a la red de apoyo.
- Panel de administración: resumen, especialistas, colegios, hospitales, comentarios y usuarios.
- Filtros de guías, beneficios, red de apoyo y hospitales resueltos en el navegador.
- Menú flotante **Demo** para saltar entre todas las pantallas.

## Cómo verla en tu computador

```bash
cd apoyo-familias/demo-vercel
node preview.mjs
```

Abre `http://localhost:4173`. Si tu equipo no resuelve `localhost`, usa
`http://127.0.0.1:4173`.

El servidor local resuelve las mismas URLs limpias que Vercel:

- `http://localhost:4173/guias`
- `http://localhost:4173/guias/guia-1`
- `http://localhost:4173/condiciones/trastorno-del-espectro-autista`
- `http://localhost:4173/dashboard`
- `http://localhost:4173/admin`

## Cómo subirla a Vercel

### Opción A: desde la carpeta con la CLI

Necesitas una cuenta de Vercel. La primera vez, la CLI abre el navegador para autenticarte.

```bash
cd apoyo-familias/demo-vercel
npx vercel
npx vercel --prod
```

Cuando pregunte por el directorio, acepta el actual (`./`). No hay comando de build: Vercel sirve
los archivos estáticos tal como están.

### Opción B: desde GitHub

1. Sube el contenido de `demo-vercel/` a un repositorio (o usa el repositorio del proyecto).
2. En Vercel, crea un proyecto nuevo e importa el repositorio.
3. Si el repositorio contiene todo el proyecto, configura **Root Directory** en
   `apoyo-familias/demo-vercel`.
4. Framework Preset: **Other**. Build Command: vacío. Output Directory: vacío.
5. Despliega.

`vercel.json` ya deja las URLs limpias, sin barras finales, y agrega `noindex` para que la demo no
aparezca en buscadores.

### Opción C: paquete ZIP

En `apoyo-familias/demo-vercel.zip` hay una copia comprimida de esta carpeta, lista para compartir o
descomprimir en otro computador. Después de descomprimirla, despliégala con la Opción A. El ZIP
incluye `preview.mjs` y este README para probar en local; `.vercelignore` los deja fuera de la
publicación.

## Qué es visual y qué no

| Elemento | Comportamiento en la demo |
| --- | --- |
| Navegación y enlaces internos | Funcionan. |
| Filtros | Funcionan en el navegador, sin recargar. |
| Ingreso y registro | Simulan entrar al dashboard; no crean sesión. |
| Salir | Vuelve a la portada. |
| Comentarios | Muestran un aviso; no se publican. |
| Fichas, hitos y controles | Muestran un aviso; no se guardan. |
| Acciones de administración | Muestran un aviso; no modifican datos. |
| Aportes a la red de apoyo | Muestran un aviso; no se guardan. |

Los avisos usan el mismo componente suave del sitio y el menú flotante recuerda que es una demo.

## Cómo regenerarla

La demo se genera desde el sitio local, no se edita a mano. Los archivos de la capa visual viven en
`apoyo-familias/demo-src/` y el exportador los copia a `demo-vercel/`.

1. Inicia la base local y el sitio:

   ```bash
   cd apoyo-familias
   npm run db:local
   # en otra terminal:
   npm run dev
   ```

2. Confirma que responde `http://localhost:3000/api/health`.

3. Exporta:

   ```bash
   node scripts/export-static-demo.js
   ```

El exportador recorre las páginas públicas, inicia sesión con las cuentas demo y admin, y guarda
todo en `demo-vercel/`. Al final imprime cuántas guías, condiciones y fichas de hijos/as exportó.

> El exportador borra y vuelve a crear `demo-vercel/`. Haz cambios de diseño o de comportamiento en
> `demo-src/`, no directamente en la carpeta generada.

> En Windows, si `node preview.mjs` está corriendo desde `demo-vercel/`, ciérralo antes de exportar:
> la carpeta queda bloqueada y el exportador falla con `EPERM`. Después vuelve a iniciarlo.

Después de exportar, si quieres actualizar el paquete para compartir, vuelve a comprimir la carpeta:

```powershell
tar -a -c -f demo-vercel.zip -C demo-vercel .
```

## Estructura

```text
demo-vercel/
  index.html                  Portada
  guias/index.html            Listado de guías
  guias/guia-1/index.html     Ficha de guía
  condiciones/...              Fichas de condiciones
  beneficios/index.html
  red-apoyo/index.html
  red-apoyo/especialistas/nuevo/index.html
  hospitales/index.html
  dashboard/index.html
  dashboard/hijos/1/index.html
  admin/index.html
  admin/.../index.html
  demo/demo.css               Menú, avisos y ajustes de la demo
  demo/demo.js                Filtros y formularios simulados
  css/ js/ fonts/ vendor/     Assets reales del sitio
  preview.mjs                 Servidor local
  vercel.json                 Configuración de Vercel
  404.html
  robots.txt
```

## Nota sobre los datos

Todo el contenido viene del seed local del proyecto. No se inventaron testimonios, métricas ni
instituciones. La información sigue siendo educativa y no reemplaza la evaluación de un profesional.
