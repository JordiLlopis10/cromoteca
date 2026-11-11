# Implementation Plan: Football Card Portfolio Management Platform

## Overview

Este plan de implementación cubre el desarrollo completo de una plataforma web para gestionar colecciones de cromos de fútbol. El sistema incluye autenticación multi-método, gestión avanzada de cromos con carga de imágenes, búsqueda con respuesta sub-2-segundos, agregación de precios desde múltiples marketplaces, visualización de álbum digital, y capacidades de exportación de datos. La arquitectura de tres capas utiliza React + TypeScript en el frontend, Node.js + Express + TypeScript en el backend, PostgreSQL para persistencia, Redis para caché, y MinIO/S3 para almacenamiento de imágenes.

## Tasks

- [x] 1. Configurar estructura del proyecto y entorno de desarrollo
  - Inicializar repositorio Git con estructura de monorepo (frontend/ y backend/)
  - Configurar Docker Compose con PostgreSQL 15, Redis 7, y MinIO
  - Configurar variables de entorno (.env.example con claves necesarias)
  - Configurar ESLint y Prettier para TypeScript
  - Documentar comandos de inicio rápido en README.md
  - _Requirements: Requisitos 1-15 (prerequisito para todos)_

- [x] 2. Configurar base de datos PostgreSQL y esquema
  - [x] 2.1 Crear script de migración inicial con Prisma
    - Definir esquema para tablas: users, sessions, cards, collections, price_history, wishlist_items
    - Configurar índices: (user_id, player_name), (user_id, collection_name), (user_id, team)
    - Configurar restricciones de integridad referencial
    - _Requirements: Requisito 8.10_
  
  - [x] 2.2 Crear scripts de seed data para desarrollo
    - Generar datos de prueba: 3 usuarios, 200 cromos distribuidos en 5 colecciones
    - Incluir variedad de fuentes de adquisición (comprados y apertura de sobre)
    - Incluir entradas de lista de deseos con diferentes prioridades
    - _Requirements: N/A (herramienta de desarrollo)_
  
  - [x] 2.3 Configurar Prisma Client y conexión
    - Configurar Prisma Client con TypeScript
    - Implementar pool de conexiones (max 20 conexiones)
    - Configurar timeout de consultas (10 segundos)
    - _Requirements: Requisito 8.7_

- [x] 3. Implementar Authentication Service
  - [x] 3.1 Implementar registro con email/contraseña
    - Validar email y contraseña (8-128 caracteres)
    - Hashear contraseñas con bcrypt (cost factor 12)
    - Crear registro de usuario en tabla users
    - _Requirements: Requisito 1.1_
  
  - [x] 3.2 Implementar login con email/contraseña
    - Validar credenciales contra base de datos
    - Implementar rate limiting (5 intentos fallidos = 15 minutos de bloqueo)
    - Generar token JWT con RS256 y tiempo de expiración de 24 horas
    - _Requirements: Requisitos 1.1, 1.2, 1.8_
  
  - [x] 3.3 Implementar Google OAuth
    - Configurar Passport.js con estrategia google-oauth20
    - Crear endpoint /api/auth/google para iniciar flujo OAuth
    - Crear endpoint /api/auth/google/callback para procesar respuesta
    - Implementar timeout de 300 segundos para flujo OAuth
    - _Requirements: Requisitos 1.3, 1.4, 1.6, 1.7_
  
  - [x] 3.4 Implementar gestión de sesiones con Redis
    - Almacenar tokens de sesión en Redis con TTL de 24 horas
    - Implementar middleware de validación de sesión
    - Crear endpoint /api/auth/logout para terminar sesión
    - Implementar limpieza automática de sesiones expiradas
    - _Requirements: Requisitos 1.5, 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7_
  
  - [x]* 3.5 Escribir tests unitarios para Authentication Service
    - Test de registro exitoso y casos de error
    - Test de login con credenciales válidas e inválidas
    - Test de rate limiting después de 5 intentos fallidos
    - Test de expiración de sesión después de 24 horas
    - _Requirements: Requisitos 1.1-1.8, 13.1-13.7_

- [x] 4. Checkpoint - Verificar autenticación funcional
  - Asegurar que todos los tests pasen, hacer preguntas al usuario si surgen dudas.

- [x] 5. Implementar Image Processing Service
  - [x] 5.1 Implementar validación de imágenes
    - Validar formato (JPEG, PNG, WEBP)
    - Validar tamaño máximo (10 MB)
    - Detectar archivos corruptos con Sharp
    - _Requirements: Requisitos 2.2, 2.7, 10.1, 10.2, 10.8_
  
  - [x] 5.2 Implementar generación de thumbnails
    - Usar Sharp para redimensionar a 300x300 píxeles con fit: cover
    - Convertir a formato WEBP con quality: 85
    - _Requirements: Requisito 10.3_
  
  - [x] 5.3 Implementar generación de versiones optimizadas
    - Redimensionar a máximo 1920 píxeles en el borde más largo
    - Convertir a WEBP con quality: 90
    - Reducir calidad a 80 si excede 2 MB
    - _Requirements: Requisito 10.4_
  
  - [x] 5.4 Implementar carga a MinIO/S3
    - Configurar cliente S3 (AWS SDK o MinIO SDK)
    - Cargar 3 versiones en paralelo: original, thumbnail, optimized
    - Implementar timeout de 60 segundos para carga completa
    - Retornar URLs de CDN para las 3 versiones
    - _Requirements: Requisitos 10.9, 10.10_
  
  - [x] 5.5 Implementar eliminación de imágenes
    - Eliminar las 3 versiones de S3 cuando se elimina un cromo
    - Manejar errores si algún archivo no existe
    - _Requirements: N/A (operación de limpieza)_
  
  - [x]* 5.6 Escribir tests unitarios para Image Processing Service
    - Test de validación con formatos válidos e inválidos
    - Test de validación de tamaño (archivos < 10MB y > 10MB)
    - Test de generación de thumbnail (verificar dimensiones 300x300)
    - Test de generación de versión optimizada (verificar tamaño < 2MB)
    - _Requirements: Requisitos 2.2, 2.7, 10.1-10.4, 10.8-10.10_

