# Requirements Document

## Introduction

Este documento especifica los requisitos para una aplicación web integral diseñada para gestionar portafolios de cromos de fútbol de colecciones Panini y Topps. El sistema permite a los coleccionistas catalogar sus cromos, rastrear detalles de adquisición, monitorear precios de mercado en múltiples plataformas, visualizar colecciones en formato de álbum digital y gestionar su colección con capacidades avanzadas de búsqueda. La aplicación proporciona acceso autenticado con múltiples opciones de inicio de sesión.

## Glossary

- **System**: La Aplicación Web de Gestión de Portafolio de Cromos de Fútbol
- **User**: Un coleccionista registrado que gestiona su colección de cromos
- **Card**: Una representación física o digital de un cromo de fútbol
- **Collection**: Un conjunto o serie específica de cromos (ej., Panini Premier League 2023)
- **Album**: Una representación digital de un álbum físico que muestra ranuras de cromos
- **Market_Price_Service**: Integración de servicios externos (eBay, Wallapop, Vinted)
- **Card_Database**: El almacenamiento persistente de todos los cromos y metadatos del usuario
- **Authentication_Service**: El componente que gestiona el inicio de sesión y verificación de identidad del usuario
- **Search_Engine**: El componente que procesa y devuelve consultas de búsqueda
- **Album_Viewer**: El componente que muestra cromos en formato de álbum con paginación
- **Price_Aggregator**: El componente que recupera y consolida datos de precios de plataformas externas

## Requirements

### Requisito 1: Autenticación de Usuario

**Historia de Usuario:** Como coleccionista, quiero acceder de forma segura a mi colección, para que mi portafolio de cromos permanezca privado y protegido.

#### Criterios de Aceptación

1. WHEN un User envía credenciales que consisten en una dirección de correo electrónico válida y una contraseña de 8 a 128 caracteres, THE Authentication_Service SHALL devolver un token de autenticación y otorgar acceso al System
2. WHEN un User envía credenciales inválidas, THE Authentication_Service SHALL denegar el acceso y devolver un mensaje de error indicando la razón de la denegación
3. WHEN un User inicia el inicio de sesión de Google OAuth, THE Authentication_Service SHALL redirigir a la autenticación de Google y procesar la respuesta OAuth
4. WHEN la autenticación de Google OAuth tiene éxito, THE Authentication_Service SHALL crear o recuperar la cuenta del User y devolver un token de autenticación
5. IF una sesión de User excede 24 horas de inactividad, THEN THE System SHALL terminar la sesión y redirigir al User a la página de inicio de sesión
6. IF el flujo de Google OAuth no se completa dentro de 300 segundos, THEN THE Authentication_Service SHALL terminar el intento de autenticación y devolver un mensaje de error indicando tiempo de espera agotado
7. IF la autenticación de Google OAuth falla o el User niega el permiso, THEN THE Authentication_Service SHALL devolver un mensaje de error indicando fallo de OAuth y presentar la página de inicio de sesión
8. IF un User envía credenciales inválidas 5 veces dentro de 15 minutos, THEN THE Authentication_Service SHALL bloquear temporalmente los intentos de inicio de sesión para esa cuenta durante 15 minutos

### Requisito 2: Gestión de Cromos Individuales

**Historia de Usuario:** Como coleccionista, quiero agregar información detallada sobre cada cromo, para poder mantener un inventario completo de mi colección.

#### Criterios de Aceptación

1. WHEN un User carga un cromo con metadatos que incluyen nombre del jugador, equipo, temporada, nombre de la colección y fuente de adquisición, THE System SHALL almacenar el cromo en el Card_Database
2. WHEN un User carga una imagen de cromo, THE System SHALL aceptar archivos en formato PNG, JPEG o WEBP de hasta 10 MB
3. THE System SHALL requerir nombre del jugador (máximo 100 caracteres), equipo (máximo 50 caracteres), temporada (formato de año de 4 dígitos), nombre de la colección (máximo 100 caracteres) y fuente de adquisición (máximo 200 caracteres)
4. WHERE un cromo fue comprado, THE System SHALL requerir y almacenar el precio de compra con un valor entre 0.01 y 999,999.99 en la moneda del User
5. WHERE un cromo fue obtenido de un sobre, THE System SHALL registrar "apertura de sobre" como la fuente de adquisición
6. IF un User envía un cromo sin atributos requeridos, THEN THE System SHALL rechazar el envío y devolver un mensaje de error indicando qué atributos específicos faltan
7. IF un User carga una imagen que excede 10 MB o en un formato no compatible, THEN THE System SHALL rechazar la carga y devolver un mensaje de error especificando el límite de tamaño o los formatos compatibles
8. THE System SHALL permitir a los Users filtrar cromos por temporada, colección, jugador y equipo
9. IF un User intenta agregar un cromo que duplica un cromo existente en su colección, THEN THE System SHALL rechazar el envío y devolver un mensaje de error indicando el duplicado

