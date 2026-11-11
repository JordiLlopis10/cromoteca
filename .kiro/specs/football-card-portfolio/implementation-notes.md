# Notas de implementación

Qué cambió respecto a `requirements.md`, `design.md` y `tasks.md`, y qué queda por decidir. Estos tres
documentos no se han modificado, salvo las casillas de `tasks.md`.

## Pendiente de decisión

| Tema | Situación | Qué hay que decidir |
| --- | --- | --- |
| Wallapop y Vinted | No tienen API pública de búsqueda. El diseño cuenta con ellas. Los adaptadores están escritos y probados con respuestas simuladas, pero desactivados, y su formato no se ha validado contra ningún servicio real. | De dónde obtener esos precios, o prescindir de ellos. Usar sus API internas puede incumplir sus condiciones de uso. |
| Ventas de eBay | La API Browse solo da anuncios activos. Las ventas requieren Marketplace Insights, de acceso restringido. Implementado tras `EBAY_INSIGHTS_ENABLED`. | Solicitar el acceso. Sin él, Req 4.6 no tendrá ventas reales. |
| Imagen de MinIO | `minio/minio` y `minio/mc` ya no existen en Docker Hub. Se usa `pgsty/minio`, una compilación comunitaria, fijada a una versión. | Aceptarla, o usar AWS S3 u otro servicio compatible. |
| Cuentas vinculadas | Sin verificación de email, alguien podría registrar el email de otra persona con contraseña antes de que esa persona entre con Google: la cuenta se vincularía y la contraseña seguiría válida. | Añadir verificación de email si la aplicación deja de ser personal. |

## Problemas abiertos

| Problema | Detalle | Estado |
| --- | --- | --- |
| Tests del frontend en rojo (2026-11-11) | 106 de 157 fallaban con `Invalid Chai property: toBeInTheDocument`. Con Vitest 5.1, `@testing-library/jest-dom/vitest` se carga fuera del ejecutor de módulos de Vitest y registra sus matchers en otra instancia de `expect`, no en la que usan los tests. | Resuelto: `src/test/setup.ts` registra los matchers con `expect.extend(matchers)` desde `@testing-library/jest-dom/matchers`. 157/157 en verde en tres ejecuciones seguidas. |
| Backend | Typecheck sin errores y 371/371 tests (unitarios e integración) en verde el 2026-11-11. | OK |
| Git | El proyecto estuvo sin versionar hasta el 2026-11-11. | Resuelto: repositorio privado en GitHub (`JordiLlopis10/cromoteca`). |

## Sin verificar

| Elemento | Cómo se ha probado | Qué falta |
| --- | --- | --- |
| Dockerfile, Compose y Nginx (tareas 33.x) | Sintaxis YAML y existencia de las imágenes. El build de producción funciona fuera de contenedores. | Ejecutarlos: el equipo de desarrollo no tiene Docker. |
| Redis real | Con `ioredis-mock` y simulando caídas. | Ejecutar con Redis 7. |
| MinIO | `S3Storage` y el flujo de imágenes contra `s3rver`, un servidor S3 por HTTP, en una prueba puntual. `PutBucketPolicy` solo con mocks. | Ejecutar con MinIO. |
| Google OAuth | Toda la lógica salvo el intercambio real con Google. | Probar con credenciales reales. |
| eBay | Con respuestas simuladas según su documentación. | Probar con credenciales reales. |

## Contradicciones entre documentos

| Tema | Documentos | Decisión |
| --- | --- | --- |
| Caducidad de la sesión | Req 1.5 (inactividad) frente a Req 13.7 y diseño (ventana fija) | Ventana fija de 24 h. Cumple también Req 1.5. |
| Inversión total | Req 6.8 y tarea 14.2 (compras + sobres) frente a Req 15.2 y 15.4 (solo compras) | Compras + sobres, con el desglose de cada parte. |
| Coste de sobre sin indicar | Req 6.4 (guardar 0.00) frente al CHECK del diseño (mínimo 0.01) | El CHECK admite 0. La API sigue exigiendo 0.01 si se indica un coste. |
| Ventas | Req 4.6 (90 días) frente a diseño (30 días) | Estadísticas de 30 días y ventas de 90. El histórico se conserva 90 días, no 30. |
| Búsqueda parcial | Req 3.7 (contiene) frente al SQL del diseño (empieza por) | Contiene. |
| Fuente de adquisición | Req 2.3 (texto de 200) frente a Req 6.1 (dos valores) | Dos valores. |
| Reintentos | Req 8.4 (3 reintentos, 2 s fijos) frente a diseño (espera exponencial) | Lo que dice el requisito. |
| Tras registrarse | Tarea 19.2 (`/login`) frente a E2E del diseño (`/dashboard`) | `/dashboard`: la API ya devuelve la sesión. |
| Nombre de la tabla | Diseño (`wishlist`) frente a tareas (`wishlist_items`) | `wishlist_items`. |
| Ranuras por página | "Exactamente 9" frente al algoritmo del diseño | La última página solo tiene los números que existen. |