- [x] 6. Implementar Card Management Service
  - [x] 6.1 Implementar creación de cromos
    - Validar metadatos requeridos (playerName, team, season, collectionName, acquisitionSource)
    - Validar rangos: playerName (max 100 chars), team (max 50 chars), season (4 dígitos), collectionName (max 100 chars)
    - Validar purchasePrice (0.01-999999.99) si acquisitionSource es "purchased"
    - Validar packCost (0.01-999999.99) opcional si acquisitionSource es "pack_opening"
    - Detectar duplicados (mismo jugador, equipo, temporada, colección)
    - Llamar a Image Processing Service para cargar imagen
    - Persistir cromo en tabla cards con timeout de 1 segundo
    - Implementar reintentos (3 intentos con 2 segundos entre cada uno)
    - _Requirements: Requisitos 2.1, 2.3, 2.4, 2.5, 2.6, 2.9, 6.1, 6.2, 6.3, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_
  
  - [x] 6.2 Implementar actualización de cromos
    - Validar que el cromo pertenece al usuario autenticado
    - Aplicar mismas validaciones que en creación
    - Actualizar timestamp updatedAt
    - Persistir cambios con timeout de 1 segundo
    - _Requirements: Requisitos 8.2, 8.3, 8.4_
  
  - [x] 6.3 Implementar eliminación de cromos
    - Validar que el cromo pertenece al usuario autenticado
    - Llamar a Image Processing Service para eliminar imágenes
    - Eliminar registro de tabla cards
    - _Requirements: N/A (operación CRUD estándar)_
  
  - [x] 6.4 Implementar obtención de cromo individual
    - Validar que el cromo pertenece al usuario autenticado
    - Retornar cromo con todas sus propiedades
    - _Requirements: N/A (operación CRUD estándar)_
  
  - [x] 6.5 Implementar listado de cromos con paginación
    - Soportar parámetros page y limit (default 50, max 100)
    - Retornar totalPages y totalCount
    - Ordenar por createdAt DESC
    - Completar en < 10 segundos
    - _Requirements: Requisito 8.7_
  
  - [x] 6.6 Implementar filtrado de cromos por colección
    - Filtrar cromos por collectionId
    - Retornar todos los cromos de la colección ordenados por sequenceNumber ASC
    - _Requirements: Requisito 2.8_
  
  - [x]* 6.7 Escribir tests unitarios para Card Management Service
    - Test de creación exitosa con metadatos válidos
    - Test de rechazo por campos faltantes
    - Test de rechazo por valores fuera de rango (precio, longitudes de string)
    - Test de detección de duplicados
    - Test de actualización exitosa
    - Test de eliminación exitosa
    - _Requirements: Requisitos 2.1-2.9, 6.1-6.3, 8.1-8.7_

- [x] 7. Checkpoint - Verificar gestión de cromos funcional
  - Asegurar que todos los tests pasen, hacer preguntas al usuario si surgen dudas.

- [x] 8. Implementar Search Engine Service
  - [x] 8.1 Implementar construcción de consultas de búsqueda
    - Aceptar filtros opcionales: playerName, team, season, collectionName, acquisitionSource
    - Validar longitud mínima de 2 caracteres para búsquedas parciales
    - Construir consulta SQL con prepared statements
    - _Requirements: Requisitos 3.2, 3.7, 3.8, 3.9_
  
  - [x] 8.2 Implementar ejecución de búsqueda
    - Ejecutar consulta SQL con ILIKE para case-insensitive matching
    - Aplicar LIMIT 100 para limitar resultados
    - Implementar timeout de 2 segundos
    - Medir tiempo de ejecución
    - _Requirements: Requisitos 3.1, 3.3, 3.4, 3.10, 3.12_
  
  - [x] 8.3 Implementar manejo de resultados
    - Retornar resultados con totalCount, hasMore, executionTime
    - Incluir propiedades de cromo: imagen, playerName, team, season, collectionName, acquisitionSource
    - Manejar caso de cero resultados con mensaje apropiado
    - Manejar timeout con mensaje de error
    - _Requirements: Requisitos 3.5, 3.6, 3.11, 3.12_
  
  - [x]* 8.4 Escribir tests unitarios para Search Engine Service
    - Test de búsqueda por playerName (partial match)
    - Test de búsqueda por múltiples filtros simultáneos
    - Test de búsqueda sin resultados
    - Test de validación de longitud mínima (2 caracteres)
    - Test de límite de 100 resultados
    - _Requirements: Requisitos 3.1-3.12_