### Requisito 3: Búsqueda y Descubrimiento de Cromos

**Historia de Usuario:** Como coleccionista, quiero encontrar rápidamente cromos específicos en mi colección, para poder localizar y revisar cromos de manera eficiente.

#### Criterios de Aceptación

1. WHEN un User ingresa criterios de búsqueda, THE Search_Engine SHALL devolver cromos coincidentes dentro de 2 segundos
2. THE Search_Engine SHALL permitir filtrado por nombre del jugador, equipo, temporada, colección y fuente de adquisición
3. THE Search_Engine SHALL permitir a los Users aplicar múltiples criterios de filtro simultáneamente
4. WHEN un User aplica filtros, THE Search_Engine SHALL devolver hasta 100 cromos coincidentes
5. IF los filtros coinciden con más de 100 cromos, THEN THE Search_Engine SHALL mostrar los primeros 100 resultados e indicar el conteo total de cromos coincidentes
6. IF un User aplica filtros que coinciden con cero cromos, THEN THE Search_Engine SHALL devolver un resultado vacío con un mensaje indicando "Ningún cromo coincide con tus criterios de búsqueda"
7. WHEN un User ingresa texto parcial para nombres de jugadores o equipos, THE Search_Engine SHALL coincidir cromos donde el nombre del jugador o equipo contenga el texto ingresado
8. THE Search_Engine SHALL requerir al menos 2 caracteres para coincidencia de texto parcial
9. IF un User ingresa menos de 2 caracteres para coincidencia parcial, THEN THE Search_Engine SHALL mostrar un mensaje indicando el requisito mínimo de caracteres
10. THE Search_Engine SHALL realizar coincidencia sin distinción entre mayúsculas y minúsculas para todos los filtros basados en texto
11. WHEN se muestran resultados de búsqueda, THE Search_Engine SHALL mostrar la imagen del cromo, nombre del jugador, equipo, temporada, colección y fuente de adquisición para cada resultado
12. IF el Search_Engine no completa una búsqueda dentro de 2 segundos, THEN THE System SHALL mostrar un mensaje de error indicando tiempo de espera de búsqueda agotado y permitir al User reintentar

### Requisito 4: Integración de Precios de Mercado

**Historia de Usuario:** Como coleccionista, quiero ver los precios actuales de mercado para mis cromos, para poder entender el valor de mi colección.

#### Criterios de Aceptación

1. WHEN un User solicita información de precios para un cromo, THE Price_Aggregator SHALL consultar eBay, Wallapop y Vinted para listados actuales
2. WHEN un User solicita información de precios para un cromo, THE Price_Aggregator SHALL devolver datos de precios agregados dentro de 5 segundos
3. IF alguna fuente de mercado no responde dentro de 3 segundos, THEN THE Price_Aggregator SHALL proceder con los resultados de las fuentes que responden
4. IF al menos una fuente de mercado devuelve datos de precios, THEN THE System SHALL mostrar los resultados agregados
5. IF todas las fuentes de mercado fallan o devuelven cero resultados, THEN THE System SHALL mostrar un mensaje indicando que no se encontraron datos de mercado
6. WHEN hay datos de precios disponibles, THE System SHALL mostrar precios de venta de los últimos 90 días y precios de listado actuales
7. THE Price_Aggregator SHALL almacenar en caché los datos de precios durante 24 horas
8. WHEN existen datos de precios en caché y tienen menos de 24 horas de antigüedad, THE System SHALL mostrar los datos en caché sin consultar las fuentes de mercado
9. IF existen datos de precios en caché pero todas las fuentes de mercado fallan durante el intento de actualización, THEN THE System SHALL mostrar los datos en caché con un indicador de que pueden estar desactualizados

### Requisito 5: Visualización de Álbum Digital

