# Design Document: Football Card Portfolio Management Platform

## Overview

Esta plataforma es una aplicación web completa para gestionar colecciones de cromos de fútbol de Panini y Topps. El sistema permite a los coleccionistas catalogar cromos, rastrear detalles de adquisición, monitorear precios de mercado en tiempo real desde múltiples plataformas (eBay, Wallapop, Vinted), visualizar colecciones en formato de álbum digital interactivo, y gestionar su portafolio con capacidades avanzadas de búsqueda y análisis estadístico.

### Objetivos Principales

1. **Gestión Completa de Cromos**: Sistema robusto para agregar, editar, buscar y organizar cromos con metadatos detallados
2. **Integración de Mercado en Tiempo Real**: Agregación automática de precios desde múltiples plataformas de venta
3. **Experiencia de Álbum Digital**: Visualización inmersiva que replica la experiencia de un álbum físico
4. **Autenticación Segura**: Múltiples métodos de inicio de sesión con gestión robusta de sesiones
5. **Analytics y Exportación**: Estadísticas detalladas de colección y capacidades de exportación de datos

### Características Clave

- Autenticación multi-método (email/contraseña + Google OAuth)
- Catalogación detallada de cromos con carga de imágenes
- Búsqueda y filtrado avanzado con respuesta sub-2-segundos
- Agregación de precios desde 3 marketplaces externos
- Visualización de álbum con paginación y gestión de lista de deseos
- Seguimiento de adquisición (compras vs aperturas de sobre)
- Historial de precios de 30 días con visualización de tendencias
- Exportación CSV de colección completa
- Diseño responsive (desktop, tablet, mobile)
- Estadísticas en tiempo real de colección

## Architecture

### Arquitectura General

La plataforma sigue una arquitectura de tres capas con separación clara de responsabilidades:

```
┌─────────────────────────────────────────────────────────────┐
│                     Client Layer                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │         React SPA (Single Page Application)          │   │
│  │  - Redux para state management                       │   │
│  │  - React Router para navegación                      │   │
│  │  - Axios para HTTP requests                          │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                              ↓↑ HTTPS/REST API
┌─────────────────────────────────────────────────────────────┐
│                     Application Layer                        │
│  ┌──────────────────────────────────────────────────────┐   │
│  │           Node.js + Express Backend                  │   │
│  │  ┌────────────────┐  ┌──────────────────┐           │   │
│  │  │ Authentication │  │  Card Management │           │   │
│  │  │    Service     │  │     Service      │           │   │
│  │  └────────────────┘  └──────────────────┘           │   │
│  │  ┌────────────────┐  ┌──────────────────┐           │   │
│  │  │ Price Aggr.    │  │  Search Engine   │           │   │
│  │  │    Service     │  │     Service      │           │   │
│  │  └────────────────┘  └──────────────────┘           │   │
│  │  ┌────────────────┐  ┌──────────────────┐           │   │
│  │  │  Image Proc.   │  │  Export Service  │           │   │
│  │  │    Service     │  │                  │           │   │
│  │  └────────────────┘  └──────────────────┘           │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                              ↓↑ SQL Queries
┌─────────────────────────────────────────────────────────────┐
│                      Data Layer                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │          PostgreSQL Database                         │   │
│  │  - Users, Cards, Collections, Wishlists              │   │
│  │  - Price History, Sessions                           │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │          Redis Cache                                 │   │
│  │  - Session tokens, Price data cache                  │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │          S3-Compatible Object Storage                │   │
│  │  - Card images (original, thumbnails, optimized)     │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                              ↓↑ HTTP/API
┌─────────────────────────────────────────────────────────────┐
│                   External Services                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  eBay API    │  │ Wallapop API │  │  Vinted API  │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│  ┌──────────────┐                                           │
│  │ Google OAuth │                                           │
│  └──────────────┘                                           │
└─────────────────────────────────────────────────────────────┘
```

### Stack Tecnológico Recomendado

**Frontend:**
- **Framework**: React 18+ con TypeScript
- **State Management**: Redux Toolkit con RTK Query para data fetching
- **Routing**: React Router v6
- **UI Components**: Material-UI (MUI) v5 para diseño moderno y responsive
- **Forms**: React Hook Form con Zod para validación
- **HTTP Client**: Axios con interceptores para auth
- **Build Tool**: Vite para desarrollo rápido

**Backend:**
- **Runtime**: Node.js 20 LTS
- **Framework**: Express.js 4.x
- **Language**: TypeScript para type safety
- **Authentication**: Passport.js con estrategias local y Google OAuth
- **Validation**: Zod para request validation
- **Image Processing**: Sharp para redimensionamiento y optimización
- **Caching**: ioredis para Redis client
- **ORM**: Prisma para PostgreSQL con type-safe queries

**Base de Datos:**
- **Primary Database**: PostgreSQL 15+ (ACID compliance, JSON support)
- **Cache Layer**: Redis 7+ (sessions, price caching)
- **Object Storage**: MinIO o AWS S3 (imágenes)

**DevOps & Infrastructure:**
- **Containerization**: Docker + Docker Compose
- **Reverse Proxy**: Nginx para servir static assets y proxy
- **Process Manager**: PM2 para Node.js en producción
- **Logging**: Winston + Morgan
- **Monitoring**: Prometheus + Grafana

### Principios de Diseño

1. **Separation of Concerns**: Cada servicio tiene una responsabilidad única y bien definida
2. **Stateless API**: El backend es stateless, todas las sesiones se almacenan en Redis
3. **Idempotency**: Las operaciones críticas (agregar cromo, actualizar precio) son idempotentes
4. **Fail-Fast**: Validación temprana de inputs en el frontend y backend
5. **Graceful Degradation**: Si servicios externos fallan, la funcionalidad core permanece operativa
6. **Caching Strategy**: Cache agresivo para datos que cambian poco, invalidación inteligente
7. **Responsive Design**: Mobile-first approach con breakpoints definidos

## Components and Interfaces

### Frontend Components

#### Component Hierarchy

```
App
├── AuthProvider (Context)
├── Router
│   ├── PublicRoutes
│   │   ├── LoginPage
│   │   │   ├── EmailPasswordForm
│   │   │   └── GoogleOAuthButton
│   │   └── RegisterPage
│   └── ProtectedRoutes (requiere auth)
│       ├── DashboardPage
│       │   ├── CollectionStats
│       │   ├── RecentCards
│       │   └── QuickActions
│       ├── CardManagementPage
│       │   ├── CardForm (add/edit)
│       │   │   ├── ImageUpload
│       │   │   ├── MetadataFields
│       │   │   └── AcquisitionTracker
│       │   ├── CardList
│       │   │   ├── CardGrid
│       │   │   └── CardListItem
│       │   └── CardDetailModal
│       │       ├── ImageViewer
│       │       ├── PriceInformation
│       │       └── MarketHistory
│       ├── SearchPage
│       │   ├── SearchFilters
│       │   │   ├── PlayerFilter
│       │   │   ├── TeamFilter
│       │   │   ├── SeasonFilter
│       │   │   └── CollectionFilter
│       │   └── SearchResults
│       ├── AlbumViewerPage
│       │   ├── CollectionSelector
│       │   ├── AlbumGrid (9 cards per page)
│       │   │   ├── OwnedCardSlot
│       │   │   └── EmptyCardSlot
│       │   ├── Pagination
│       │   └── WishlistActions
│       ├── WishlistPage
│       │   ├── WishlistFilters
│       │   ├── WishlistGrid
│       │   └── PrioritySelector
│       ├── StatisticsPage
│       │   ├── CollectionOverview
│       │   ├── InvestmentSummary
│       │   ├── CompletionCharts
│       │   └── TopValuableCards
│       └── ExportPage
│           ├── ExportOptions
│           └── ExportButton
└── GlobalComponents
    ├── Navbar
    ├── LoadingSpinner
    ├── ErrorBoundary
    └── ToastNotifications
```