- [-] 9. Implementar Price Aggregator Service
  - [x] 9.1 Implementar integración con eBay API
    - Configurar cliente HTTP con API key de eBay
    - Construir query de búsqueda: "{playerName} {team} {collectionName} {season}"
    - Implementar timeout de 3 segundos
    - Parsear respuestas y extraer precios con metadata (amount, currency, source, listingType, timestamp, url)
    - Manejar errores y retornar array vacío en caso de fallo
    - _Requirements: Requisitos 4.1, 4.3_
  
  - [-] 9.2 Implementar integración con Wallapop API
    - Configurar cliente HTTP para Wallapop
    - Aplicar rate limiting conservador (100 requests/minuto)
    - Implementar timeout de 3 segundos
    - Parsear respuestas y extraer precios con metadata
    - _Requirements: Requisitos 4.1, 4.3_
  
  - [-] 9.3 Implementar integración con Vinted API
    - Configurar cliente HTTP para Vinted
    - Aplicar rate limiting (1000 requests/hora)
    - Implementar timeout de 3 segundos
    - Parsear respuestas y extraer precios con metadata
    - _Requirements: Requisitos 4.1, 4.3_
  
  - [x] 9.4 Implementar agregación de precios
    - Ejecutar fetch de las 3 fuentes en paralelo con Promise.allSettled
    - Combinar resultados de todas las fuentes exitosas
    - Si todas fallan y hay caché, retornar datos stale
    - Si al menos una fuente tiene éxito, proceder con agregación
    - _Requirements: Requisitos 4.3, 4.4, 4.5, 4.9_
  
  - [x] 9.5 Implementar cálculos estadísticos de precios
    - Filtrar precios de últimos 30 días
    - Separar sales y listings
    - Calcular average, min, max de precios
    - Retornar dentro de 5 segundos totales
    - _Requirements: Requisitos 4.2, 11.2, 11.3, 11.4_
  
  - [x] 9.6 Implementar caché de precios en Redis
    - Almacenar precios agregados con TTL de 24 horas
    - Usar cache key: "prices:{cardId}"
    - Retornar caché si tiene < 24 horas
    - Invalidar caché después de fetch exitoso
    - _Requirements: Requisitos 4.7, 4.8, 4.9_
  
  - [x] 9.7 Implementar almacenamiento de historial de precios
    - Guardar cada punto de precio en tabla price_history
    - Incluir cardId, amount, currency, source, listingType, timestamp
    - Mantener últimos 30 días de datos
    - _Requirements: Requisitos 11.1, 11.2_
  
  - [x] 9.8 Implementar recuperación de historial de precios
    - Consultar tabla price_history para últimos N días (default 30)
    - Agrupar por día calendario
    - Calcular estadísticas diarias: average, min, max
    - Manejar casos con datos limitados (< 7 días)
    - Manejar caso sin datos históricos
    - _Requirements: Requisitos 11.5, 11.6, 11.7_
  
  - [x]* 9.9 Escribir tests unitarios para Price Aggregator Service
    - Test de agregación exitosa con las 3 fuentes respondiendo
    - Test de agregación parcial con 1-2 fuentes fallando
    - Test de retorno de caché cuando todas las fuentes fallan
    - Test de cálculos estadísticos (average, min, max)
    - Test de caché (retornar caché si < 24 horas, refresh si > 24 horas)
    - _Requirements: Requisitos 4.1-4.9, 11.1-11.7_

- [x] 10. Checkpoint - Verificar búsqueda y precios funcionales
  - Asegurar que todos los tests pasen, hacer preguntas al usuario si surgen dudas.

- [x] 11. Implementar Album Viewer Service
  - [x] 11.1 Implementar obtención de página de álbum
    - Validar que collectionId existe y pertenece al usuario
    - Calcular pagination: totalPages = ceil(totalCards / 9)
    - Validar que page está entre 1 y totalPages
    - _Requirements: Requisito 5.1_
  
  - [x] 11.2 Implementar construcción de slots de álbum
    - Calcular startSequence y endSequence para la página
    - Fetch cromos owned con sequenceNumber en rango
    - Fetch wishlist entries con sequenceNumber en rango
    - Construir array de 9 slots con card/isEmpty/wishlistEntry
    - _Requirements: Requisitos 5.2, 5.3, 5.4_
  
  - [x] 11.3 Implementar navegación de paginación
    - Implementar botón "siguiente página" (disabled si currentPage === totalPages)
    - Implementar botón "página anterior" (disabled si currentPage === 1)
    - Retornar currentPage y totalPages en respuesta
    - _Requirements: Requisitos 5.8, 5.9, 5.10, 5.11, 5.12_
  
  - [x] 11.4 Implementar cálculo de completitud de colección
    - Calcular ownedCards count para la colección
    - Calcular completionPercentage = (ownedCards / totalCards) × 100
    - Formatear con 1 decimal
    - _Requirements: Requisitos 15.5, 15.6_
  
  - [x]* 11.5 Escribir tests unitarios para Album Viewer Service
    - Test de obtención de página con cromos owned y empty slots
    - Test de navegación (primera página, página intermedia, última página)
    - Test de cálculo de completionPercentage
    - Test de validación de página fuera de rango
    - _Requirements: Requisitos 5.1-5.12, 15.5, 15.6_

- [x] 12. Implementar Wishlist Service
  - [x] 12.1 Implementar agregar cromo a wishlist
    - Validar que el cromo no está ya owned (consultar tabla cards)
    - Validar que el cromo no está ya en wishlist
    - Crear entrada en tabla wishlist_items con prioridad (default: "medium")
    - _Requirements: Requisitos 5.5, 5.6, 5.7, 12.1, 12.7, 12.8_
  
  - [x] 12.2 Implementar obtención de wishlist
    - Fetch todos los wishlist_items del usuario (max 500 elementos)
    - Soportar filtro opcional por prioridad
    - Incluir información de colección (collectionName)
    - Fetch precios de mercado para cada cromo deseado
    - Manejar caso donde precios no están disponibles
    - _Requirements: Requisitos 12.2, 12.5, 12.6, 12.9_
  
  - [x] 12.3 Implementar actualizar prioridad de wishlist
    - Validar que el wishlist_item pertenece al usuario
    - Actualizar priority ("low", "medium", "high")
    - _Requirements: Requisito 12.6_
  
  - [x] 12.4 Implementar eliminar de wishlist
    - Validar que el wishlist_item pertenece al usuario
    - Eliminar entrada de tabla wishlist_items
    - _Requirements: Requisito 12.4_
  
  - [x] 12.5 Implementar auto-eliminación de wishlist al adquirir cromo
    - En Card Management Service, al crear nuevo cromo, verificar si existe en wishlist
    - Si existe, eliminar entrada de wishlist_items
    - _Requirements: Requisito 12.3_
  
  - [x]* 12.6 Escribir tests unitarios para Wishlist Service
    - Test de agregar cromo a wishlist exitosamente
    - Test de rechazo si cromo ya está owned
    - Test de rechazo si cromo ya está en wishlist
    - Test de auto-eliminación al adquirir cromo
    - Test de actualización de prioridad
    - _Requirements: Requisitos 5.5-5.7, 12.1-12.9_