**Historia de Usuario:** Como coleccionista, quiero ver mis cromos en formato de álbum digital, para poder experimentar mi colección como un álbum físico.

#### Criterios de Aceptación

1. WHEN un User selecciona una colección, THE Album_Viewer SHALL mostrar cromos en diseño de cuadrícula con 9 cromos por página
2. THE Album_Viewer SHALL ordenar cromos por su atributo de número de secuencia en orden ascendente
3. IF un User posee un cromo, THEN THE Album_Viewer SHALL mostrar la imagen del cromo en su ranura designada
4. IF un User no posee un cromo, THEN THE Album_Viewer SHALL mostrar una ranura vacía con imagen de marcador de posición distinta de las imágenes de cromos poseídos
5. WHEN un User selecciona una ranura de cromo no poseído, THE Album_Viewer SHALL mostrar opciones para marcar el cromo como deseado o necesitado
6. WHEN un User marca un cromo como deseado, THE System SHALL almacenar esta preferencia con estado "deseado" en el Card_Database
7. WHEN un User marca un cromo como necesitado, THE System SHALL almacenar esta preferencia con estado "necesitado" en el Card_Database
8. WHEN un User navega a la siguiente página, THE Album_Viewer SHALL mostrar los siguientes 9 cromos en secuencia
9. WHEN un User navega a la página anterior, THE Album_Viewer SHALL mostrar los 9 cromos anteriores en secuencia
10. IF la página actual es la primera página, THEN THE Album_Viewer SHALL deshabilitar el control de navegación de página anterior
11. IF la página actual es la última página, THEN THE Album_Viewer SHALL deshabilitar el control de navegación de página siguiente
12. THE Album_Viewer SHALL mostrar el número de página actual y el conteo total de páginas

### Requisito 6: Seguimiento de Adquisición de Cromos

**Historia de Usuario:** Como coleccionista, quiero registrar cómo obtuve cada cromo, para poder rastrear mi gasto e historial de apertura de sobres.

#### Criterios de Aceptación

1. WHEN un User agrega un cromo, THE System SHALL requerir la selección de una fuente de adquisición: "comprado" o "apertura de sobre"
2. IF un User selecciona "comprado" como fuente de adquisición, THEN THE System SHALL requerir la entrada de un precio de compra entre 0.01 y 999,999.99
3. IF un User selecciona "apertura de sobre" como fuente de adquisición, THEN THE System SHALL permitir la entrada opcional de un costo de sobre entre 0.01 y 999,999.99
4. WHEN un User no proporciona un costo de sobre, THE System SHALL almacenar el costo de sobre como 0.00
5. WHEN un User ve un cromo, THE System SHALL mostrar la fuente de adquisición
6. IF el cromo fue comprado, THEN THE System SHALL mostrar el precio de compra
7. IF el cromo provino de una apertura de sobre, THEN THE System SHALL mostrar el costo del sobre
8. THE System SHALL calcular la inversión total sumando todos los precios de compra donde la fuente de adquisición es "comprado" y todos los costos de sobre donde la fuente de adquisición es "apertura de sobre"
9. IF un cromo no tiene precio de compra o costo de sobre asociado, THEN THE System SHALL excluir ese cromo del cálculo de inversión total

### Requisito 7: Organización de Colección

**Historia de Usuario:** Como coleccionista, quiero organizar cromos por diferentes categorías, para poder navegar mi colección de múltiples formas.

#### Criterios de Aceptación

1. THE System SHALL permitir a los Users seleccionar temporada como categoría de agrupación
2. THE System SHALL permitir a los Users seleccionar nombre de colección como categoría de agrupación
3. THE System SHALL permitir a los Users seleccionar jugador como categoría de agrupación
4. THE System SHALL permitir a los Users seleccionar equipo como categoría de agrupación
5. WHEN un User selecciona una categoría de agrupación, THE System SHALL mostrar cromos organizados en grupos basados en los valores de esa categoría
6. WHEN se muestran cromos organizados, THE System SHALL ordenar cromos dentro de cada grupo alfabéticamente por nombre de cromo
7. WHEN se muestran cromos organizados, THE System SHALL mostrar cada grupo con su valor de categoría como encabezado
8. WHEN se muestran cromos organizados, THE System SHALL mostrar el conteo de cromos dentro de cada grupo
9. IF un valor de categoría de agrupación tiene cero cromos, THEN THE System SHALL mostrar ese grupo con un conteo de 0