#### Key Component Interfaces

**CardForm Component:**
```typescript
interface CardFormProps {
  mode: 'create' | 'edit';
  initialData?: Card;
  onSubmit: (data: CardFormData) => Promise<void>;
  onCancel: () => void;
}

interface CardFormData {
  playerName: string; // max 100 chars
  team: string; // max 50 chars
  season: number; // 4-digit year
  collectionName: string; // max 100 chars
  acquisitionSource: 'purchased' | 'pack_opening';
  purchasePrice?: number; // 0.01 - 999999.99
  packCost?: number; // 0.01 - 999999.99
  currency: string; // ISO 4217
  image: File | null;
  sequenceNumber?: number;
}
```

**SearchFilters Component:**
```typescript
interface SearchFiltersProps {
  onFilterChange: (filters: SearchFilters) => void;
  initialFilters?: SearchFilters;
}

interface SearchFilters {
  playerName?: string; // min 2 chars for partial match
  team?: string;
  season?: number;
  collectionName?: string;
  acquisitionSource?: 'purchased' | 'pack_opening';
}
```

**AlbumGrid Component:**
```typescript
interface AlbumGridProps {
  collectionId: string;
  currentPage: number;
  onPageChange: (page: number) => void;
  onCardClick: (card: Card | EmptySlot) => void;
}

interface AlbumSlot {
  sequenceNumber: number;
  card?: Card;
  isEmpty: boolean;
  isWishlisted: boolean;
  wishlistPriority?: 'low' | 'medium' | 'high';
}
```

### Backend Services

#### Authentication Service

```typescript
interface AuthenticationService {
  // Email/Password Authentication
  registerUser(email: string, password: string): Promise<AuthResult>;
  loginUser(email: string, password: string): Promise<AuthResult>;
  
  // Google OAuth
  initiateGoogleOAuth(): Promise<{ redirectUrl: string }>;
  handleGoogleCallback(code: string): Promise<AuthResult>;
  
  // Session Management
  createSession(userId: string): Promise<SessionToken>;
  validateSession(token: string): Promise<Session | null>;
  terminateSession(token: string): Promise<void>;
  cleanupExpiredSessions(): Promise<number>;
}

interface AuthResult {
  success: boolean;
  token?: string;
  user?: UserProfile;
  error?: string;
}

interface SessionToken {
  token: string;
  expiresAt: Date; // 24 hours from creation
}
```

**Implementación:**
- Passwords hasheadas con bcrypt (cost factor 12)
- Tokens de sesión: JWT firmado con RS256
- Rate limiting: 5 intentos fallidos = 15 minutos de bloqueo
- Google OAuth: Passport.js con estrategia google-oauth20

#### Card Management Service

```typescript
interface CardManagementService {
  // CRUD Operations
  createCard(userId: string, data: CardCreateData): Promise<Card>;
  updateCard(cardId: string, userId: string, data: CardUpdateData): Promise<Card>;
  deleteCard(cardId: string, userId: string): Promise<void>;
  getCard(cardId: string, userId: string): Promise<Card | null>;
  
  // Bulk Operations
  getUserCards(userId: string, options: PaginationOptions): Promise<PaginatedCards>;
  getCardsByCollection(userId: string, collectionId: string): Promise<Card[]>;
  
  // Validation
  validateCardData(data: CardCreateData): ValidationResult;
  checkDuplicateCard(userId: string, data: CardCreateData): Promise<boolean>;
}

interface Card {
  id: string;
  userId: string;
  playerName: string;
  team: string;
  season: number;
  collectionName: string;
  collectionId: string;
  acquisitionSource: 'purchased' | 'pack_opening';
  purchasePrice?: number;
  packCost?: number;
  currency: string;
  imageUrl: string;
  thumbnailUrl: string;
  optimizedUrl: string;
  sequenceNumber?: number;
  createdAt: Date;
  updatedAt: Date;
}
```

#### Search Engine Service

```typescript
interface SearchEngineService {
  searchCards(userId: string, filters: SearchFilters): Promise<SearchResult>;
  buildSearchQuery(filters: SearchFilters): SearchQuery;
  executeSearch(query: SearchQuery): Promise<Card[]>;
}

interface SearchResult {
  cards: Card[];
  totalCount: number;
  hasMore: boolean;
  executionTime: number; // milisegundos
}

interface SearchQuery {
  userId: string;
  conditions: QueryCondition[];
  limit: number; // default 100
  caseInsensitive: boolean;
}
```

**Algoritmo de Búsqueda:**

1. **Query Building**:
   - Validar longitud mínima (2 chars para partial match)
   - Construir condiciones SQL con prepared statements
   - Aplicar case-insensitive matching con ILIKE

2. **Execution**:
   - Usar índices compuestos en columnas frecuentemente filtradas
   - Limitar resultados a 100 cards
   - Timeout de 2 segundos con error handling

3. **Optimization**:
   - Índices: (user_id, player_name), (user_id, collection_name), (user_id, team)
   - Full-text search con PostgreSQL tsvector para búsquedas complejas
   - Query plan analysis para optimización continua

```sql
-- Ejemplo de query optimizada
SELECT c.* FROM cards c
WHERE c.user_id = $1
  AND ($2::text IS NULL OR LOWER(c.player_name) LIKE LOWER($2 || '%'))
  AND ($3::text IS NULL OR LOWER(c.team) = LOWER($3))
  AND ($4::int IS NULL OR c.season = $4)
  AND ($5::text IS NULL OR LOWER(c.collection_name) = LOWER($5))
ORDER BY c.created_at DESC
LIMIT 100;
```

#### Price Aggregator Service

```typescript
interface PriceAggregatorService {
  // Price Fetching
  fetchPricesForCard(card: Card): Promise<AggregatedPrices>;
  fetchFromEbay(searchTerm: string): Promise<PriceData[]>;
  fetchFromWallapop(searchTerm: string): Promise<PriceData[]>;
  fetchFromVinted(searchTerm: string): Promise<PriceData[]>;
  
  // Price History
  storePriceData(cardId: string, prices: PriceData[]): Promise<void>;
  getPriceHistory(cardId: string, days: number): Promise<PriceHistory>;
  
  // Caching
  getCachedPrices(cardId: string): Promise<AggregatedPrices | null>;
  cachePrices(cardId: string, prices: AggregatedPrices): Promise<void>;
}

interface PriceData {
  amount: number;
  currency: string;
  source: 'ebay' | 'wallapop' | 'vinted';
  listingType: 'sale' | 'listing';
  timestamp: Date;
  url?: string;
}

interface AggregatedPrices {
  last30Days: {
    sales: PriceData[];
    listings: PriceData[];
    average: number;
    min: number;
    max: number;
  };
  currentListings: PriceData[];
  dataAge: number; // segundos desde última actualización
}
```

**Algoritmo de Agregación de Precios:**

