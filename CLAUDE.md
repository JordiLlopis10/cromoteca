# Cromoteca

Aplicación web personal para gestionar colecciones de cromos de fútbol (Panini y Topps): catálogo con
imágenes, búsqueda, álbum digital de 9 cromos por página, lista de deseos, precios de mercado,
estadísticas y exportación CSV. Todo el texto de la interfaz, los mensajes de error y los comentarios
están en español.

## Cómo se trabaja aquí

El proyecto se desarrolla junto con **Kiro**, que mantiene la especificación en
`.kiro/specs/football-card-portfolio/`:

- `requirements.md` y `design.md`: **no se modifican**.
- `tasks.md`: solo se tocan las casillas (`[x]` hecho, `[-]` escrito pero sin verificar).
- `implementation-notes.md`: aquí se registran las desviaciones respecto a la especificación, las
  decisiones pendientes y los problemas abiertos. Léelo antes de cambiar comportamiento.

Cuando una decisión contradiga el diseño o los requisitos, anótala en `implementation-notes.md` con
el requisito afectado (p. ej. «Req 6.8»), en vez de editar los documentos de origen.

## Entorno

Windows, Node 26. **No hay Docker, Postgres, Redis ni Python instalados.** Por eso:

- `npm run dev:local` arranca todo sin Docker: PostgreSQL 15 embebido (`embedded-postgres`, puerto
  54329), Redis simulado (`ioredis-mock`, `REDIS_URL=memory://`), imágenes en disco y precios
  simulados. Los datos viven en `backend/.local` (borrarla reinicia a los datos de demostración).
  La base local va en UTF-8; si `dev:local` avisa de otra codificación, hay que borrar esa carpeta.
  Usuario de demostración: `ana@cromoteca.dev` / `Password123!`.
- Los Dockerfile, `docker-compose*.yml` y `deploy/nginx` **nunca se han ejecutado**. No los des por
  buenos sin probarlos.
- Los tests E2E usan el Chrome del sistema con Playwright.

## Comandos (desde la raíz)

| Comando                                 | Qué hace                                                  |
| --------------------------------------- | --------------------------------------------------------- |
| `npm run dev:local`                     | Backend (3000) + frontend (5173), sin Docker              |
| `npm test`                              | Jest (backend) y Vitest (frontend)                        |
| `npm run test:unit -w backend`          | Solo tests unitarios del backend                          |
| `npm run test:integration -w backend`   | Integración (arranca su propio PostgreSQL)                |
| `npm run test:e2e -w frontend`          | Playwright contra la app local                            |
| `npm run typecheck` / `lint` / `format` | Tipos, ESLint, Prettier                                   |
| `npm run db:migrate -w backend`         | `prisma migrate deploy`                                   |
| `npm run keys:generate -w backend`      | Genera el par RSA para el JWT (obligatorio en producción) |

API interactiva (Swagger): <http://localhost:3000/api/docs>, a partir de `backend/openapi.yaml`.

## Arquitectura

Monorepo npm con dos workspaces: `backend` (`@cromoteca/backend`) y `frontend` (`@cromoteca/frontend`).

### Backend — Express 4 + TypeScript + Prisma 7 + PostgreSQL

- `src/app.ts` monta middleware y `/api/*`. Todo salvo `/api/auth` y `/api/health` pasa por
  `requireAuth`. `src/index.ts` arranca, prepara el almacenamiento y programa `jobs/cleanup.ts`
  (sesiones caducadas, intentos de login, histórico de precios > 90 días; cada hora).
- Capas: `routes/` (HTTP, validación con Zod) → `services/` (lógica) → `lib/prisma.ts`.
  Errores tipados en `lib/errors.ts`, respuesta uniforme en `middleware/errorHandler.ts`.
- Config en `config/env.ts` (Zod; falla al arrancar si falta algo). Cliente Prisma generado en
  `src/generated/prisma` (no se versiona; lo crea `postinstall`).
- **Sesiones:** JWT RS256 de 24 h con ventana fija. PostgreSQL es la fuente de verdad (se guarda el
  SHA-256 del token, nunca el token); Redis es solo caché y todo funciona si cae.
- **Bloqueo de login:** 5 fallos en 15 min. Cuenta en Redis y, si falla, en `failed_login_attempts`.
- **Imágenes:** `services/image.service.ts` (Sharp) genera original, miniatura 300×300 y versión
  optimizada (≤1920 px y ≤2 MB), todas WebP salvo el original. `storage/` abstrae S3/MinIO frente a
  disco (`STORAGE_DRIVER=s3|local`; en local se sirven en `/media`).