- [x] 13. Implementar Export Service
  - [x] 13.1 Implementar generación de CSV
    - Fetch todos los cromos del usuario ordenados por collectionName ASC, season DESC, playerName ASC
    - Construir header CSV: "player,team,season,collection,acquisition_source,price,currency"
    - Construir rows CSV con escape de valores que contienen coma, comillas o newline
    - Determinar precio según acquisitionSource (purchasePrice o packCost)
    - _Requirements: Requisitos 14.1, 14.2, 14.3_
  
  - [x] 13.2 Implementar descarga de archivo
    - Generar filename con timestamp: "collection_export_YYYYMMDD_HHMMSS.csv"
    - Retornar CSV con Content-Type: "text/csv; charset=utf-8"
    - Completar en < 10 segundos para colecciones hasta 10,000 cromos
    - _Requirements: Requisitos 14.4, 14.5, 14.6_
  
  - [x] 13.3 Implementar streaming para colecciones grandes
    - Para colecciones > 10,000 cromos, usar streaming con batches de 1000
    - Mostrar advertencia si colección > 10,000 cromos
    - _Requirements: Requisito 14.7_
  
  - [x] 13.4 Implementar manejo de casos edge
    - Colección vacía: retornar CSV solo con header
    - Error en generación: retornar mensaje de error con opción de reintentar
    - _Requirements: Requisitos 14.8, 14.9_
  
  - [x]* 13.5 Escribir tests unitarios para Export Service
    - Test de generación CSV con datos válidos
    - Test de escape CSV (valores con coma, comillas, newline)
    - Test de colección vacía (solo header)
    - Test de formato de filename con timestamp
    - _Requirements: Requisitos 14.1-14.9_

- [x] 14. Implementar Statistics Service
  - [x] 14.1 Implementar cálculo de estadísticas de colección
    - Calcular totalCards count
    - Calcular conteo por acquisitionSource (purchased vs pack_opening)
    - Calcular completionPercentage por colección
    - Actualizar estadísticas dentro de 2 segundos tras agregar/eliminar cromos
    - _Requirements: Requisitos 15.1, 15.7, 15.8, 15.12_
  
  - [x] 14.2 Implementar cálculo de inversión total
    - Sumar purchasePrice de cromos con acquisitionSource "purchased"
    - Sumar packCost de cromos con acquisitionSource "pack_opening"
    - Excluir cromos sin precio/costo
    - Formatear con 2 decimales
    - _Requirements: Requisitos 6.8, 6.9, 15.2, 15.3, 15.4_
  
  - [x] 14.3 Implementar identificación de top 5 cromos más valiosos
    - Fetch precios de mercado actuales de Price Aggregator
    - Ordenar por precio descendente
    - Retornar top 5 (o todos si < 5 tienen precios)
    - Manejar caso donde ningún cromo tiene precios de mercado
    - _Requirements: Requisitos 15.9, 15.10, 15.11_
  
  - [x]* 14.4 Escribir tests unitarios para Statistics Service
    - Test de cálculo de totalCards
    - Test de cálculo de inversión total con cromos purchased y pack_opening
    - Test de cálculo de completionPercentage
    - Test de identificación de top 5 cromos más valiosos
    - Test de actualización de estadísticas en < 2 segundos
    - _Requirements: Requisitos 6.8-6.9, 15.1-15.12_

- [x] 15. Checkpoint - Verificar servicios backend completos
  - Asegurar que todos los tests pasen, hacer preguntas al usuario si surgen dudas.

- [x] 16. Implementar API REST endpoints
  - [x] 16.1 Implementar endpoints de autenticación
    - POST /api/auth/register
    - POST /api/auth/login
    - GET /api/auth/google
    - GET /api/auth/google/callback
    - POST /api/auth/logout
    - GET /api/auth/session
    - _Requirements: Requisitos 1.1-1.8_
  
  - [x] 16.2 Implementar middleware de autenticación
    - Validar token JWT en header Authorization
    - Extraer userId del token
    - Inyectar userId en req.user
    - Retornar 401 Unauthorized si token inválido o expirado
    - _Requirements: Requisitos 13.2, 13.3, 13.5_
  
  - [x] 16.3 Implementar endpoints de gestión de cromos
    - POST /api/cards (multipart/form-data)
    - GET /api/cards?page=1&limit=50&collectionId=xxx
    - GET /api/cards/:id
    - PUT /api/cards/:id
    - DELETE /api/cards/:id
    - POST /api/cards/:id/image
    - _Requirements: Requisitos 2.1-2.9_
  
  - [x] 16.4 Implementar endpoints de búsqueda
    - POST /api/search/cards
    - _Requirements: Requisitos 3.1-3.12_
  
  - [x] 16.5 Implementar endpoints de precios
    - GET /api/prices/:cardId
    - GET /api/prices/:cardId/history?days=30
    - _Requirements: Requisitos 4.1-4.9, 11.1-11.7_
  
  - [x] 16.6 Implementar endpoints de álbum
    - GET /api/albums/:collectionId/pages/:pageNumber
    - GET /api/albums/:collectionId/metadata
    - _Requirements: Requisitos 5.1-5.12_
  
  - [x] 16.7 Implementar endpoints de wishlist
    - POST /api/wishlist
    - GET /api/wishlist?priority=high
    - PUT /api/wishlist/:id
    - DELETE /api/wishlist/:id
    - _Requirements: Requisitos 12.1-12.9_
  
  - [x] 16.8 Implementar endpoints de estadísticas
    - GET /api/statistics/collection
    - GET /api/statistics/investment
    - _Requirements: Requisitos 15.1-15.12_
  
  - [x] 16.9 Implementar endpoints de exportación
    - GET /api/export/csv
    - _Requirements: Requisitos 14.1-14.9_
  
  - [x]* 16.10 Escribir tests de integración para API endpoints
    - Test de flujo completo: registro → login → crear cromo → buscar → obtener precios
    - Test de autenticación: acceso sin token retorna 401
    - Test de manejo de errores: inputs inválidos retornan 400 con mensaje descriptivo
    - _Requirements: Requisitos 1-15 (integración end-to-end)_

- [x] 17. Implementar manejo global de errores y logging
  - [x] 17.1 Configurar Winston para logging
    - Log nivel info para operaciones exitosas
    - Log nivel error para fallos con stack traces
    - Rotar logs diariamente
    - _Requirements: N/A (infraestructura)_
  
  - [x] 17.2 Implementar middleware de manejo de errores
    - Capturar errores no manejados
    - Retornar respuesta JSON estructurada con código de error y mensaje
    - Log errores con contexto (userId, endpoint, timestamp)
    - _Requirements: N/A (infraestructura)_
  
  - [x] 17.3 Configurar Morgan para logging de HTTP requests
    - Log todas las requests con método, URL, status code, response time
    - Formato: combined en producción, dev en desarrollo
    - _Requirements: N/A (infraestructura)_