## Huecos completados

| Hueco | Solución |
| --- | --- |
| Req 7 (agrupación) no tenía tareas ni endpoint | `GET /api/cards/grouped?by=` y selector en la página de cromos. |
| Req 5.6 y 5.7 (deseado/necesitado) no tenían dónde guardarse | Columna `status` en `wishlist_items`. |
| Sin endpoints de colecciones, necesarios para el selector del álbum | `GET` y `POST /api/collections`. `POST /api/cards` da de alta la colección si no existe. |
| Req 8.6 (conservar datos si falla la escritura) no tenía tarea | Cola en `localStorage` por usuario. Las imágenes no se conservan. |
| Req 12.5: pedir el precio de 500 cromos en una llamada no cabe en 5 s | `GET /api/wishlist` solo incluye lo que hay en caché; el resto se pide con `GET /api/wishlist/:id/price`, página a página. |
| Las colecciones pertenecen a un catálogo común, no a un usuario (tarea 11.1 decía lo contrario) | Se mantiene el catálogo común del diseño. Cualquier usuario puede añadir colecciones y nadie puede editarlas. |
| La imagen era obligatoria en el esquema pero opcional en el resto | Las columnas de URL admiten NULL. |
| Duplicados: `UNIQUE` no detecta filas con número NULL | Comprobación en el servicio. Mismo número, o mismo jugador, equipo y temporada si alguno no tiene número. |

## Errores del diseño corregidos

| Problema | Corrección |
| --- | --- |
| Un JWT RS256 mide unos 580 caracteres y `sessions.token` era `VARCHAR(500)` | Se guarda su SHA-256, que además evita tener tokens en claro. |
| Con TTL de 24 h en Redis nunca habría caché antigua que mostrar (Req 4.9) | Frescura de 24 h y retención de 7 días. |
| Reutilizar la instancia de Sharp aplicaba el recorte 300x300 a la versión optimizada | Una instancia por versión. |
| Bajar la calidad a 80 no garantizaba los 2 MB (Req 10.4) | Sigue reduciendo calidad y tamaño hasta cumplirlo. |
| El nombre del CSV no seguía `YYYYMMDD_HHMMSS` (Req 14.4) | Corregido. |
| `Math.min()` sin datos devuelve `Infinity` | Devuelve 0. |
| bcrypt ignora lo que pasa de 72 bytes y se admiten 128 caracteres | SHA-256 antes de bcrypt. |
| Los filtros `%` y `_` actuaban como comodines | Se escapan. |
| Sumas de importes en monedas distintas | Se agrupan por moneda. Sin conversión, los precios de mercado solo se agregan en una moneda. |
| Token de Google en la query de la URL (tarea 19.3) | Va en el fragmento (`#token=`): no llega a registros de servidores. |

## Otras decisiones

- **Precios simulados:** `PRICE_PROVIDER_MOCK=true` activa un proveedor de datos inventados. La interfaz lo indica siempre y sus datos se borran al arrancar sin él.
- **Modo sin Docker:** `npm run dev:local`, con PostgreSQL 15 embebido, Redis simulado e imágenes en disco. Los tests de integración usan ese PostgreSQL en lugar de Testcontainers.
- **Top 5 y valor estimado (Req 15.9):** usan la media de 30 días del histórico guardado. Consultar los mercados para toda la colección en cada visita no es viable, así que solo cuentan los cromos cuya ficha se ha abierto.
- **Precio de cromos deseados:** el catálogo no sabe qué jugador es cada número, así que se busca por colección y número, y es menos preciso. La caché de búsquedas del diseño no se implementó: los índices bastan y evita resultados desactualizados.
- **Cromos sin número:** cuentan para la completitud pero no aparecen en el álbum.
- **Req 8.9 (recuperación parcial):** el listado es paginado y cada página carga entera o falla con opción de reintentar.
- **Req 8.11:** las claves foráneas impiden que exista un cromo sin usuario, así que el caso no puede darse.
- **Versiones:** Node 26 en lugar de 20 (fin de soporte en abril de 2026). Prisma 7.10, porque `latest` es una RC de la 8. TypeScript 5.9, porque `ts-jest` no admite la 7. Se mantienen React 18, MUI 5, React Router 6 y Express 4 del diseño.
- **Tests del frontend:** Vitest en lugar de Jest, por integrarse con Vite.
- **Redux:** solo hay slice para `auth`; los datos del servidor los gestiona RTK Query.
- **Fuera de alcance:** k6, Prometheus, Grafana y PM2 aparecen en el diseño pero no en las tareas.