```typescript
async function fetchPricesForCard(card: Card): Promise<AggregatedPrices> {
  const cacheKey = `prices:${card.id}`;
  
  // 1. Check cache (24 hour TTL)
  const cached = await redis.get(cacheKey);
  if (cached) {
    const data = JSON.parse(cached);
    if (Date.now() - data.cachedAt < 24 * 60 * 60 * 1000) {
      return data.prices;
    }
  }
  
  // 2. Build search term
  const searchTerm = `${card.playerName} ${card.team} ${card.collectionName} ${card.season}`;
  
  // 3. Fetch from all sources (parallel with timeout)
  const results = await Promise.allSettled([
    fetchWithTimeout(fetchFromEbay(searchTerm), 3000),
    fetchWithTimeout(fetchFromWallapop(searchTerm), 3000),
    fetchWithTimeout(fetchFromVinted(searchTerm), 3000)
  ]);
  
  // 4. Aggregate results (at least one must succeed)
  const allPrices: PriceData[] = [];
  for (const result of results) {
    if (result.status === 'fulfilled') {
      allPrices.push(...result.value);
    }
  }
  
  if (allPrices.length === 0) {
    // If all failed and we have cache, return stale data
    if (cached) {
      return { ...JSON.parse(cached).prices, isStale: true };
    }
    throw new Error('No market data available');
  }
  
  // 5. Calculate aggregations
  const last30Days = allPrices.filter(p => 
    Date.now() - p.timestamp.getTime() < 30 * 24 * 60 * 60 * 1000
  );
  
  const aggregated: AggregatedPrices = {
    last30Days: {
      sales: last30Days.filter(p => p.listingType === 'sale'),
      listings: last30Days.filter(p => p.listingType === 'listing'),
      average: calculateAverage(last30Days.map(p => p.amount)),
      min: Math.min(...last30Days.map(p => p.amount)),
      max: Math.max(...last30Days.map(p => p.amount))
    },
    currentListings: allPrices.filter(p => p.listingType === 'listing'),
    dataAge: 0
  };
  
  // 6. Store in cache and database
  await redis.setex(cacheKey, 24 * 60 * 60, JSON.stringify({
    prices: aggregated,
    cachedAt: Date.now()
  }));
  await storePriceData(card.id, allPrices);
  
  return aggregated;
}
```

**Rate Limiting para APIs Externas:**
- eBay: 5000 requests/día, usar token bucket algorithm
- Wallapop: Sin límite oficial, aplicar 100 requests/minuto conservador
- Vinted: 1000 requests/hora, queue con Redis

#### Image Processing Service

```typescript
interface ImageProcessingService {
  uploadImage(file: Buffer, metadata: ImageMetadata): Promise<ImageUrls>;
  generateThumbnail(imageBuffer: Buffer): Promise<Buffer>;
  optimizeImage(imageBuffer: Buffer): Promise<Buffer>;
  deleteImage(imageUrls: ImageUrls): Promise<void>;
  validateImage(file: Buffer): ValidationResult;
}

interface ImageMetadata {
  userId: string;
  cardId: string;
  originalFilename: string;
  mimeType: string;
}

interface ImageUrls {
  original: string;
  thumbnail: string; // 300x300
  optimized: string; // max 1920px, max 2MB
}
```

**Pipeline de Procesamiento de Imágenes:**

```typescript
async function uploadImage(file: Buffer, metadata: ImageMetadata): Promise<ImageUrls> {
  // 1. Validation
  if (file.length > 10 * 1024 * 1024) {
    throw new Error('File size exceeds 10MB limit');
  }
  
  const image = sharp(file);
  const imageMetadata = await image.metadata();
  
  if (!['jpeg', 'png', 'webp'].includes(imageMetadata.format || '')) {
    throw new Error('Invalid format. Supported: JPEG, PNG, WEBP');
  }
  
  // 2. Generate filenames
  const timestamp = Date.now();
  const baseKey = `cards/${metadata.userId}/${metadata.cardId}`;
  const originalKey = `${baseKey}/original_${timestamp}.${imageMetadata.format}`;
  const thumbnailKey = `${baseKey}/thumb_${timestamp}.webp`;
  const optimizedKey = `${baseKey}/optimized_${timestamp}.webp`;
  
  // 3. Generate thumbnail (300x300, cover mode)
  const thumbnail = await image
    .resize(300, 300, { fit: 'cover', position: 'center' })
    .webp({ quality: 85 })
    .toBuffer();
  
  // 4. Generate optimized version
  let optimized: Buffer;
  const maxDimension = 1920;
  
  if (imageMetadata.width! > maxDimension || imageMetadata.height! > maxDimension) {
    optimized = await image
      .resize(maxDimension, maxDimension, { fit: 'inside' })
      .webp({ quality: 90 })
      .toBuffer();
  } else {
    optimized = await image
      .webp({ quality: 90 })
      .toBuffer();
  }
  
  // 5. Ensure optimized is under 2MB
  if (optimized.length > 2 * 1024 * 1024) {
    optimized = await sharp(optimized)
      .webp({ quality: 80 })
      .toBuffer();
  }
  
  // 6. Upload to S3 (parallel)
  await Promise.all([
    s3.putObject({ Key: originalKey, Body: file, ContentType: metadata.mimeType }),
    s3.putObject({ Key: thumbnailKey, Body: thumbnail, ContentType: 'image/webp' }),
    s3.putObject({ Key: optimizedKey, Body: optimized, ContentType: 'image/webp' })
  ]);
  
  // 7. Return CDN URLs
  return {
    original: `${CDN_BASE_URL}/${originalKey}`,
    thumbnail: `${CDN_BASE_URL}/${thumbnailKey}`,
    optimized: `${CDN_BASE_URL}/${optimizedKey}`
  };
}
```

#### Album Viewer Service

```typescript
interface AlbumViewerService {
  getAlbumPage(userId: string, collectionId: string, page: number): Promise<AlbumPage>;
  getTotalPages(userId: string, collectionId: string): Promise<number>;
  markCardAsWanted(userId: string, cardId: string, priority: WishlistPriority): Promise<void>;
}

interface AlbumPage {
  slots: AlbumSlot[]; // exactly 9 slots
  currentPage: number;
  totalPages: number;
  collectionInfo: {
    id: string;
    name: string;
    totalCards: number;
    ownedCards: number;
    completionPercentage: number;
  };
}

interface AlbumSlot {
  sequenceNumber: number;
  card?: Card;
  isEmpty: boolean;
  wishlistEntry?: {
    priority: 'low' | 'medium' | 'high';
    addedAt: Date;
  };
}
```

**Algoritmo de Paginación de Álbum:**

```typescript
async function getAlbumPage(
  userId: string, 
  collectionId: string, 
  page: number
): Promise<AlbumPage> {
  const CARDS_PER_PAGE = 9;
  
  // 1. Get collection metadata
  const collection = await db.collection.findUnique({
    where: { id: collectionId },
    include: { _count: { select: { cards: true } } }
  });
  
  if (!collection) {
    throw new Error('Collection not found');
  }
  
  // 2. Calculate pagination
  const totalCards = collection.totalSequenceNumbers; // defined in collection
  const totalPages = Math.ceil(totalCards / CARDS_PER_PAGE);
  
  if (page < 1 || page > totalPages) {
    throw new Error('Invalid page number');
  }
  
  const startSequence = (page - 1) * CARDS_PER_PAGE + 1;
  const endSequence = Math.min(startSequence + CARDS_PER_PAGE - 1, totalCards);
  
  // 3. Fetch owned cards for this page
  const ownedCards = await db.card.findMany({
    where: {
      userId,
      collectionId,
      sequenceNumber: {
        gte: startSequence,
        lte: endSequence
      }
    },
    orderBy: { sequenceNumber: 'asc' }
  });
  
  // 4. Fetch wishlist entries for this page
  const wishlistEntries = await db.wishlist.findMany({
    where: {
      userId,
      collectionId,
      sequenceNumber: {
        gte: startSequence,
        lte: endSequence
      }
    }
  });
  
  // 5. Build slots array
  const slots: AlbumSlot[] = [];
  for (let seq = startSequence; seq <= endSequence; seq++) {
    const ownedCard = ownedCards.find(c => c.sequenceNumber === seq);
    const wishlistEntry = wishlistEntries.find(w => w.sequenceNumber === seq);
    
    slots.push({
      sequenceNumber: seq,
      card: ownedCard,
      isEmpty: !ownedCard,
      wishlistEntry: wishlistEntry ? {
        priority: wishlistEntry.priority,
        addedAt: wishlistEntry.createdAt
      } : undefined
    });
  }
  
  // 6. Calculate completion percentage
  const ownedCount = await db.card.count({
    where: { userId, collectionId }
  });
  const completionPercentage = (ownedCount / totalCards) * 100;
  
  return {
    slots,
    currentPage: page,
    totalPages,
    collectionInfo: {
      id: collectionId,
      name: collection.name,
      totalCards,
      ownedCards: ownedCount,
      completionPercentage: parseFloat(completionPercentage.toFixed(1))
    }
  };
}
```