- [x] 18. Configurar frontend React con TypeScript
  - [x] 18.1 Inicializar proyecto React con Vite
    - Configurar TypeScript con strict mode
    - Configurar path aliases (@/ para src/)
    - Configurar variables de entorno (.env para API_BASE_URL)
    - _Requirements: N/A (infraestructura)_
  
  - [x] 18.2 Configurar Redux Toolkit y RTK Query
    - Crear store con slices: auth, cards, collections, wishlist
    - Configurar RTK Query API para endpoints backend
    - Configurar persistencia de auth token en localStorage
    - _Requirements: N/A (infraestructura)_
  
  - [x] 18.3 Configurar React Router v6
    - Definir rutas públicas: /login, /register
    - Definir rutas protegidas: /dashboard, /cards, /search, /album, /wishlist, /statistics, /export
    - Implementar ProtectedRoute component que valida auth token
    - _Requirements: N/A (infraestructura)_
  
  - [x] 18.4 Configurar Material-UI theme
    - Definir colores primarios y secundarios
    - Configurar tipografía
    - Configurar breakpoints responsive (mobile: <768px, tablet: 768-1023px, desktop: ≥1024px)
    - _Requirements: Requisitos 9.9, 9.10, 9.11_

- [x] 19. Implementar componentes de autenticación frontend
  - [x] 19.1 Implementar LoginPage
    - Crear EmailPasswordForm con validación (email válido, contraseña 8-128 chars)
    - Crear GoogleOAuthButton que redirige a /api/auth/google
    - Mostrar errores de autenticación devueltos por backend
    - Redirigir a /dashboard tras login exitoso
    - _Requirements: Requisitos 1.1, 1.2, 1.3_
  
  - [x] 19.2 Implementar RegisterPage
    - Crear formulario con email y contraseña
    - Validar en frontend: email válido, contraseña 8-128 chars
    - Llamar POST /api/auth/register
    - Redirigir a /login tras registro exitoso
    - _Requirements: Requisito 1.1_
  
  - [x] 19.3 Implementar OAuth callback handler
    - Crear página /auth/callback que recibe token en query params
    - Guardar token en Redux store y localStorage
    - Redirigir a /dashboard
    - Manejar errores de OAuth mostrando mensaje
    - _Requirements: Requisitos 1.4, 1.7_
  
  - [x] 19.4 Implementar logout
    - Agregar botón de logout en Navbar
    - Llamar POST /api/auth/logout
    - Limpiar token de Redux store y localStorage
    - Redirigir a /login
    - _Requirements: Requisito 13.4_
  
  - [x]* 19.5 Escribir tests para componentes de autenticación
    - Test de render de LoginPage con formulario y botón OAuth
    - Test de validación de formulario (email inválido, contraseña muy corta)
    - Test de registro exitoso
    - _Requirements: Requisitos 1.1-1.4_

- [x] 20. Implementar componentes de gestión de cromos frontend
  - [x] 20.1 Implementar CardForm component
    - Crear formulario con campos: playerName, team, season, collectionName, acquisitionSource
    - Validar en frontend: longitudes máximas, season 4 dígitos, purchasePrice rango válido
    - Agregar ImageUpload component para seleccionar archivo de imagen
    - Soportar modo create y edit
    - Llamar POST /api/cards o PUT /api/cards/:id
    - Mostrar errores de validación backend
    - _Requirements: Requisitos 2.1, 2.3, 2.4, 2.5, 2.6_
  
  - [x] 20.2 Implementar ImageUpload component
    - Permitir selección de archivo (JPEG, PNG, WEBP)
    - Validar tamaño < 10 MB en frontend
    - Mostrar preview de imagen seleccionada
    - Mostrar progress bar durante carga
    - _Requirements: Requisitos 2.2, 10.1, 10.2_
  
  - [x] 20.3 Implementar CardList component
    - Fetch cromos con GET /api/cards?page=1&limit=50
    - Mostrar en CardGrid (modo grid) o CardListItem (modo lista)
    - Implementar paginación con botones previous/next
    - Mostrar loading spinner durante fetch
    - _Requirements: Requisitos 8.7, 9.1, 9.2_
  
  - [x] 20.4 Implementar CardDetailModal component
    - Mostrar imagen optimizada, playerName, team, season, collectionName, acquisitionSource, precio
    - Fetch precios de mercado con GET /api/prices/:cardId
    - Mostrar PriceInformation component con precios agregados
    - Mostrar MarketHistory component con historial de últimos 30 días
    - Botones: Edit, Delete, Close
    - _Requirements: Requisitos 4.6, 10.6, 11.2-11.7_
  
  - [x] 20.5 Implementar PriceInformation component
    - Mostrar average, min, max de últimos 30 días
    - Mostrar listado de currentListings con source, amount, url
    - Mostrar indicador si datos son stale
    - Manejar caso sin datos de mercado
    - _Requirements: Requisitos 4.4, 4.5, 4.6, 11.3, 11.4_
  
  - [x] 20.6 Implementar MarketHistory component
    - Mostrar gráfico de línea con precios por día (últimos 30 días)
    - Usar biblioteca de gráficos (recharts o chart.js)
    - Mostrar mensaje si datos históricos limitados (< 7 días)
    - Manejar caso sin datos históricos
    - _Requirements: Requisitos 11.5, 11.6, 11.7_
  
  - [x]* 20.7 Escribir tests para componentes de gestión de cromos
    - Test de render de CardForm con todos los campos
    - Test de validación de ImageUpload (tamaño > 10MB)
    - Test de render de CardList con paginación
    - Test de render de CardDetailModal con precios
    - _Requirements: Requisitos 2.1-2.9, 4.1-4.9, 10.1-10.10, 11.1-11.7_

