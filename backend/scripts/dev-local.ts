/**
 * Arranca la API sin Docker: PostgreSQL 15 real embebido, Redis simulado en proceso,
 * imágenes en disco y precios simulados. Los datos se guardan en backend/.local.
 */
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import type EmbeddedPostgres from 'embedded-postgres' with { 'resolution-mode': 'import' };

const LOCAL_DIR = path.resolve('.local');
const PG_DATA_DIR = path.join(LOCAL_DIR, 'pgdata');
const PG_PORT = 54329;
const PG_CREDENTIAL = 'cromoteca';
const DATABASE = 'cromoteca';

function isPortOpen(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1');
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });
}

/** Las bases creadas antes de forzar UTF-8 no admiten todos los nombres de jugadores. */
async function warnIfNotUtf8(postgres: EmbeddedPostgres): Promise<void> {
  const client = postgres.getPgClient('postgres');
  try {
    await client.connect();
    const { rows } = await client.query<{ encoding: string }>(
      'SELECT pg_encoding_to_char(encoding) AS encoding FROM pg_database WHERE datname = $1',
      [DATABASE],
    );
    const encoding = rows[0]?.encoding;
    if (encoding && encoding !== 'UTF8') {
      console.warn(
        `\n⚠ La base de datos local usa ${encoding} y no admite nombres como «Modrić».` +
          '\n  Para recrearla en UTF-8 con los datos de demostración, detén la aplicación y borra backend/.local.\n',
      );
    }
  } catch {
    // Es solo un aviso: si no se puede comprobar, se sigue arrancando.
  } finally {
    await client.end().catch(() => undefined);
  }
}

async function main(): Promise<void> {
  const { default: EmbeddedPostgres } = await import('embedded-postgres');
  const firstRun = !fs.existsSync(path.join(PG_DATA_DIR, 'PG_VERSION'));

  const postgres = new EmbeddedPostgres({
    databaseDir: PG_DATA_DIR,
    user: PG_CREDENTIAL,
    password: PG_CREDENTIAL,
    port: PG_PORT,
    persistent: true,
    // Sin esto, en Windows la base hereda WIN1252 y rechaza nombres como «Modrić».
    initdbFlags: ['--encoding=UTF8'],
    onLog: () => undefined,
    onError: (message) => console.error('[postgres]', message),
  });

  if (firstRun) {
    console.log('Inicializando PostgreSQL local...');
    await postgres.initialise();
  }
  // Si una ejecución anterior se cerró de golpe, su PostgreSQL sigue activo: se reutiliza.
  const alreadyRunning = await isPortOpen(PG_PORT);
  if (!alreadyRunning) {
    await postgres.start();
  }
  if (firstRun) {
    await postgres.createDatabase(DATABASE);
  } else {
    await warnIfNotUtf8(postgres);
  }

  const environment: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: `postgresql://${PG_CREDENTIAL}:${PG_CREDENTIAL}@localhost:${PG_PORT}/${DATABASE}`,
    REDIS_URL: 'memory://',
    STORAGE_DRIVER: 'local',
    LOCAL_STORAGE_DIR: path.join(LOCAL_DIR, 'uploads'),
    PRICE_PROVIDER_MOCK: process.env.PRICE_PROVIDER_MOCK ?? 'true',
  };

  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: environment });
  if (firstRun) {
    console.log('Cargando datos de demostración...');
    execSync('npx tsx prisma/seed.ts', { stdio: 'inherit', env: environment });
  }

  const api = spawn('npx tsx watch src/index.ts', {
    stdio: 'inherit',
    env: environment,
    shell: true,
  });

  let stopping = false;
  const shutdown = async () => {
    if (stopping) return;
    stopping = true;
    api.kill();
    if (!alreadyRunning) {
      await postgres.stop();
    }
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
  api.on('exit', () => void shutdown());
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
