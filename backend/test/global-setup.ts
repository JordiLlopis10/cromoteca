import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 54331;
const USER = 'postgres';
const PASSWORD = 'password';
const DATABASE = 'cromoteca_test';

/**
 * Prepara la base de datos de los tests de integración.
 * Con TEST_DATABASE_URL (por ejemplo, en CI) usa ese servidor; si no, arranca un
 * PostgreSQL 15 real embebido, sin necesidad de Docker.
 */
export default async function globalSetup(): Promise<void> {
  let databaseUrl = process.env.TEST_DATABASE_URL;

  if (!databaseUrl) {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cromoteca-pg-'));
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: EmbeddedPostgres } = require('embedded-postgres');
    const server = new EmbeddedPostgres({
      databaseDir: dataDir,
      user: USER,
      password: PASSWORD,
      port: PORT,
      persistent: false,
      // Como en producción: sin esto, en Windows la base usaría WIN1252.
      initdbFlags: ['--encoding=UTF8'],
      onLog: () => undefined,
      onError: () => undefined,
    });
    await server.initialise();
    await server.start();
    await server.createDatabase(DATABASE);

    (globalThis as Record<string, unknown>).__EMBEDDED_POSTGRES__ = server;
    databaseUrl = `postgresql://${USER}:${PASSWORD}@localhost:${PORT}/${DATABASE}`;
  }

  // Los workers de Jest heredan este entorno.
  process.env.DATABASE_URL = databaseUrl;

  execSync('npx prisma migrate deploy', {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'pipe',
  });
}