- [x] 21. Checkpoint - Verificar gestión de cromos frontend funcional
  - Asegurar que todos los tests pasen, hacer preguntas al usuario si surgen dudas.

- [x] 22. Implementar componentes de búsqueda frontend
  - [x] 22.1 Implementar SearchPage component
    - Layout con SearchFilters sidebar y SearchResults main area
    - Responsive: filtros colapsables en mobile
    - _Requirements: Requisitos 9.9, 9.10, 9.11_
  
  - [x] 22.2 Implementar SearchFilters component
    - Crear inputs: playerName, team, season, collectionName, acquisitionSource
    - Validar longitud mínima 2 caracteres para playerName y team
    - Aplicar debounce de 300ms en inputs de texto
    - Llamar POST /api/search/cards con filtros seleccionados
    - _Requirements: Requisitos 3.2, 3.3, 3.7, 3.8, 3.9_
  
  - [x] 22.3 Implementar SearchResults component
    - Mostrar cromos en grid con thumbnails
    - Mostrar totalCount y hasMore
    - Mostrar executionTime en milisegundos
    - Manejar caso cero resultados con mensaje
    - Manejar timeout de búsqueda con mensaje de error
    - Mostrar loading spinner durante búsqueda
    - _Requirements: Requisitos 3.1, 3.4, 3.5, 3.6, 3.11, 3.12, 10.5_
  
  - [x]* 22.4 Escribir tests para componentes de búsqueda
    - Test de render de SearchFilters con todos los inputs
    - Test de validación de longitud mínima (2 caracteres)
    - Test de render de SearchResults con resultados
    - Test de caso sin resultados
    - _Requirements: Requisitos 3.1-3.12_

- [x] 23. Implementar componentes de álbum digital frontend
  - [x] 23.1 Implementar AlbumViewerPage component
    - Fetch colecciones del usuario para CollectionSelector
    - Layout con selector arriba, grid en centro, paginación abajo
    - _Requirements: Requisito 5.1_
  
  - [x] 23.2 Implementar CollectionSelector component
    - Dropdown con todas las colecciones del usuario
    - Mostrar completionPercentage de cada colección
    - Al seleccionar colección, fetch página 1 del álbum
    - _Requirements: Requisito 5.1_
  
  - [x] 23.3 Implementar AlbumGrid component
    - Fetch GET /api/albums/:collectionId/pages/:pageNumber
    - Mostrar exactamente 9 slots en grid 3x3
    - Para slots owned: mostrar imagen de cromo
    - Para slots empty: mostrar placeholder distinto
    - Indicar slots que están en wishlist con icono o badge
    - _Requirements: Requisitos 5.1, 5.2, 5.3, 5.4_
  
  - [x] 23.4 Implementar OwnedCardSlot component
    - Mostrar thumbnail de cromo
    - Click abre CardDetailModal
    - _Requirements: Requisito 10.5_
  
  - [x] 23.5 Implementar EmptyCardSlot component
    - Mostrar placeholder (ej: silueta de cromo o número de secuencia)
    - Click muestra opciones: "Marcar como deseado" con selector de prioridad
    - Llamar POST /api/wishlist al marcar
    - _Requirements: Requisitos 5.5, 5.6, 5.7_
  
  - [x] 23.6 Implementar Pagination component
    - Botones: Previous, Next
    - Mostrar "Página X de Y"
    - Deshabilitar Previous si currentPage === 1
    - Deshabilitar Next si currentPage === totalPages
    - _Requirements: Requisitos 5.8, 5.9, 5.10, 5.11, 5.12_
  
  - [x]* 23.7 Escribir tests para componentes de álbum
    - Test de render de AlbumGrid con 9 slots
    - Test de OwnedCardSlot mostrando imagen
    - Test de EmptyCardSlot con opción de marcar como deseado
    - Test de paginación (botones disabled en primera y última página)
    - _Requirements: Requisitos 5.1-5.12_

- [x] 24. Implementar componentes de wishlist frontend
  - [x] 24.1 Implementar WishlistPage component
    - Fetch GET /api/wishlist
    - Layout con filtros y grid de cromos deseados
    - _Requirements: Requisito 12.2_
  
  - [x] 24.2 Implementar WishlistFilters component
    - Filtro por priority: All, Low, Medium, High
    - Aplicar filtro sin recargar página (filter en frontend)
    - _Requirements: Requisito 12.6_
  
  - [x] 24.3 Implementar WishlistGrid component
    - Mostrar cada wishlist item con: collectionName, sequenceNumber, priority, marketPrice
    - Mostrar loading spinner mientras se fetches precios de mercado
    - Manejar caso donde precios no están disponibles
    - Botón para cambiar priority
    - Botón para eliminar de wishlist (DELETE /api/wishlist/:id)
    - _Requirements: Requisitos 12.2, 12.4, 12.5, 12.9_
  
  - [x] 24.4 Implementar PrioritySelector component
    - Dropdown con opciones: Low, Medium, High
    - Llamar PUT /api/wishlist/:id al cambiar
    - _Requirements: Requisito 12.6_
  
  - [x]* 24.5 Escribir tests para componentes de wishlist
    - Test de render de WishlistGrid con items
    - Test de filtrado por prioridad
    - Test de cambio de prioridad
    - Test de eliminación de item
    - _Requirements: Requisitos 12.1-12.9_

- [x] 25. Implementar componentes de estadísticas frontend
  - [x] 25.1 Implementar StatisticsPage component
    - Fetch GET /api/statistics/collection y GET /api/statistics/investment
    - Layout con cards/widgets para cada métrica
    - Actualizar automáticamente tras agregar/eliminar cromos
    - _Requirements: Requisitos 15.1-15.12_
  
  - [x] 25.2 Implementar CollectionOverview component
    - Mostrar totalCards
    - Mostrar conteo por acquisitionSource (purchased vs pack_opening)
    - Mostrar completionPercentage por colección con barras de progreso
    - _Requirements: Requisitos 15.1, 15.5, 15.6, 15.7, 15.8_
  
  - [x] 25.3 Implementar InvestmentSummary component
    - Mostrar inversión total con 2 decimales
    - Desglosar por purchased y pack_opening
    - _Requirements: Requisitos 15.2, 15.3, 15.4_
  
  - [x] 25.4 Implementar TopValuableCards component
    - Mostrar top 5 cromos más valiosos con imágenes y precios de mercado
    - Manejar caso con < 5 cromos con precios
    - Manejar caso sin cromos con precios disponibles
    - _Requirements: Requisitos 15.9, 15.10, 15.11_
  
  - [x]* 25.5 Escribir tests para componentes de estadísticas
    - Test de render de CollectionOverview con métricas
    - Test de render de InvestmentSummary con inversión total
    - Test de render de TopValuableCards con top 5
    - _Requirements: Requisitos 15.1-15.12_