- **Precios:** `services/price/`. `PriceAggregator` consulta los proveedores en paralelo
  (`Promise.allSettled`), cada uno envuelto en `GuardedProvider` (timeout 3 s, cupo, circuit
  breaker). Caché en Redis: fresca 24 h, retenida 7 días para poder mostrar datos «desactualizados».
  Proveedores: eBay (Browse API), Wallapop y Vinted (desactivados salvo que se configure su URL) y
  `mock` (`PRICE_PROVIDER_MOCK=true`).
- **Álbum:** `GET /api/albums/:collectionId/pages/:n`. Las colecciones son un **catálogo común**
  (no por usuario); `POST /api/cards` da de alta la colección si no existe. Cada colección puede
  tener portada (`PUT /api/collections/:id/cover`), también común a todos.
- **Imágenes de cromos:** 4 versiones: original, miniatura cuadrada 300×300 (cuadrículas),
  optimizada y `previewUrl` vertical 400×560 sin recortar (álbum).
- **Fotos de jugadores:** `services/player-photo.service.ts`. Si un cromo no tiene foto propia, la
  interfaz pide `GET /api/players/photo?name=&team=`: se busca en Wikipedia (solo licencias libres
  de Commons), se descarga una vez a nuestro almacenamiento y se guarda en `player_photos` con autor
  y licencia. `PLAYER_PHOTO_PROVIDER=wikipedia|none`; en los tests es `none` y se inyecta un
  proveedor falso con `setPlayerPhotoProvider`.
- **Lista de deseos:** tabla `wishlist_items` con `priority` (low/medium/high) y `status`
  (wanted/needed). Se vacía sola al crear o editar un cromo con ese número.
- **Dinero:** nunca se mezclan monedas; las sumas se agrupan por moneda y no hay conversión.

### Frontend — React 18 + Vite + MUI 5 + Redux Toolkit

- `src/App.tsx`: rutas con `React.lazy`. `features/<área>/` agrupa páginas, componentes y tests por
  área (auth, cards, search, album, wishlist, statistics, export, dashboard).
- Álbum: `/album` es la estantería (`AlbumShelfPage`) y `/album/:collectionId?page=N` el visor, con
  doble página en escritorio. `features/cards/CardFace.tsx` dibuja un cromo: la foto propia si la
  hay; si no, los colores del equipo (`utils/cardStyle.ts`) y la foto de referencia del jugador.
- Datos del servidor con **RTK Query** (`api/api.ts`, base query sobre axios en `api/client.ts`);
  Redux solo tiene el slice `auth`. Las mutaciones invalidan etiquetas (`CARD_DEPENDENT_TAGS`) para
  refrescar estadísticas, álbum y lista de deseos al instante.
- Formularios con React Hook Form + Zod. Tema en `theme.ts` (breakpoints: móvil <768, tableta
  768–1023, escritorio ≥1024; controles táctiles de 44 px).
- Req 8.6: si falla al guardar un cromo, se encola en `localStorage` por usuario
  (`features/cards/pendingCards.ts`); las imágenes no se conservan.
- El token de Google OAuth llega en el fragmento de la URL (`/auth/callback#token=`), no en la query.

## Convenciones

- TypeScript estricto en todo el stack; versiones fijadas a propósito: TypeScript 5.9 (`ts-jest` no
  admite la 7), Prisma 7.10, Express 4, React 18, MUI 5, React Router 6.
- Prettier + ESLint en la raíz. Los comentarios explican el _porqué_ y citan el requisito (`Req X.Y`).
- Tests del backend: Jest (`test/unit`, `test/integration`). Tests del frontend: Vitest + Testing
  Library junto al código (`*.test.tsx`). E2E: `frontend/e2e`.

## Estado conocido

Consulta `.kiro/specs/football-card-portfolio/implementation-notes.md` para lo pendiente. Resumen:

- Wallapop y Vinted no tienen API pública; las ventas reales de eBay requieren acceso a Marketplace
  Insights. Sin eso, los precios reales son solo anuncios activos de eBay.
- Docker, Redis real, MinIO real, Google OAuth real y eBay real no se han probado de extremo a extremo.
- Verificado el 2026-11-11: typecheck OK, 371/371 tests del backend y 157/157 del frontend.
- Los matchers de jest-dom se registran a mano en `frontend/src/test/setup.ts`: con Vitest 5,
  `import '@testing-library/jest-dom/vitest'` no basta (ver las notas de implementación).
- Código en un repositorio privado de GitHub: `JordiLlopis10/cromoteca`, rama `main`. `git push`
  se autentica con el gestor de credenciales de Windows; `gh` está instalado pero sin sesión.
