import os from 'node:os';
import path from 'node:path';

// Se ejecuta antes de importar nada de la aplicación en cada archivo de tests.
process.env.NODE_ENV = 'test';
process.env.REDIS_URL = 'memory://';
process.env.STORAGE_DRIVER = 'local';
process.env.LOCAL_STORAGE_DIR = path.join(os.tmpdir(), 'cromoteca-test-uploads');
process.env.PRICE_PROVIDER_MOCK = 'true';
// Los tests no salen a internet: el proveedor de fotos se sustituye donde haga falta.
process.env.PLAYER_PHOTO_PROVIDER = 'none';
process.env.DB_RETRY_DELAY_MS = '5';
process.env.DB_WRITE_TIMEOUT_MS = '5000';
process.env.FRONTEND_URL = 'http://frontend.test';
process.env.PUBLIC_API_URL = 'http://api.test';
// Los tests unitarios no llegan a conectar: el cliente de Prisma conecta bajo demanda.
process.env.DATABASE_URL ??= 'postgresql://unused:unused@localhost:1/unused';