#### Export Service

```typescript
interface ExportService {
  generateCSVExport(userId: string): Promise<ExportResult>;
  buildCSVContent(cards: Card[]): string;
  streamLargeExport(userId: string): Promise<ReadableStream>;
}

interface ExportResult {
  filename: string;
  content: string;
  contentType: string;
  size: number;
}
```

**Algoritmo de Generación CSV:**

```typescript
async function generateCSVExport(userId: string): Promise<ExportResult> {
  // 1. Fetch all cards
  const cards = await db.card.findMany({
    where: { userId },
    orderBy: [
      { collectionName: 'asc' },
      { season: 'desc' },
      { playerName: 'asc' }
    ]
  });
  
  // 2. Build CSV header
  const header = 'player,team,season,collection,acquisition_source,price,currency\n';
  
  // 3. Build CSV rows
  const rows = cards.map(card => {
    const price = card.acquisitionSource === 'purchased' 
      ? (card.purchasePrice || 0).toFixed(2)
      : (card.packCost || 0).toFixed(2);
    
    return [
      escapeCSV(card.playerName),
      escapeCSV(card.team),
      card.season,
      escapeCSV(card.collectionName),
      card.acquisitionSource,
      price,
      card.currency
    ].join(',');
  }).join('\n');
  
  // 4. Combine and encode
  const content = header + rows;
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T');
  const filename = `collection_export_${timestamp[0]}_${timestamp[1].split('-')[0]}.csv`;
  
  return {
    filename,
    content,
    contentType: 'text/csv; charset=utf-8',
    size: Buffer.byteLength(content, 'utf-8')
  };
}

function escapeCSV(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

// For collections > 10,000 cards, use streaming
async function* generateCSVStream(userId: string): AsyncGenerator<string> {
  yield 'player,team,season,collection,acquisition_source,price,currency\n';
  
  const batchSize = 1000;
  let offset = 0;
  
  while (true) {
    const cards = await db.card.findMany({
      where: { userId },
      skip: offset,
      take: batchSize,
      orderBy: [{ collectionName: 'asc' }, { season: 'desc' }]
    });
    
    if (cards.length === 0) break;
    
    for (const card of cards) {
      const price = card.acquisitionSource === 'purchased' 
        ? (card.purchasePrice || 0).toFixed(2)
        : (card.packCost || 0).toFixed(2);
      
      yield [
        escapeCSV(card.playerName),
        escapeCSV(card.team),
        card.season,
        escapeCSV(card.collectionName),
        card.acquisitionSource,
        price,
        card.currency
      ].join(',') + '\n';
    }
    
    offset += batchSize;
  }
}
```

### API Endpoints

#### Authentication Endpoints

```
POST   /api/auth/register
POST   /api/auth/login
GET    /api/auth/google
GET    /api/auth/google/callback
POST   /api/auth/logout
GET    /api/auth/session
```

**Detalles:**

```typescript
// POST /api/auth/register
Request: {
  email: string;
  password: string; // 8-128 chars
}
Response: {
  success: boolean;
  token?: string;
  user?: { id: string; email: string; };
  error?: string;
}

// POST /api/auth/login
Request: {
  email: string;
  password: string;
}
Response: {
  success: boolean;
  token?: string;
  user?: { id: string; email: string; };
  error?: string;
}

// POST /api/auth/logout
Headers: Authorization: Bearer <token>
Response: {
  success: boolean;
}
```

#### Card Management Endpoints

```
POST   /api/cards
GET    /api/cards
GET    /api/cards/:id
PUT    /api/cards/:id
DELETE /api/cards/:id
POST   /api/cards/:id/image
```

**Detalles:**

```typescript
// POST /api/cards
Headers: Authorization: Bearer <token>
Content-Type: multipart/form-data
Request: {
  playerName: string;
  team: string;
  season: number;
  collectionName: string;
  acquisitionSource: 'purchased' | 'pack_opening';
  purchasePrice?: number;
  packCost?: number;
  currency: string;
  image: File;
  sequenceNumber?: number;
}
Response: {
  success: boolean;
  card?: Card;
  error?: string;
}

// GET /api/cards?page=1&limit=50&collectionId=xxx
Headers: Authorization: Bearer <token>
Response: {
  cards: Card[];
  pagination: {
    currentPage: number;
    totalPages: number;
    totalCount: number;
  };
}
```

#### Search Endpoints

```
POST   /api/search/cards
```

**Detalles:**

```typescript
// POST /api/search/cards
Headers: Authorization: Bearer <token>
Request: {
  playerName?: string;
  team?: string;
  season?: number;
  collectionName?: string;
  acquisitionSource?: 'purchased' | 'pack_opening';
}
Response: {
  cards: Card[];
  totalCount: number;
  hasMore: boolean;
  executionTime: number;
}
```

#### Price Endpoints

```
GET    /api/prices/:cardId
GET    /api/prices/:cardId/history?days=30
```

**Detalles:**

```typescript
// GET /api/prices/:cardId
Headers: Authorization: Bearer <token>
Response: {
  prices: AggregatedPrices;
  isStale: boolean;
}

// GET /api/prices/:cardId/history?days=30
Headers: Authorization: Bearer <token>
Response: {
  history: Array<{
    date: string;
    prices: PriceData[];
    average: number;
    min: number;
    max: number;
  }>;
}
```

#### Album Endpoints

```
GET    /api/albums/:collectionId/pages/:pageNumber
GET    /api/albums/:collectionId/metadata
```

**Detalles:**

```typescript
// GET /api/albums/:collectionId/pages/:pageNumber
Headers: Authorization: Bearer <token>
Response: AlbumPage

// GET /api/albums/:collectionId/metadata
Headers: Authorization: Bearer <token>
Response: {
  id: string;
  name: string;
  totalCards: number;
  ownedCards: number;
  completionPercentage: number;
}
```

#### Wishlist Endpoints

```
POST   /api/wishlist
GET    /api/wishlist
PUT    /api/wishlist/:id
DELETE /api/wishlist/:id
```

**Detalles:**

```typescript
// POST /api/wishlist
Headers: Authorization: Bearer <token>
Request: {
  collectionId: string;
  sequenceNumber: number;
  priority: 'low' | 'medium' | 'high';
}
Response: {
  success: boolean;
  wishlistEntry?: WishlistEntry;
  error?: string;
}

// GET /api/wishlist?priority=high
Headers: Authorization: Bearer <token>
Response: {
  items: Array<{
    id: string;
    collectionId: string;
    collectionName: string;
    sequenceNumber: number;
    priority: string;
    marketPrice?: AggregatedPrices;
    createdAt: Date;
  }>;
  totalCount: number;
}
```