- [x] 26. Implementar componentes de exportación frontend
  - [x] 26.1 Implementar ExportPage component
    - Botón "Exportar CSV"
    - Mostrar advertencia si colección > 10,000 cromos
    - Mostrar loading spinner durante generación
    - _Requirements: Requisitos 14.5, 14.6, 14.7_
  
  - [x] 26.2 Implementar ExportButton component
    - Llamar GET /api/export/csv
    - Crear blob y descargar archivo al navegador
    - Manejar caso de colección vacía
    - Manejar errores con opción de reintentar
    - _Requirements: Requisitos 14.6, 14.8, 14.9_
  
  - [x]* 26.3 Escribir tests para componentes de exportación
    - Test de render de ExportPage con botón
    - Test de descarga exitosa
    - Test de manejo de error con opción de reintentar
    - _Requirements: Requisitos 14.1-14.9_

- [x] 27. Implementar DashboardPage frontend
  - [x] 27.1 Implementar DashboardPage component
    - Mostrar CollectionStats: totalCards, inversión total, completionPercentage promedio
    - Mostrar RecentCards: últimos 10 cromos agregados
    - Mostrar QuickActions: botones para agregar cromo, ver álbum, buscar
    - _Requirements: Requisitos 15.1-15.8_
  
  - [x]* 27.2 Escribir tests para DashboardPage
    - Test de render con estadísticas y cromos recientes
    - Test de quick actions (navegación)
    - _Requirements: Requisitos 15.1-15.8_

- [x] 28. Implementar componentes globales frontend
  - [x] 28.1 Implementar Navbar component
    - Logo y título de la aplicación
    - Links de navegación: Dashboard, Cromos, Buscar, Álbum, Wishlist, Estadísticas, Exportar
    - Botón de logout
    - Responsive: hamburger menu en mobile
    - _Requirements: Requisitos 9.9, 9.10, 9.11_
  
  - [x] 28.2 Implementar LoadingSpinner component
    - Spinner reutilizable con tamaños: small, medium, large
    - Usar durante fetches y operaciones asíncronas
    - _Requirements: Requisitos 9.3, 9.7_
  
  - [x] 28.3 Implementar ErrorBoundary component
    - Capturar errores no manejados en árbol de componentes
    - Mostrar mensaje de error user-friendly
    - Botón para recargar la aplicación
    - _Requirements: N/A (infraestructura)_
  
  - [x] 28.4 Implementar ToastNotifications component
    - Usar biblioteca de notificaciones (react-toastify)
    - Mostrar notificaciones de éxito, error, info
    - Auto-dismiss después de 5 segundos
    - _Requirements: Requisitos 9.4, 9.5, 9.6_

- [x] 29. Implementar optimizaciones de rendimiento frontend
  - [x] 29.1 Optimizar navegación y renderización
    - Usar React.lazy y Suspense para code splitting por ruta
    - Garantizar renderización < 500ms en navegación
    - Mostrar loading indicator si > 100ms
    - _Requirements: Requisitos 9.1, 9.2, 9.3_
  
  - [x] 29.2 Optimizar interacciones
    - Garantizar retroalimentación visual < 100ms en clicks
    - Implementar debounce en inputs de búsqueda (300ms)
    - _Requirements: Requisitos 9.4, 9.5, 9.6_
  
  - [x] 29.3 Optimizar animaciones
    - Usar CSS transitions para animaciones simples
    - Garantizar mínimo 30 FPS en animaciones
    - _Requirements: Requisito 9.8_

- [x] 30. Checkpoint - Verificar frontend completo y responsivo
  - Asegurar que todos los tests pasen, hacer preguntas al usuario si surgen dudas.

- [x] 31. Implementar responsive design
  - [x] 31.1 Verificar diseño desktop (≥1024px)
    - Navbar con links horizontales
    - Grid de cromos con 4-6 columnas
    - Sidebar de filtros visible
    - _Requirements: Requisito 9.9_
  
  - [x] 31.2 Verificar diseño tablet (768-1023px)
    - Navbar con links horizontales compactos
    - Grid de cromos con 3 columnas
    - Sidebar de filtros colapsable
    - _Requirements: Requisito 9.10_
  
  - [x] 31.3 Verificar diseño mobile (<768px)
    - Navbar con hamburger menu
    - Grid de cromos con 2 columnas
    - Filtros en modal/drawer
    - Botones y touch targets con tamaño mínimo 44px
    - _Requirements: Requisito 9.11_

- [-]* 32. Escribir tests end-to-end
  - [x]* 32.1 Configurar Cypress o Playwright
    - Instalar y configurar framework de E2E testing
    - Configurar baseUrl y comandos personalizados
    - _Requirements: N/A (infraestructura de testing)_
  
  - [-]* 32.2 Escribir tests E2E de flujos críticos
    - Test de flujo completo: registro → login → agregar cromo → buscar → ver en álbum → exportar
    - Test de flujo OAuth: login con Google → dashboard
    - Test de flujo wishlist: marcar cromo como deseado → ver wishlist → cambiar prioridad → eliminar
    - Test de flujo precios: ver cromo → ver precios de mercado → ver historial
    - _Requirements: Requisitos 1-15 (integración completa)_