### Requisito 8: Persistencia y Recuperación de Datos

**Historia de Usuario:** Como coleccionista, quiero que mis datos de cromos se almacenen de manera confiable, para nunca perder la información de mi colección.

#### Criterios de Aceptación

1. WHEN un User agrega un cromo, THE Card_Database SHALL persistir los datos del cromo dentro de 1 segundo
2. WHEN un User modifica un cromo, THE Card_Database SHALL persistir los datos actualizados del cromo dentro de 1 segundo
3. IF los datos del cromo carecen de campos requeridos durante la persistencia, THEN THE System SHALL rechazar la operación y mostrar un mensaje de error indicando qué campos son requeridos
4. WHEN una escritura de base de datos falla, THE System SHALL reintentar la operación hasta 3 veces con 2 segundos entre cada intento de reintento
5. IF todos los intentos de reintento fallan, THEN THE System SHALL mostrar un mensaje de error indicando el fallo de persistencia
6. IF todos los intentos de reintento fallan, THEN THE System SHALL preservar los datos del cromo en almacenamiento local hasta la próxima conexión exitosa al Card_Database
7. WHEN un User inicia sesión, THE System SHALL recuperar todos sus cromos del Card_Database dentro de 10 segundos
8. IF la recuperación de cromos falla o excede 10 segundos, THEN THE System SHALL mostrar un mensaje de error indicando el fallo de recuperación y permitir al User reintentar
9. IF la recuperación de cromos tiene éxito para algunos cromos pero falla para otros, THEN THE System SHALL mostrar los cromos recuperados exitosamente y un mensaje de error indicando el conteo de cromos que no se pudieron cargar
10. THE Card_Database SHALL mantener integridad referencial entre Users y sus cromos
11. IF se detecta un cromo sin una referencia de User válida, THEN THE System SHALL prevenir el acceso a ese cromo y registrar la violación de integridad

### Requisito 9: Capacidad de Respuesta de la Interfaz de Usuario

**Historia de Usuario:** Como coleccionista, quiero una interfaz rápida y moderna, para que gestionar mi colección sea agradable y eficiente.

#### Criterios de Aceptación

1. WHEN un User navega entre páginas, THE System SHALL completar la renderización dentro de 500 milisegundos
2. WHEN un User navega entre páginas, THE System SHALL mostrar todo el contenido y hacer funcionales los elementos interactivos antes del umbral de 500 milisegundos
3. IF la navegación de página excede 500 milisegundos, THEN THE System SHALL mostrar un indicador de carga dentro de 100 milisegundos del inicio de navegación
4. WHEN un User hace clic en un botón, THE System SHALL proporcionar retroalimentación visual dentro de 100 milisegundos
5. WHEN un User envía un formulario, THE System SHALL proporcionar retroalimentación visual dentro de 100 milisegundos
6. WHEN un User selecciona un elemento de una lista, THE System SHALL proporcionar retroalimentación visual dentro de 100 milisegundos
7. WHEN el System realiza una operación que excede 1 segundo, THE System SHALL mostrar un indicador de progreso
8. THE System SHALL renderizar animaciones a un mínimo de 30 fotogramas por segundo
9. WHEN un User accede al System en un dispositivo con ancho de ventana de 1024 píxeles o mayor, THE System SHALL mostrar el diseño de escritorio
10. WHEN un User accede al System en un dispositivo con ancho de ventana entre 768 y 1023 píxeles, THE System SHALL mostrar el diseño de tableta
11. WHEN un User accede al System en un dispositivo con ancho de ventana menor de 768 píxeles, THE System SHALL mostrar el diseño móvil

### Requisito 10: Gestión de Imágenes de Cromos

**Historia de Usuario:** Como coleccionista, quiero cargar y ver imágenes de cromos de alta calidad, para poder identificar visualmente mis cromos.

#### Criterios de Aceptación