#### Statistics Endpoints

```
GET    /api/statistics/collection
GET    /api/statistics/investment
```

**Detalles:**

```typescript
// GET /api/statistics/collection
Headers: Authorization: Bearer <token>
Response: {
  totalCards: number;
  cardsByAcquisition: {
    purchased: number;
    packOpening: number;
  };
  collectionsByCompletion: Array<{
    collectionId: string;
    collectionName: string;
    totalCards: number;
    ownedCards: number;
    completionPercentage: number;
  }>;
  topValuableCards: Array<{
    card: Card;
    currentMarketPrice: number;
  }>;
}

// GET /api/statistics/investment
Headers: Authorization: Bearer <token>
Response: {
  totalInvestment: number;
  currency: string;
  breakdown: {
    directPurchases: number;
    packOpenings: number;
  };
  estimatedValue: number;
  roi: number; // percentage
}
```

#### Export Endpoints

```
GET    /api/export/csv
```

**Detalles:**

```typescript
// GET /api/export/csv
Headers: Authorization: Bearer <token>
Response: CSV file download
Content-Type: text/csv; charset=utf-8
Content-Disposition: attachment; filename="collection_export_YYYYMMDD_HHMMSS.csv"
```

## Data Models

### Database Schema (PostgreSQL)

```sql
-- Users Table
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255), -- NULL for OAuth-only users
  auth_provider VARCHAR(50) NOT NULL, -- 'local' or 'google'
  google_id VARCHAR(255) UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CHECK (
    (auth_provider = 'local' AND password_hash IS NOT NULL) OR
    (auth_provider = 'google' AND google_id IS NOT NULL)
  )
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_google_id ON users(google_id) WHERE google_id IS NOT NULL;

-- Sessions Table (también en Redis para fast lookup)
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token VARCHAR(500) UNIQUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  
  CHECK (expires_at > created_at)
);

CREATE INDEX idx_sessions_token ON sessions(token);
CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);

-- Collections Table (catálogo de colecciones disponibles)
CREATE TABLE collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  publisher VARCHAR(50) NOT NULL, -- 'Panini' or 'Topps'
  season INTEGER NOT NULL,
  total_sequence_numbers INTEGER NOT NULL, -- total cards in complete collection
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE (name, season),
  CHECK (season >= 1900 AND season <= 2100),
  CHECK (total_sequence_numbers > 0)
);

CREATE INDEX idx_collections_season ON collections(season);
CREATE INDEX idx_collections_publisher ON collections(publisher);

-- Cards Table
CREATE TABLE cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  collection_id UUID NOT NULL REFERENCES collections(id),
  player_name VARCHAR(100) NOT NULL,
  team VARCHAR(50) NOT NULL,
  season INTEGER NOT NULL,
  collection_name VARCHAR(100) NOT NULL,
  acquisition_source VARCHAR(20) NOT NULL, -- 'purchased' or 'pack_opening'
  purchase_price NUMERIC(10, 2),
  pack_cost NUMERIC(10, 2),
  currency VARCHAR(3) NOT NULL DEFAULT 'EUR',
  sequence_number INTEGER, -- position in album
  image_url TEXT NOT NULL,
  thumbnail_url TEXT NOT NULL,
  optimized_url TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CHECK (acquisition_source IN ('purchased', 'pack_opening')),
  CHECK (purchase_price IS NULL OR (purchase_price >= 0.01 AND purchase_price <= 999999.99)),
  CHECK (pack_cost IS NULL OR (pack_cost >= 0.01 AND pack_cost <= 999999.99)),
  CHECK (season >= 1900 AND season <= 2100),
  CHECK (
    (acquisition_source = 'purchased' AND purchase_price IS NOT NULL) OR
    (acquisition_source = 'pack_opening' AND pack_cost IS NOT NULL)
  ),
  -- Prevent duplicates: same card for same user
  UNIQUE (user_id, collection_id, sequence_number)
);

CREATE INDEX idx_cards_user_id ON cards(user_id);
CREATE INDEX idx_cards_collection_id ON cards(collection_id);
CREATE INDEX idx_cards_user_collection ON cards(user_id, collection_id);
CREATE INDEX idx_cards_player_name ON cards(user_id, player_name);
CREATE INDEX idx_cards_team ON cards(user_id, team);
CREATE INDEX idx_cards_season ON cards(user_id, season);
CREATE INDEX idx_cards_collection_name ON cards(user_id, collection_name);
CREATE INDEX idx_cards_sequence ON cards(collection_id, sequence_number);

-- Full-text search index
CREATE INDEX idx_cards_player_name_trgm ON cards USING gin(player_name gin_trgm_ops);
CREATE INDEX idx_cards_team_trgm ON cards USING gin(team gin_trgm_ops);

-- Price History Table
CREATE TABLE price_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id UUID NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL,
  currency VARCHAR(3) NOT NULL,
  source VARCHAR(20) NOT NULL, -- 'ebay', 'wallapop', 'vinted'
  listing_type VARCHAR(20) NOT NULL, -- 'sale' or 'listing'
  listing_url TEXT,
  recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CHECK (source IN ('ebay', 'wallapop', 'vinted')),
  CHECK (listing_type IN ('sale', 'listing')),
  CHECK (amount > 0)
);

CREATE INDEX idx_price_history_card_id ON price_history(card_id);
CREATE INDEX idx_price_history_recorded_at ON price_history(recorded_at);
CREATE INDEX idx_price_history_card_date ON price_history(card_id, recorded_at DESC);

-- Wishlist Table
CREATE TABLE wishlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  collection_id UUID NOT NULL REFERENCES collections(id),
  sequence_number INTEGER NOT NULL,
  priority VARCHAR(10) NOT NULL DEFAULT 'medium',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CHECK (priority IN ('low', 'medium', 'high')),
  UNIQUE (user_id, collection_id, sequence_number)
);

CREATE INDEX idx_wishlist_user_id ON wishlist(user_id);
CREATE INDEX idx_wishlist_user_priority ON wishlist(user_id, priority);
CREATE INDEX idx_wishlist_collection ON wishlist(collection_id, sequence_number);

-- Failed Login Attempts (rate limiting)
CREATE TABLE failed_login_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL,
  attempted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ip_address VARCHAR(45) -- IPv6 support
);

CREATE INDEX idx_failed_attempts_email ON failed_login_attempts(email, attempted_at);
```

### Redis Cache Structure

```typescript
// Session tokens (24 hour TTL)
Key: `session:${token}`
Value: JSON.stringify({ userId, email, createdAt, expiresAt })
TTL: 86400 seconds (24 hours)

// Price cache (24 hour TTL)
Key: `prices:${cardId}`
Value: JSON.stringify({ prices: AggregatedPrices, cachedAt: timestamp })
TTL: 86400 seconds

// Rate limiting (eBay API)
Key: `ratelimit:ebay:${userId}`
Value: number (request count)
TTL: 86400 seconds

// Rate limiting (login attempts)
Key: `ratelimit:login:${email}`
Value: number (failed attempts)
TTL: 900 seconds (15 minutes)

// Search query cache (1 hour TTL)
Key: `search:${userId}:${hashOfFilters}`
Value: JSON.stringify({ cards: Card[], timestamp })
TTL: 3600 seconds
```

### Entity Relationships

