# Guía de despliegue

Cómo poner Cromoteca en producción con Docker Compose en un servidor propio.

> **Estado:** los Dockerfile y `docker-compose.prod.yml` están escritos y revisados, pero todavía no
> se han ejecutado: se prepararon en un equipo sin Docker. El build de producción de la aplicación sí
> está probado fuera de contenedores. En el primer despliegue, comprueba cada paso.

## Qué se despliega

| Servicio   | Función                                                        |
| ---------- | -------------------------------------------------------------- |
| `nginx`    | Entrada pública: HTTPS, límite de peticiones y reparto interno |
| `frontend` | Aplicación web estática                                        |
| `backend`  | API                                                            |
| `migrate`  | Aplica las migraciones de la base de datos y termina           |
| `postgres` | Base de datos                                                  |
| `redis`    | Sesiones y caché de precios                                    |
| `minio`    | Almacenamiento de imágenes                                     |

Solo `nginx` publica puertos: el 80 redirige al 443.

## Requisitos

- Docker con Compose v2.
- Un dominio que apunte al servidor.
- Un certificado TLS para ese dominio.

## Pasos

### 1. Variables de entorno

```bash
cp deploy/.env.production.example .env
```

Completa `.env`:

- `DOMAIN`: el dominio, sin `https://`.
- `POSTGRES_PASSWORD` y `MINIO_ROOT_PASSWORD`: genéralas con `openssl rand -hex 32`.
- `JWT_PRIVATE_KEY` y `JWT_PUBLIC_KEY`: genéralas con `npm run keys:generate -w backend` y copia las
  dos líneas que imprime. Sin ellas la API no arranca. Si las cambias, se cierran todas las sesiones.

### 2. Certificado

Deja los archivos en `deploy/nginx/certs/`:

- `fullchain.pem`
- `privkey.pem`

Para una prueba sin dominio puedes generar uno autofirmado:

```bash
openssl req -x509 -nodes -newkey rsa:2048 -days 30 -subj "/CN=localhost" \
  -keyout deploy/nginx/certs/privkey.pem -out deploy/nginx/certs/fullchain.pem
```

### 3. Arranque

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Las migraciones se aplican solas antes de arrancar la API, y la API crea el bucket de imágenes con
lectura pública la primera vez.

### 4. Comprobación

```bash
curl https://TU_DOMINIO/api/health
```

Debe responder `{"status":"ok"}`. Después crea una cuenta y añade un cromo con imagen: así se
comprueban la base de datos, Redis y el almacenamiento de una vez.

## Actualizar

```bash
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

## Copias de seguridad

Guarda periódicamente los volúmenes `pgdata` y `miniodata`. Para la base de datos:

```bash
docker compose -f docker-compose.prod.yml exec postgres \
  pg_dump -U cromoteca cromoteca > backup.sql
```

`redisdata` no hace falta: las sesiones también están en PostgreSQL y los precios se vuelven a obtener.

## Servicios externos

Todos son opcionales. Sin ellos, la aplicación funciona y solo se desactiva esa función.

### Google OAuth

1. En [Google Cloud Console](https://console.cloud.google.com/apis/credentials), crea un ID de cliente
   OAuth de tipo aplicación web.
2. Añade como URI de redirección `https://TU_DOMINIO/api/auth/google/callback`.
3. Define `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` en `.env`.

### eBay

1. Crea una aplicación en [eBay Developers](https://developer.ebay.com) y obtén las claves de
   producción.
2. Define `EBAY_CLIENT_ID` y `EBAY_CLIENT_SECRET` en `.env`.

Con esto se obtienen los anuncios activos, mediante la API Browse. Los precios de **venta** requieren
la API Marketplace Insights, que eBay concede bajo solicitud. Si te la aprueban, define
`EBAY_INSIGHTS_ENABLED=true`.

### Wallapop y Vinted

No ofrecen API pública de búsqueda, así que vienen desactivados. Los adaptadores existen y se activan
definiendo `WALLAPOP_API_URL` y `VINTED_API_URL`, pero antes hay que decidir de dónde se obtienen los
datos, comprobar sus condiciones de uso y validar el formato de respuesta.

### Precios simulados

Con `PRICE_PROVIDER_MOCK=true` la aplicación inventa precios y lo indica en pantalla. Sirve para
demostraciones. Al arrancar con el valor `false`, la API borra los precios simulados guardados.

## Almacenamiento de imágenes

El proyecto de MinIO ya no publica imágenes oficiales en Docker Hub. `docker-compose.prod.yml` usa
`pgsty/minio`, una compilación mantenida por la comunidad, fijada a una versión concreta.

Para usar AWS S3 en su lugar, quita el servicio `minio` y en el servicio `backend`:

- Elimina `S3_ENDPOINT`.
- Define `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` y `S3_FORCE_PATH_STYLE: 'false'`.
- Define `CDN_BASE_URL` con la URL pública del bucket.

En AWS el bucket debe existir y permitir la lectura de sus objetos. Quita también el bloque
`location /images/` de `deploy/nginx/nginx.conf`.
