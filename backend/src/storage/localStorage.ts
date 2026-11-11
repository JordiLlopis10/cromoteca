import fs from 'node:fs/promises';
import path from 'node:path';
import { stripBaseUrl, type ObjectStorage } from './types';

/** Almacenamiento en disco para trabajar sin MinIO. Express sirve la carpeta en /media. */
export class LocalStorage implements ObjectStorage {
  private readonly baseUrl: string;

  constructor(
    private readonly directory: string,
    publicApiUrl: string,
  ) {
    this.baseUrl = `${publicApiUrl.replace(/\/$/, '')}/media`;
  }

  private resolve(key: string): string {
    const target = path.resolve(this.directory, key);
    if (!target.startsWith(path.resolve(this.directory) + path.sep)) {
      throw new Error(`Clave de almacenamiento inválida: ${key}`);
    }
    return target;
  }

  async put(key: string, body: Buffer): Promise<void> {
    const target = this.resolve(key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, body);
  }

  async delete(key: string): Promise<void> {
    await fs.rm(this.resolve(key), { force: true });
  }

  urlFor(key: string): string {
    return `${this.baseUrl}/${key}`;
  }

  keyFromUrl(url: string): string | null {
    return stripBaseUrl(url, this.baseUrl);
  }
}