```
users 1───────────* cards
  │                  │
  │                  │
  │                  * price_history
  │
  └───────────* wishlist
  │              │
  │              │
  └───────────* sessions

collections 1──────* cards
     │              
     └──────────* wishlist
```

### Data Integrity Rules

1. **Referential Integrity**:
   - Todas las FK con ON DELETE CASCADE excepto collections
   - No permitir huérfanos: card sin user, price sin card

2. **Business Rules**:
   - Un user no puede tener dos cards con mismo (collection_id, sequence_number)
   - Wishlist no puede contener cards que el user ya posee
   - Session expiry es exactamente 24h desde created_at (no rolling window)

3. **Validation Rules**:
   - Emails validados con regex en backend
   - Passwords: bcrypt con cost 12
   - Prices: siempre 2 decimales
   - Sequence numbers: validar contra collection.total_sequence_numbers

## Error Handling

### Error Categories

```typescript
enum ErrorCategory {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  AUTHORIZATION_ERROR = 'AUTHORIZATION_ERROR',
  NOT_FOUND_ERROR = 'NOT_FOUND_ERROR',
  DUPLICATE_ERROR = 'DUPLICATE_ERROR',
  EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
  DATABASE_ERROR = 'DATABASE_ERROR',
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR'
}

interface AppError {
  category: ErrorCategory;
  message: string;
  statusCode: number;
  details?: Record<string, any>;
  timestamp: Date;
  requestId: string;
}
```

### Error Response Format

```typescript
// Standard error response
{
  "error": {
    "category": "VALIDATION_ERROR",
    "message": "Invalid card data",
    "statusCode": 400,
    "details": {
      "playerName": "Player name is required",
      "season": "Season must be a 4-digit year"
    },
    "timestamp": "2024-01-15T10:30:00Z",
    "requestId": "req_abc123xyz"
  }
}
```

### Error Handling Patterns

**1. Input Validation Errors (400)**
```typescript
if (!validateEmail(email)) {
  throw new ValidationError('Invalid email format', {
    field: 'email',
    value: email
  });
}
```

**2. Authentication Errors (401)**
```typescript
if (!session || session.expiresAt < new Date()) {
  throw new AuthenticationError('Session expired or invalid');
}
```

**3. Authorization Errors (403)**
```typescript
if (card.userId !== session.userId) {
  throw new AuthorizationError('You do not own this card');
}
```

**4. Not Found Errors (404)**
```typescript
if (!card) {
  throw new NotFoundError('Card not found', { cardId });
}
```

**5. Duplicate Errors (409)**
```typescript
if (await checkDuplicateCard(userId, cardData)) {
  throw new DuplicateError('Card already exists in your collection');
}
```

**6. External Service Errors (502/503)**
```typescript
try {
  const prices = await fetchFromEbay(searchTerm);
} catch (error) {
  throw new ExternalServiceError('eBay API unavailable', {
    service: 'ebay',
    originalError: error.message
  });
}
```

**7. Database Errors (500)**
```typescript
try {
  await db.card.create({ data: cardData });
} catch (error) {
  if (error.code === 'P2002') { // Prisma unique constraint
    throw new DuplicateError('Card already exists');
  }
  throw new DatabaseError('Failed to create card', {
    operation: 'create',
    table: 'cards'
  });
}
```

**8. Retry Logic con Exponential Backoff**
```typescript
async function retryOperation<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 2000
): Promise<T> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (attempt === maxRetries - 1) throw error;
      
      const delay = baseDelay * Math.pow(2, attempt);
      await sleep(delay);
    }
  }
  throw new Error('Max retries exceeded');
}
```

**9. Circuit Breaker para External APIs**
```typescript
class CircuitBreaker {
  private failures = 0;
  private lastFailureTime?: Date;
  private readonly threshold = 5;
  private readonly timeout = 60000; // 1 minute
  private state: 'closed' | 'open' | 'half-open' = 'closed';
  
  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === 'open') {
      if (Date.now() - this.lastFailureTime!.getTime() > this.timeout) {
        this.state = 'half-open';
      } else {
        throw new Error('Circuit breaker is OPEN');
      }
    }
    
    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }
  
  private onSuccess() {
    this.failures = 0;
    this.state = 'closed';
  }
  
  private onFailure() {
    this.failures++;
    this.lastFailureTime = new Date();
    
    if (this.failures >= this.threshold) {
      this.state = 'open';
    }
  }
}
```

### Global Error Handler (Express Middleware)

```typescript
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  const requestId = req.headers['x-request-id'] as string || generateId();
  
  // Log error
  logger.error('Request error', {
    requestId,
    error: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    userId: req.user?.id
  });
  
  // Determine error type and response
  let appError: AppError;
  
  if (err instanceof ValidationError) {
    appError = {
      category: ErrorCategory.VALIDATION_ERROR,
      message: err.message,
      statusCode: 400,
      details: err.details,
      timestamp: new Date(),
      requestId
    };
  } else if (err instanceof AuthenticationError) {
    appError = {
      category: ErrorCategory.AUTHENTICATION_ERROR,
      message: err.message,
      statusCode: 401,
      timestamp: new Date(),
      requestId
    };
  } else {
    // Default to internal server error
    appError = {
      category: ErrorCategory.INTERNAL_SERVER_ERROR,
      message: 'An unexpected error occurred',
      statusCode: 500,
      timestamp: new Date(),
      requestId
    };
  }
  
  res.status(appError.statusCode).json({ error: appError });
});
```

## Correctness Properties

**Property-Based Testing No Aplica para Esta Funcionalidad**

Después de analizar los requisitos, se ha determinado que property-based testing (PBT) no es apropiado para esta plataforma. Las razones son:

1. **Operaciones CRUD Simples**: La mayoría de la funcionalidad involucra operaciones básicas de base de datos (crear, leer, actualizar, eliminar cromos) que no tienen propiedades universales complejas para probar.

2. **Integraciones con Servicios Externos**: La agregación de precios depende de APIs externas (eBay, Wallapop, Vinted) que no son funciones puras - son mejor probadas con tests de integración y mocks.

3. **Renderizado de UI**: El visualizador de álbumes, diseño responsive, y otros componentes de UI son mejor validados con snapshot tests y tests visuales, no con PBT.

4. **Procesamiento de Imágenes**: El pipeline de carga y optimización de imágenes involucra efectos secundarios (almacenamiento en S3) y es más apropiado para tests de integración.

5. **Autenticación y Sesiones**: El flujo de autenticación (email/password, Google OAuth) y gestión de sesiones involucran estado externo y no son funciones puras.

6. **Lógica de Negocio Simple**: Las funciones de validación, búsqueda, y cálculos estadísticos son relativamente simples y no se benefician significativamente de 100+ iteraciones con datos aleatorios.

**Estrategia de Testing Alternativa:**

En lugar de PBT, esta plataforma utilizará:
- **Unit Tests** (70%): Para funciones de validación, utilidades, cálculos puros
- **Integration Tests** (20%): Para endpoints de API, queries de base de datos, integración de servicios
- **End-to-End Tests** (10%): Para flujos críticos de usuario completos

Esta combinación proporciona cobertura completa sin la complejidad innecesaria de property-based testing para una aplicación que es fundamentalmente orientada a CRUD y UI.

## Testing Strategy

### Visión General de Testing

La estrategia de testing combina múltiples niveles de pruebas para garantizar corrección, rendimiento y confiabilidad del sistema.

**Pirámide de Testing:**
```
           ╱╲
          ╱E2E╲         < 10% - Flujos críticos end-to-end
         ╱────╲
        ╱ Int. ╲        ~ 20% - Integración de servicios
       ╱────────╲
      ╱   Unit   ╲      ~ 70% - Lógica de negocio y funciones puras
     ╱────────────╲
```