1. WHEN un User carga una imagen de cromo, THE System SHALL aceptar formatos JPEG, PNG y WEBP
2. THE System SHALL rechazar archivos de imagen mayores de 10 MB y mostrar un mensaje de error especificando el límite de tamaño
3. WHEN una imagen se carga exitosamente, THE System SHALL generar una miniatura con dimensiones de 300 píxeles por 300 píxeles
4. WHEN una imagen se carga exitosamente, THE System SHALL generar una versión optimizada con dimensiones máximas de 1920 píxeles en el borde más largo y tamaño máximo de archivo de 2 MB
5. WHEN un User ve un cromo en una lista o cuadrícula, THE System SHALL mostrar la miniatura de 300x300 píxeles
6. WHEN un User selecciona un cromo para vista detallada, THE System SHALL mostrar la imagen optimizada de resolución completa
7. IF la carga de imagen falla debido a error de red o indisponibilidad del servidor, THEN THE System SHALL mostrar un mensaje de error indicando fallo de carga y proporcionar una opción de reintento
8. IF un archivo de imagen cargado está corrupto o ilegible, THEN THE System SHALL rechazar la carga y mostrar un mensaje de error indicando que el archivo es inválido
9. THE System SHALL completar la carga de imagen, generación de miniatura y optimización dentro de 60 segundos
10. IF el procesamiento de imagen excede 60 segundos, THEN THE System SHALL mostrar un mensaje de error de tiempo de espera agotado y permitir al User reintentar la carga

### Requisito 11: Historial de Precios de Mercado

**Historia de Usuario:** Como coleccionista, quiero ver tendencias de precios a lo largo del tiempo, para poder tomar decisiones informadas sobre comprar o vender cromos.

#### Criterios de Aceptación

1. WHEN el Price_Aggregator recupera nuevos datos de precios, THE System SHALL almacenar la cantidad del precio, identificador de fuente, moneda y marca de tiempo
2. WHEN un User ve información de precios para un cromo, THE System SHALL mostrar todos los puntos de datos de precios históricos disponibles para los últimos 30 días
3. WHEN un User ve información de precios para un cromo, THE System SHALL calcular y mostrar la media aritmética de todos los precios almacenados de los últimos 30 días
4. WHEN un User ve información de precios para un cromo, THE System SHALL mostrar los precios más altos y más bajos registrados de los últimos 30 días
5. IF existen múltiples puntos de datos de precios para el mismo cromo en el mismo día calendario, THEN THE System SHALL mostrar todos los puntos de precio para ese día
6. IF existen menos de 7 días de datos de precios para un cromo, THEN THE System SHALL mostrar los datos disponibles con un aviso indicando datos históricos limitados
7. IF no existen datos de precios para un cromo dentro de los últimos 30 días, THEN THE System SHALL mostrar un mensaje indicando que no hay historial de precios reciente disponible

### Requisito 12: Gestión de Lista de Deseos

**Historia de Usuario:** Como coleccionista, quiero mantener una lista de deseos de cromos que quiero adquirir, para poder rastrear mis objetivos de colección.

#### Criterios de Aceptación

1. WHEN un User marca un cromo como deseado en el Album_Viewer, THE System SHALL agregar el cromo a la lista de deseos del User con una prioridad predeterminada de Media
2. THE System SHALL proporcionar una vista dedicada de lista de deseos mostrando todos los cromos deseados hasta un máximo de 500 elementos
3. WHEN un User agrega un cromo deseado a su colección, THE System SHALL eliminarlo automáticamente de la lista de deseos
4. THE System SHALL permitir a los Users eliminar manualmente cromos de la lista de deseos
5. WHEN se ve la lista de deseos, THE System SHALL mostrar precios de mercado actuales para cromos deseados
6. THE System SHALL permitir a los Users priorizar elementos de lista de deseos asignando niveles de prioridad de Baja, Media o Alta
7. IF un User intenta marcar un cromo como deseado que ya está en la lista de deseos, THEN THE System SHALL mostrar un mensaje indicando que el cromo ya está en la lista de deseos y retener la entrada existente de lista de deseos
8. IF un User intenta marcar un cromo como deseado que ya está en su colección, THEN THE System SHALL mostrar un mensaje indicando que el cromo ya está poseído y SHALL NOT agregarlo a la lista de deseos
9. IF los datos de precio de mercado no están disponibles para un cromo deseado, THEN THE System SHALL mostrar un mensaje indicando que la información de precio no está disponible para ese cromo

### Requisito 13: Gestión de Sesiones

**Historia de Usuario:** Como coleccionista, quiero que mi sesión permanezca activa mientras uso la aplicación, para no tener que iniciar sesión repetidamente.

#### Criterios de Aceptación

