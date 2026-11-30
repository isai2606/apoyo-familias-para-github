# Apoyo Familias

Plataforma web para familias de niños y niñas con TEA, Síndrome de Down, TDAH y otras
condiciones del neurodesarrollo. Reúne información clara, guías paso a paso, derechos y una
red de apoyo cercana, con base de datos PostgreSQL, cuentas, comentarios, fichas de hijos/as
y un panel de moderación para verificar los aportes de la comunidad.

El sitio usa un sistema visual propio llamado **Brújula**: editorial, limpio y cálido, con
papel crema, tinta casi negra, cobalto y coral como acentos, y un toque de lima. La tipografía
es **Space Grotesk** para títulos y **Manrope** para texto, servidas localmente y sin CDN.

El símbolo de la marca es un **infinito de neurodiversidad** con degradado coral → lima →
cobalto, presente en la navegación, el pie, las pantallas de acceso y el favicon. La brújula
del hero se conserva como metáfora del recorrido, no como logo. En las fichas, el TEA usa
también el infinito (♾️) en lugar del rompecabezas.

## Rutas

| Ruta | Qué es |
| --- | --- |
| `/` | Portada: orientación, guías destacadas, mapa de la red verificada y accesos |
| `/entiende` | Las 13 condiciones, con señales, cuándo consultar y primer paso |
| `/hacer` | Las 21 guías, rutinas y artículos, con filtros y búsqueda |
| `/encontrar` | Directorio único: especialistas, colegios PIE y centros de salud, con mapa |
| `/derechos` | Beneficios, becas, leyes y apoyos por alcance |
| `/comunicar` | Catálogos reales de pictogramas y palabras para empezar |
| `/entrar` | Ingreso de familias y administración |
| `/crear-cuenta` | Registro de una cuenta nueva |
| `/mi-espacio` | Panel familiar: fichas de hijos/as, hitos, controles y aportes |
| `/gestion` | Panel de administración y moderación |

Las direcciones anteriores (`/guias`, `/condiciones`, `/beneficios`, `/red-apoyo`,
`/hospitales`, `/dashboard`, `/admin`, `/login`, `/register`, `/pictogramas`) siguen
funcionando con redirecciones 301 hacia su ruta nueva.

## Qué incluye

- **21 guías, rutinas y artículos** con filtros por diagnóstico, situación, tipo y búsqueda.
- **13 fichas de condiciones** con qué es, señales frecuentes, cuándo consultar, primer paso,
  especialista de referencia y un caso ilustrativo.
- Tarjetas de guía con ficha clínica rápida siempre visible: condición, señal de alerta,
  primer paso, especialista y tiempo de lectura, también en móvil.
- **Directorio unificado** en `/encontrar` con pestañas, filtros por comuna y tipo de atención,
  y un mapa Leaflet sincronizado con los resultados.
- **Mapa con OpenStreetMap**: los puntos usan coordenadas referenciales por comuna, con una
  dispersión determinista para no superponer fichas. La interfaz advierte que la ubicación es
  aproximada y no reemplaza la dirección exacta.
- La portada muestra solo la red **verificada**; el directorio incluye también los aportes
  pendientes, marcados como «Pendiente de verificación».
- Cuentas con registro, ingreso, cierre de sesión y roles `family` y `admin`.
- Comentarios por guía: se leen sin cuenta y se publican con sesión iniciada.
- Panel familiar con fichas de hijos/as, hitos y próximos controles.
- Formularios para sumar especialistas, colegios con PIE y centros de salud.
- Beneficios, becas y leyes que los respaldan, filtrables por alcance.
- Enlaces a catálogos oficiales de pictogramas (ARASAAC, Pictotraductor, Global Symbols).
- Panel de administración para verificar o rechazar aportes, moderar comentarios y cambiar roles.
- Seguridad básica: sesiones en PostgreSQL, contraseñas con bcrypt, CSRF, Helmet, rate limits y
  CSP preparada para los tiles de OpenStreetMap.