### Unit Tests

**Alcance**: Funciones puras, lógica de negocio, utilidades

**Herramientas**:
- Jest para test runner
- Mínimo 80% code coverage
- Mocks con jest.mock() para dependencias externas

**Ejemplos de Unit Tests**:

```typescript
describe('CardValidation', () => {
  describe('validateCardData', () => {
    it('should accept valid card data', () => {
      const validCard = {
        playerName: 'Lionel Messi',
        team: 'Inter Miami',
        season: 2024,
        collectionName: 'Topps Chrome',
        acquisitionSource: 'purchased',
        purchasePrice: 25.50,
        currency: 'EUR'
      };
      
      const result = validateCardData(validCard);
      expect(result.isValid).toBe(true);
    });
    
    it('should reject player name exceeding 100 characters', () => {
      const invalidCard = {
        playerName: 'A'.repeat(101),
        // ... other fields
      };
      
      const result = validateCardData(invalidCard);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Player name must not exceed 100 characters');
    });
    
    it('should reject purchase price outside valid range', () => {
      const invalidCard = {
        // ...
        acquisitionSource: 'purchased',
        purchasePrice: 0.001 // below minimum
      };
      
      const result = validateCardData(invalidCard);
      expect(result.isValid).toBe(false);
    });
  });
});

describe('PriceAggregation', () => {
  it('should calculate correct average from price data', () => {
    const prices = [
      { amount: 10, currency: 'EUR' },
      { amount: 20, currency: 'EUR' },
      { amount: 30, currency: 'EUR' }
    ];
    
    const avg = calculateAverage(prices.map(p => p.amount));
    expect(avg).toBe(20);
  });
  
  it('should handle empty price array', () => {
    const avg = calculateAverage([]);
    expect(avg).toBe(0);
  });
});

describe('CSVExport', () => {
  it('should escape CSV values containing commas', () => {
    const value = 'Messi, Lionel';
    const escaped = escapeCSV(value);
    expect(escaped).toBe('"Messi, Lionel"');
  });
  
  it('should escape CSV values containing quotes', () => {
    const value = 'The "King" Card';
    const escaped = escapeCSV(value);
    expect(escaped).toBe('"The ""King"" Card"');
  });
});
```

### Integration Tests

**Alcance**: Interacción entre servicios, database queries, API endpoints

**Herramientas**:
- Jest + Supertest para API testing
- Testcontainers para PostgreSQL y Redis
- Mock servers para external APIs (eBay, etc.)

**Ejemplos de Integration Tests**:

```typescript
describe('Card Management API', () => {
  let app: Express;
  let db: PrismaClient;
  let testUser: User;
  let authToken: string;
  
  beforeAll(async () => {
    // Start test containers
    db = await setupTestDatabase();
    app = createApp(db);
    
    // Create test user and get auth token
    const result = await request(app)
      .post('/api/auth/register')
      .send({ email: 'test@example.com', password: 'Test1234!' });
    
    testUser = result.body.user;
    authToken = result.body.token;
  });
  
  afterAll(async () => {
    await cleanupTestDatabase(db);
  });
  
  describe('POST /api/cards', () => {
    it('should create a card with valid data', async () => {
      const cardData = {
        playerName: 'Cristiano Ronaldo',
        team: 'Al Nassr',
        season: 2024,
        collectionName: 'Panini Saudi League',
        acquisitionSource: 'purchased',
        purchasePrice: 15.00,
        currency: 'EUR'
      };
      
      const response = await request(app)
        .post('/api/cards')
        .set('Authorization', `Bearer ${authToken}`)
        .field('playerName', cardData.playerName)
        .field('team', cardData.team)
        .field('season', cardData.season.toString())
        .attach('image', './test/fixtures/card-image.jpg');
      
      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.card.playerName).toBe(cardData.playerName);
      expect(response.body.card.thumbnailUrl).toBeDefined();
    });
    
    it('should reject card without authentication', async () => {
      const response = await request(app)
        .post('/api/cards')
        .send({ playerName: 'Test' });
      
      expect(response.status).toBe(401);
    });
    
    it('should reject duplicate card', async () => {
      // Create first card
      await createTestCard(db, testUser.id, { sequenceNumber: 1 });
      
      // Try to create duplicate
      const response = await request(app)
        .post('/api/cards')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          // ... same data with sequenceNumber: 1
        });
      
      expect(response.status).toBe(409);
      expect(response.body.error.category).toBe('DUPLICATE_ERROR');
    });
  });
  
  describe('POST /api/search/cards', () => {
    beforeEach(async () => {
      // Seed test cards
      await createTestCard(db, testUser.id, { playerName: 'Messi' });
      await createTestCard(db, testUser.id, { playerName: 'Ronaldo' });
      await createTestCard(db, testUser.id, { playerName: 'Neymar' });
    });
    
    it('should return cards matching player name', async () => {
      const response = await request(app)
        .post('/api/search/cards')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ playerName: 'Messi' });
      
      expect(response.status).toBe(200);
      expect(response.body.cards).toHaveLength(1);
      expect(response.body.cards[0].playerName).toBe('Messi');
    });
    
    it('should perform case-insensitive search', async () => {
      const response = await request(app)
        .post('/api/search/cards')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ playerName: 'messi' });
      
      expect(response.body.cards).toHaveLength(1);
    });
    
    it('should complete search within 2 seconds', async () => {
      const start = Date.now();
      
      await request(app)
        .post('/api/search/cards')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ playerName: 'Messi' });
      
      const duration = Date.now() - start;
      expect(duration).toBeLessThan(2000);
    });
  });
});

describe('Price Aggregator Service', () => {
  let priceAggregator: PriceAggregatorService;
  let mockEbayAPI: MockEbayServer;
  
  beforeAll(() => {
    mockEbayAPI = new MockEbayServer();
    mockEbayAPI.start();
    priceAggregator = new PriceAggregatorService({
      ebayBaseUrl: mockEbayAPI.url
    });
  });
  
  afterAll(() => {
    mockEbayAPI.stop();
  });
  
  it('should aggregate prices from multiple sources', async () => {
    mockEbayAPI.mockSearchResults([
      { price: 10, currency: 'EUR' },
      { price: 15, currency: 'EUR' }
    ]);
    
    const card = createTestCard({ playerName: 'Messi' });
    const result = await priceAggregator.fetchPricesForCard(card);
    
    expect(result.last30Days.average).toBeCloseTo(12.5);
    expect(result.last30Days.min).toBe(10);
    expect(result.last30Days.max).toBe(15);
  });
  
  it('should cache price data for 24 hours', async () => {
    const card = createTestCard();
    
    // First fetch
    await priceAggregator.fetchPricesForCard(card);
    
    // Mock API to return different data
    mockEbayAPI.mockSearchResults([{ price: 999, currency: 'EUR' }]);
    
    // Second fetch should return cached data
    const result = await priceAggregator.fetchPricesForCard(card);
    expect(result.last30Days.average).not.toBe(999);
  });
  
  it('should handle partial API failures gracefully', async () => {
    mockEbayAPI.mockFailure();
    // Wallapop and Vinted still work
    
    const card = createTestCard();
    const result = await priceAggregator.fetchPricesForCard(card);
    
    // Should still return data from working sources
    expect(result).toBeDefined();
  });
});
```

### End-to-End Tests

**Alcance**: Flujos de usuario completos a través de toda la aplicación

**Herramientas**:
- Playwright para browser automation
- Foco en critical user journeys

