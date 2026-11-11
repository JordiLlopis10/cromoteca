# Cromoteca

Aplicación web para gestionar colecciones de cromos de fútbol de Panini y Topps: catálogo con
imágenes, búsqueda, álbum digital, lista de deseos, precios de mercado, estadísticas y exportación
a CSV.

La especificación está en [.kiro/specs/football-card-portfolio](.kiro/specs/football-card-portfolio).
Lo que se decidió al implementarla, en sus
[notas de implementación](.kiro/specs/football-card-portfolio/implementation-notes.md).

## Puesta en marcha

Requisitos: Node.js 22 o superior (se ha desarrollado y probado con Node 26).

```bash
npm install
npm run dev:local
```

Abre <http://localhost:5173> y entra con `ana@cromoteca.dev` / `Password123!`.

`dev:local` no necesita Docker: arranca un PostgreSQL 15 real embebido, un Redis simulado en proceso,
guarda las imágenes en disco y usa precios simulados. Los datos quedan en `backend/.local`; para
empezar de cero, para la aplicación y borra esa carpeta.

### Con Docker

Usa los servicios del diseño: PostgreSQL, Redis y MinIO.

```bash
docker compose up -d
cp .env.example backend/.env
npm run db:migrate -w backend
npm run db:seed -w backend
npm run dev
```

La consola de MinIO queda en <http://localhost:9001>.

## Comandos

| Comando                        | Qué hace                                       |
| ------------------------------ | ---------------------------------------------- |
| `npm run dev:local`            | Toda la aplicación, sin Docker                 |
| `npm run dev`                  | Backend y frontend contra los servicios Docker |
| `npm test`                     | Tests del backend y del frontend               |
| `npm run test:e2e -w frontend` | Tests E2E con el Chrome del sistema            |
| `npm run typecheck`            | Comprobación de tipos                          |
| `npm run lint`                 | ESLint                                         |
| `npm run format`               | Prettier                                       |
| `npm run build`                | Build de producción                            |

Los tests de integración del backend arrancan su propio PostgreSQL embebido. Para usar otro servidor,
define `TEST_DATABASE_URL`. Los tests E2E usan la aplicación local y dejan en ella los usuarios y
colecciones de prueba que crean: borra `backend/.local` para volver a los datos de demostración.

## Estructura

```text
backend/
  prisma/            Esquema, migraciones y datos de demostración
  src/
    routes/          Endpoints REST
    services/        Lógica de negocio
    services/price/  Agregación de precios y proveedores de mercado
    storage/         Almacenamiento de imágenes (S3/MinIO o disco)
    lib/, middleware/
  test/              Tests unitarios y de integración
  openapi.yaml       Especificación de la API
frontend/
  src/
    api/             Cliente HTTP y RTK Query
    features/        Una carpeta por área: auth, cards, search, album...
    components/      Componentes comunes
  e2e/               Tests con Playwright
deploy/              Configuración de Nginx y variables de producción
docs/                Guía de despliegue y manual de usuario
```

## Documentación

- API interactiva: <http://localhost:3000/api/docs>, con la API en marcha.
- [Guía de despliegue](docs/despliegue.md)
- [Manual de usuario](docs/manual-usuario.md)