Los aportes nuevos de la comunidad entran como `pending`. Se muestran con su etiqueta hasta que
una persona del equipo los revisa y aprueba desde `/gestion`.

## Stack

- Node.js 22 o superior
- Express 5 + EJS + express-ejs-layouts
- PostgreSQL (`pg`) y sesiones con `connect-pg-simple`; PGlite para desarrollo local
- CSS propio en `public/css/brujula.css` (sin Bootstrap)
- Space Grotesk y Manrope locales en `public/fonts/`
- Leaflet + OpenStreetMap servidos localmente en `public/vendor/leaflet/`
- `zod` para validación, `helmet` para cabeceras, `express-rate-limit` para límites

## Puesta en marcha local

Requisitos: Node.js 22+ y npm. No necesitas instalar PostgreSQL: el proyecto trae un servidor
PGlite para desarrollo.

```powershell
cd apoyo-familias
npm install

# 1) En una terminal, levanta la base local (queda escuchando en 127.0.0.1:5433)
npm run db:local

# 2) En otra terminal, crea el esquema y carga los datos de ejemplo
npm run db:migrate
npm run db:seed

# 3) Levanta la aplicación
npm run dev
```

Abre <http://localhost:3000>. El archivo `.env` ya viene configurado para el PGlite local.

### Cuentas de demostración

| Rol | Correo | Clave |
| --- | --- | --- |
| Familia | `mama_valentina@apoyofamilias.cl` | `demo1234` |
| Administración | `admin@apoyofamilias.cl` | `Admin1234!` |

Puedes cambiar estas claves en `.env` (`DEMO_EMAIL`, `DEMO_PASSWORD`, `ADMIN_EMAIL`,
`ADMIN_PASSWORD`) antes de ejecutar `npm run db:seed`.

### Comandos útiles

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor con recarga automática |
| `npm start` | Servidor de producción |
| `npm run db:local` | Base PostgreSQL de desarrollo (PGlite en el puerto 5433) |
| `npm run db:migrate` | Aplica `db/schema.sql` (es idempotente) |
| `npm run db:seed` | Carga los datos de ejemplo; si ya hay usuarios, solo actualiza las fichas de condiciones |
| `npm run db:conditions` | Actualiza las 13 fichas desde `data/conditions.json` sin borrar datos |
| `npm run conditions:export` | Genera `docs/planilla-condiciones.md` y `.csv` desde el JSON |
| `npm run db:reset` | Vacía todo y vuelve a sembrar |
| `npm run extract` | Vuelve a extraer el contenido desde el sitio estático original |
| `node scripts/export-static-demo.js` | Genera la demo estática en `demo-vercel/` |

Si quieres empezar de cero: `npm run db:reset`.

## Estructura del proyecto

```
apoyo-familias/
├─ data/seed.json            Contenido base del sitio
├─ data/conditions.json      Fichas editables de las 13 condiciones
├─ docs/                     Planilla de condiciones exportada (md y csv)
├─ db/schema.sql             Esquema PostgreSQL completo
├─ demo-src/                 Capa de la demo estática: demo.js, demo.css, preview y vercel.json
├─ demo-vercel/              Demo generada (HTML estático)
├─ public/
│  ├─ css/brujula.css        Sistema visual Brújula completo
│  ├─ css/fonts.css          Declaración de tipografías locales
│  ├─ js/brujula.js          Menú, pasos, filtros y mapa
│  ├─ fonts/                 Space Grotesk, Manrope y licencias
│  └─ vendor/leaflet/        Leaflet local
├─ scripts/                  migrate, seed, reset, extract, conditions, export-static-demo
├─ src/
│  ├─ app.js                 Middleware, rutas, redirecciones 301 y manejo de errores
│  ├─ server.js              Arranque y cierre ordenado
│  ├─ config.js              Variables de entorno
│  ├─ db/                    Pool de PostgreSQL
│  ├─ lib/                   Formato, validación, consultas y coordenadas del mapa
│  ├─ middleware/            Sesión, CSRF, flash y permisos
│  └─ routes/                home, conditions, auth, guides, dashboard, directory, benefits, admin
├─ views/                    Layout, parciales, páginas, fichas y panel de administración
├─ .env.example              Plantilla de variables
└─ railway.json              Configuración de despliegue en Railway
```