**Ejemplos de E2E Tests**:

```typescript
describe('User Authentication Flow', () => {
  test('user can register, login, and access dashboard', async ({ page }) => {
    // 1. Register
    await page.goto('/register');
    await page.fill('input[name="email"]', 'newuser@example.com');
    await page.fill('input[name="password"]', 'SecurePass123!');
    await page.click('button[type="submit"]');
    
    // 2. Should redirect to dashboard
    await expect(page).toHaveURL('/dashboard');
    await expect(page.locator('h1')).toContainText('Dashboard');
    
    // 3. Logout
    await page.click('button:has-text("Logout")');
    await expect(page).toHaveURL('/login');
    
    // 4. Login again
    await page.fill('input[name="email"]', 'newuser@example.com');
    await page.fill('input[name="password"]', 'SecurePass123!');
    await page.click('button[type="submit"]');
    
    await expect(page).toHaveURL('/dashboard');
  });
});

describe('Card Management Flow', () => {
  test('user can add card with image and view it in collection', async ({ page }) => {
    await loginAsTestUser(page);
    
    // 1. Navigate to add card page
    await page.click('a:has-text("Add Card")');
    
    // 2. Fill form
    await page.fill('input[name="playerName"]', 'Kylian Mbappé');
    await page.fill('input[name="team"]', 'Real Madrid');
    await page.fill('input[name="season"]', '2024');
    await page.fill('input[name="collectionName"]', 'Topps Chrome');
    await page.selectOption('select[name="acquisitionSource"]', 'purchased');
    await page.fill('input[name="purchasePrice"]', '35.00');
    
    // 3. Upload image
    await page.setInputFiles('input[type="file"]', './test/fixtures/mbappe.jpg');
    
    // 4. Submit
    await page.click('button[type="submit"]');
    
    // 5. Should show success and redirect
    await expect(page.locator('.toast-success')).toBeVisible();
    await expect(page).toHaveURL(/\/cards/);
    
    // 6. Verify card appears in list
    await expect(page.locator('text=Kylian Mbappé')).toBeVisible();
    
    // 7. Click to view details
    await page.click('text=Kylian Mbappé');
    await expect(page.locator('img[alt*="Mbappé"]')).toBeVisible();
    await expect(page.locator('text=€35.00')).toBeVisible();
  });
});

describe('Album Viewer Flow', () => {
  test('user can navigate album pages and add cards to wishlist', async ({ page }) => {
    await loginAsTestUser(page);
    await seedTestCollection(page); // Helper to create collection with some cards
    
    // 1. Navigate to album viewer
    await page.click('a:has-text("Album View")');
    await page.selectOption('select[name="collection"]', 'Panini Premier League 2024');
    
    // 2. Verify 9 cards per page
    const slots = await page.locator('.album-slot').count();
    expect(slots).toBe(9);
    
    // 3. Navigate to next page
    await page.click('button:has-text("Next")');
    await expect(page.locator('.page-indicator')).toContainText('Page 2');
    
    // 4. Click empty slot
    await page.click('.album-slot.empty').first();
    
    // 5. Add to wishlist
    await page.click('button:has-text("Add to Wishlist")');
    await page.selectOption('select[name="priority"]', 'high');
    await page.click('button:has-text("Confirm")');
    
    // 6. Verify wishlist indicator
    await expect(page.locator('.album-slot.empty').first()).toHaveClass(/wishlisted/);
  });
});

describe('Search and Filter Flow', () => {
  test('user can search cards with multiple filters', async ({ page }) => {
    await loginAsTestUser(page);
    await seedTestCards(page, 50); // Create 50 test cards
    
    // 1. Navigate to search
    await page.click('a:has-text("Search")');
    
    // 2. Apply filters
    await page.fill('input[name="playerName"]', 'Messi');
    await page.selectOption('select[name="season"]', '2023');
    await page.click('button:has-text("Search")');
    
    // 3. Verify results load quickly
    await expect(page.locator('.search-results')).toBeVisible({ timeout: 2000 });
    
    // 4. Verify filtered results
    const results = await page.locator('.card-item').count();
    expect(results).toBeGreaterThan(0);
    expect(results).toBeLessThanOrEqual(100);
    
    // 5. Each result should match filters
    for (const card of await page.locator('.card-item').all()) {
      await expect(card.locator('.player-name')).toContainText('Messi');
      await expect(card.locator('.season')).toContainText('2023');
    }
  });
});
```

### Performance Tests

**Alcance**: Load testing, stress testing, endurance testing

**Herramientas**:
- k6 para load testing
- Targets: P95 latency < 500ms, throughput > 100 req/s

**Ejemplo de Performance Test**:

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '2m', target: 50 },  // Ramp up to 50 users
    { duration: '5m', target: 50 },  // Stay at 50 users
    { duration: '2m', target: 100 }, // Ramp up to 100 users
    { duration: '5m', target: 100 }, // Stay at 100 users
    { duration: '2m', target: 0 },   // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of requests under 500ms
    http_req_failed: ['rate<0.01'],   // Less than 1% failure rate
  },
};

export default function () {
  const baseUrl = 'https://api.example.com';
  const token = 'test_auth_token';
  
  // Test search endpoint
  const searchRes = http.post(
    `${baseUrl}/api/search/cards`,
    JSON.stringify({ playerName: 'Messi' }),
    {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
    }
  );
  
  check(searchRes, {
    'search status is 200': (r) => r.status === 200,
    'search completes under 2s': (r) => r.timings.duration < 2000,
  });
  
  sleep(1);
}
```

### Security Tests

**Alcance**: Authentication, authorization, input validation, injection attacks

**Ejemplos**:

```typescript
describe('Security Tests', () => {
  describe('Authentication Security', () => {
    it('should reject weak passwords', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({ email: 'test@example.com', password: '12345' });
      
      expect(response.status).toBe(400);
      expect(response.body.error.message).toContain('password');
    });
    
    it('should rate limit failed login attempts', async () => {
      // Attempt 5 failed logins
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/auth/login')
          .send({ email: 'test@example.com', password: 'wrong' });
      }
      
      // 6th attempt should be rate limited
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: 'test@example.com', password: 'wrong' });
      
      expect(response.status).toBe(429);
    });
  });
  
  describe('Authorization Security', () => {
    it('should prevent access to other users cards', async () => {
      const user1Token = await getAuthToken('user1@example.com');
      const user2Token = await getAuthToken('user2@example.com');
      
      // User1 creates card
      const createRes = await request(app)
        .post('/api/cards')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ /* card data */ });
      
      const cardId = createRes.body.card.id;
      
      // User2 tries to access user1's card
      const accessRes = await request(app)
        .get(`/api/cards/${cardId}`)
        .set('Authorization', `Bearer ${user2Token}`);
      
      expect(accessRes.status).toBe(403);
    });
  });
  
  describe('Input Validation Security', () => {
    it('should sanitize SQL injection attempts', async () => {
      const token = await getAuthToken();
      
      const response = await request(app)
        .post('/api/search/cards')
        .set('Authorization', `Bearer ${token}`)
        .send({ playerName: "' OR '1'='1" });
      
      // Should not return all cards or error
      expect(response.status).toBe(200);
      expect(response.body.cards).toHaveLength(0);
    });
    
    it('should prevent XSS in card names', async () => {
      const token = await getAuthToken();
      
      const response = await request(app)
        .post('/api/cards')
        .set('Authorization', `Bearer ${token}`)
        .send({
          playerName: '<script>alert("XSS")</script>',
          // ... other fields
        });
      
      expect(response.status).toBe(400);
    });
  });
});
```