1. WHEN un User se autentica exitosamente, THE Authentication_Service SHALL crear una sesión válida por 24 horas
2. WHILE una sesión de User está activa, THE System SHALL permitir acceso a todas las características autenticadas
3. IF un User intenta acceder a características autenticadas después de la expiración de sesión, THEN THE System SHALL rechazar la solicitud y redirigir al User a la página de inicio de sesión
4. WHEN un User inicia el cierre de sesión, THE System SHALL terminar la sesión del User dentro de 5 segundos
5. IF un User intenta acceder a características autenticadas después del cierre de sesión, THEN THE System SHALL rechazar la solicitud y redirigir al User a la página de inicio de sesión
6. WHEN un User cierra el navegador, THE System SHALL preservar la sesión por el período de validez restante hasta 24 horas desde la creación de la sesión
7. THE System SHALL determinar la validez de la sesión basándose en una ventana fija de 24 horas desde el tiempo de creación de la sesión

### Requisito 14: Exportación de Datos

**Historia de Usuario:** Como coleccionista, quiero exportar los datos de mi colección, para poder respaldar mi información o analizarla externamente.

#### Criterios de Aceptación

1. WHEN un User solicita una exportación de colección, THE System SHALL generar un archivo CSV que contenga todos los cromos del portafolio completo del User a través de todas las colecciones
2. WHEN se genera el archivo de exportación, THE System SHALL usar codificación UTF-8, delimitadores de coma e incluir una fila de encabezado con nombres de columna: player, team, season, collection, acquisition_source, price, currency
3. THE archivo de exportación SHALL incluir todos los atributos de cromo: jugador, equipo, temporada, colección, fuente de adquisición y precio
4. WHEN se completa la generación de exportación, THE System SHALL crear un archivo con el formato de nombre "collection_export_YYYYMMDD_HHMMSS.csv" donde YYYYMMDD_HHMMSS representa la marca de tiempo de exportación
5. THE System SHALL completar la generación de exportación dentro de 10 segundos para colecciones de hasta 10,000 cromos
6. WHEN se completa la generación de exportación, THE System SHALL iniciar una descarga de archivo al navegador del User
7. IF un User solicita exportación de una colección que excede 10,000 cromos, THEN THE System SHALL mostrar una advertencia indicando que la exportación puede tomar más de 10 segundos
8. IF un User exporta una colección vacía, THEN THE System SHALL generar un archivo CSV que contenga solo la fila de encabezado
9. IF la exportación falla, THEN THE System SHALL mostrar un mensaje de error y proporcionar un botón de reintento

### Requisito 15: Estadísticas de Colección

**Historia de Usuario:** Como coleccionista, quiero ver estadísticas sobre mi colección, para poder entender mis patrones de coleccionismo e inversión.

#### Criterios de Aceptación

1. THE System SHALL calcular y mostrar el número total de cromos en la colección
2. THE System SHALL calcular y mostrar la cantidad de inversión total sumando los precios de compra de todos los cromos donde la fuente de adquisición es "comprado"
3. THE System SHALL mostrar las cantidades de inversión con 2 decimales
4. IF un cromo no tiene precio de compra o la fuente de adquisición es "apertura de sobre", THEN THE System SHALL excluir ese cromo del cálculo de inversión total
5. THE System SHALL calcular el porcentaje de completitud de colección como (número de cromos poseídos / total de cromos en colección) × 100 para cada álbum
6. THE System SHALL mostrar porcentajes de completitud con 1 decimal
7. THE System SHALL mostrar el conteo de cromos donde la fuente de adquisición es "comprado"
8. THE System SHALL mostrar el conteo de cromos donde la fuente de adquisición es "apertura de sobre"
9. THE System SHALL identificar y mostrar los 5 cromos más valiosos basándose en precios de mercado actuales
10. IF menos de 5 cromos tienen precios de mercado, THEN THE System SHALL mostrar todos los cromos con precios de mercado disponibles
11. IF ningún cromo tiene precios de mercado, THEN THE System SHALL mostrar un mensaje indicando que los datos de precio de mercado no están disponibles
12. WHEN un User agrega o elimina cromos, THE System SHALL actualizar todas las estadísticas mostradas dentro de 2 segundos
13. IF la colección del User está vacía, THEN THE System SHALL mostrar valores cero para todos los conteos y un mensaje indicando que la colección está vacía