- [-] 33. Implementar configuración de deployment
  - [-] 33.1 Crear Dockerfile para backend
    - Multi-stage build para optimizar tamaño
    - Exponer puerto 3000
    - Configurar health check
    - _Requirements: N/A (infraestructura)_
  
  - [-] 33.2 Crear Dockerfile para frontend
    - Build production con Vite
    - Servir con Nginx
    - Exponer puerto 80
    - _Requirements: N/A (infraestructura)_
  
  - [-] 33.3 Crear docker-compose.yml para producción
    - Servicios: backend, frontend, postgres, redis, minio, nginx
    - Configurar networks y volumes
    - Configurar restart policies
    - _Requirements: N/A (infraestructura)_
  
  - [-] 33.4 Configurar Nginx como reverse proxy
    - Proxy /api/* a backend
    - Servir frontend static files
    - Configurar HTTPS con certificado SSL
    - Configurar rate limiting
    - _Requirements: N/A (infraestructura)_

- [x] 34. Crear documentación
  - [x] 34.1 Escribir API documentation
    - Documentar todos los endpoints con OpenAPI/Swagger
    - Incluir schemas de request/response
    - Incluir códigos de error y significados
    - Generar interfaz Swagger UI
    - _Requirements: N/A (documentación)_
  
  - [x] 34.2 Escribir deployment guide
    - Instrucciones para deployment con Docker Compose
    - Configuración de variables de entorno necesarias
    - Instrucciones para setup de base de datos (migraciones)
    - Instrucciones para setup de APIs externas (eBay, Wallapop, Vinted, Google OAuth)
    - _Requirements: N/A (documentación)_
  
  - [x] 34.3 Escribir user manual
    - Guía paso a paso para usar la aplicación
    - Screenshots de cada página principal
    - Explicación de funcionalidades: agregar cromos, buscar, ver álbum, wishlist, estadísticas, exportar
    - _Requirements: N/A (documentación)_

- [-] 35. Checkpoint final - Verificar sistema completo
  - Ejecutar todos los tests (unitarios, integración, E2E)
  - Verificar deployment funcional con Docker Compose
  - Verificar documentación completa y actualizada
  - Hacer preguntas al usuario si surgen dudas

## Notes

- Las tareas marcadas con `*` son opcionales y pueden omitirse para un MVP más rápido
- Cada tarea referencia requisitos específicos para trazabilidad
- Los checkpoints aseguran validación incremental del progreso
- Tests unitarios y de integración validan correctitud en cada capa
- Tests E2E validan flujos completos usuario-a-usuario
- El proyecto usa TypeScript en todo el stack para type safety
- La arquitectura de tres capas separa claramente frontend, backend y datos
- Redis se usa para caché de sesiones y precios, optimizando rendimiento
- MinIO/S3 almacena imágenes con 3 versiones (original, thumbnail, optimized)
- Rate limiting protege contra abuso de APIs externas
- Todos los endpoints requieren autenticación excepto /auth/*
- La búsqueda usa índices compuestos para respuesta sub-2-segundos
- El álbum digital pagina con exactamente 9 cromos por página
- La exportación CSV usa streaming para colecciones grandes (>10,000 cromos)
- El diseño responsive soporta mobile, tablet y desktop con breakpoints definidos

## Task Dependency Graph

```json
{
  "waves": [
    {
      "id": 0,
      "tasks": ["1", "18.1"]
    },
    {
      "id": 1,
      "tasks": ["2.1", "18.2", "18.3", "18.4"]
    },
    {
      "id": 2,
      "tasks": ["2.2", "2.3", "3.1", "3.2", "3.3"]
    },
    {
      "id": 3,
      "tasks": ["3.4", "3.5", "5.1", "5.2", "5.3"]
    },
    {
      "id": 4,
      "tasks": ["5.4", "5.5", "5.6", "6.1"]
    },
    {
      "id": 5,
      "tasks": ["6.2", "6.3", "6.4", "6.5", "6.6", "6.7", "19.1", "19.2"]
    },
    {
      "id": 6,
      "tasks": ["8.1", "8.2", "8.3", "8.4", "19.3", "19.4", "19.5"]
    },
    {
      "id": 7,
      "tasks": ["9.1", "9.2", "9.3", "20.1", "20.2"]
    },
    {
      "id": 8,
      "tasks": ["9.4", "9.5", "9.6", "9.7", "20.3"]
    },
    {
      "id": 9,
      "tasks": ["9.8", "9.9", "11.1", "11.2", "11.3", "20.4", "20.5"]
    },
    {
      "id": 10,
      "tasks": ["11.4", "11.5", "12.1", "12.2", "20.6", "20.7"]
    },
    {
      "id": 11,
      "tasks": ["12.3", "12.4", "12.5", "12.6", "13.1", "22.1", "22.2"]
    },
    {
      "id": 12,
      "tasks": ["13.2", "13.3", "13.4", "13.5", "14.1", "22.3", "22.4"]
    },
    {
      "id": 13,
      "tasks": ["14.2", "14.3", "14.4", "16.1", "16.2", "23.1", "23.2"]
    },
    {
      "id": 14,
      "tasks": ["16.3", "16.4", "16.5", "16.6", "23.3", "23.4", "23.5"]
    },
    {
      "id": 15,
      "tasks": ["16.7", "16.8", "16.9", "16.10", "17.1", "23.6", "23.7"]
    },
    {
      "id": 16,
      "tasks": ["17.2", "17.3", "24.1", "24.2", "24.3"]
    },
    {
      "id": 17,
      "tasks": ["24.4", "24.5", "25.1", "25.2"]
    },
    {
      "id": 18,
      "tasks": ["25.3", "25.4", "25.5", "26.1"]
    },
    {
      "id": 19,
      "tasks": ["26.2", "26.3", "27.1", "27.2"]
    },
    {
      "id": 20,
      "tasks": ["28.1", "28.2", "28.3", "28.4"]
    },
    {
      "id": 21,
      "tasks": ["29.1", "29.2", "29.3"]
    },
    {
      "id": 22,
      "tasks": ["31.1", "31.2", "31.3"]
    },
    {
      "id": 23,
      "tasks": ["32.1", "33.1", "33.2"]
    },
    {
      "id": 24,
      "tasks": ["32.2", "33.3", "33.4"]
    },
    {
      "id": 25,
      "tasks": ["34.1", "34.2", "34.3"]
    }
  ]
}
```