## Mapa y coordenadas

`src/lib/geo.js` define coordenadas base para las comunas del directorio, con Santiago como
respaldo, y reparte los puntos con una dispersión determinista a partir de su id. Así el mapa
sirve para orientarse sin exponer direcciones exactas.

- El mapa de la portada usa solo especialistas, colegios y centros **verificados**.
- `/encontrar` incluye también los aportes pendientes y los marca en la ficha.
- En móvil, el mapa aparece antes que la lista de resultados.
- Los estilos de Leaflet son locales; los tiles vienen de `tile.openstreetmap.org` y la CSP los
  permite explícitamente.

## Modelo de datos

Tablas principales: `users`, `diagnoses`, `situations`, `guides`, `guide_situations`,
`comments`, `children`, `milestones`, `appointments`, `specialists`, `schools`, `hospitals`,
`benefits`, `laws` y `session`.

Estados de moderación: `pending`, `verified`, `rejected`. Los comentarios usan `visible` y
`hidden`. Al verificar un aporte se guarda `verified_at`.

## Despliegue en Railway

1. Sube el proyecto a un repositorio de GitHub.
2. En [Railway](https://railway.com), crea un proyecto con **Deploy from GitHub repo** y elige el
   repositorio. La carpeta raíz del servicio debe ser esta carpeta (`apoyo-familias`).
3. Agrega el plugin **PostgreSQL** al proyecto. Railway crea la variable `DATABASE_URL`.
4. En el servicio web, pestaña **Variables**, configura:

   | Variable | Valor |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `DATABASE_URL` | Referencia a `${{Postgres.DATABASE_URL}}` |
   | `DATABASE_SSL` | `false` con la URL interna; `true` si usas la URL pública |
   | `SESSION_SECRET` | Cadena aleatoria larga (ver comando abajo) |
   | `DEMO_MODE` | `false` para ocultar el aviso y las cuentas de prueba |
   | `ADMIN_EMAIL` | Correo del administrador |
   | `ADMIN_PASSWORD` | Clave inicial del administrador |
   | `DEMO_EMAIL` | Correo de la cuenta de familia (opcional) |
   | `DEMO_PASSWORD` | Clave de la cuenta de familia (opcional) |

   Genera el secreto con:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

5. `railway.json` ya define `npm ci`, el comando de arranque
   `npm run db:migrate && npm run db:seed && npm start` y el healthcheck `/api/health`.
   El seed es idempotente: si la base ya tiene usuarios, no vuelve a cargar nada, pero sí
   actualiza las fichas de condiciones desde `data/conditions.json`.
6. Despliega. Cuando el healthcheck responda, abre el dominio público y entra con la cuenta de
   administrador en `/entrar`.

### Notas de producción

- En producción la cookie de sesión es `secure`; el sitio debe servirse por HTTPS.
- Cambia `ADMIN_PASSWORD` y `DEMO_PASSWORD` antes del primer seed. Si la base ya está sembrada,
  cambia la clave con una consulta o vuelve a sembrar con `FORCE_SEED=true` (borra todo).
- Si usas la URL pública de PostgreSQL en lugar de la interna, activa `DATABASE_SSL=true`.
- Para respaldos, usa las herramientas de PostgreSQL de Railway o `pg_dump` con la URL pública.

## Demo estática

`demo-src/` contiene la capa que convierte el sitio en una demo navegable sin backend y
`demo-vercel/` es el resultado generado. La demo conserva el diseño, las rutas y el contenido,
pero no guarda datos ni crea sesiones reales.

```powershell
# Con el sitio local corriendo en http://localhost:3000
node scripts/export-static-demo.js

cd demo-vercel
node preview.mjs
```

Abre <http://localhost:4173>. La demo vive en su propio README con el detalle de qué funciona,
cómo desplegarla en Vercel y cómo regenerarla: [`demo-src/README.md`](demo-src/README.md).

En la demo, cualquier correo simula el ingreso familiar; si el correo contiene «admin», entra a
`/gestion` con la cuenta de ejemplo.

## Contenido clínico y planilla de condiciones

Las fichas de `/entiende` salen de `data/conditions.json`. Cada condición tiene:

| Campo | Para qué sirve |
| --- | --- |
| `summary` | Explicación breve de la condición |
| `signs` | Señales frecuentes, en lenguaje para familias |
| `red_flags` | Cuándo consultar o buscar ayuda |
| `first_step` | Una acción concreta para empezar |
| `specialist` | Profesional o equipo de referencia |
| `age_range` | Edad orientativa |
| `related` | Slugs de condiciones relacionadas |
| `case_example` | Caso ilustrativo, no un caso real |

El contenido es un **borrador educativo** y está marcado como pendiente de validación clínica en
la interfaz. Antes de publicarlo, cada ficha debe ser revisada por un profesional.

Para actualizar el contenido:

```powershell
# 1. Edita data/conditions.json
# 2. Actualiza la base sin borrar usuarios, comentarios ni aportes
npm run db:conditions

# 3. Regenera la planilla para revisión
npm run conditions:export
```

La planilla queda en `docs/planilla-condiciones.md` y `docs/planilla-condiciones.csv` (esta
última se abre directamente en Excel). `npm run extract` no toca este archivo: solo regenera
`data/seed.json` desde el sitio estático original.

## Qué se puede personalizar

- Contenido de guías: `data/seed.json` (o edita las tablas directamente).
- Fichas de condiciones: `data/conditions.json`; luego `npm run db:conditions`.
- Colores, tipografía y componentes: `public/css/brujula.css`; las fuentes viven en
  `public/css/fonts.css` y `public/fonts/`.
- Textos de portada y secciones: `views/home.ejs` y el resto de vistas.
- Navegación, pasos y mapa: `public/js/brujula.js`.
- Especialidades, dependencias y tipos de atención: `src/lib/validation.js` y los formularios
  en `views/*-form.ejs`.
- Límites de intentos de ingreso/registro/comentarios: `src/routes/auth.js` y
  `src/routes/guides.js`.
- Demo estática: `demo-src/demo/demo.js`, `demo-src/demo/demo.css` y luego reexportar.

## Problemas frecuentes

- **`ECONNREFUSED 127.0.0.1:5433`**: no está corriendo `npm run db:local`.
- **`PGlite failed to initialize properly`**: el cierre abrupto de la base dejó su carpeta dañada.
  Detén el proceso, borra `.data/pglite`, vuelve a ejecutar `npm run db:local` y luego
  `npm run db:migrate` y `npm run db:seed`. Son datos de ejemplo, así que se reconstruyen.
- **`relation "users" does not exist`**: ejecuta `npm run db:migrate`.
- **No aparecen datos**: ejecuta `npm run db:seed`.
- **No puedo iniciar sesión en producción**: revisa que `SESSION_SECRET` esté definido y que
  estés entrando por HTTPS; la cookie `secure` no se envía por HTTP.
- **Los aportes nuevos no se ven como verificados**: es el comportamiento esperado; ingresa con
  la cuenta administradora y apruébalos en `/gestion`.
- **El mapa no carga**: revisa la conexión a `tile.openstreetmap.org`; los estilos, scripts e
  iconos de Leaflet son locales y no dependen de CDN.
