export interface ObjectStorage {
  /** Deja el almacenamiento listo para usarse. Se llama al arrancar. */
  prepare?(): Promise<void>;
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** Borrar un objeto que no existe no es un error. */
  delete(key: string): Promise<void>;
  urlFor(key: string): string;
  /** Devuelve la clave de un objeto a partir de su URL pública, o null si es ajena. */
  keyFromUrl(url: string): string | null;
}

export function stripBaseUrl(url: string, baseUrl: string): string | null {
  const prefix = `${baseUrl.replace(/\/$/, '')}/`;
  return url.startsWith(prefix) ? url.slice(prefix.length) : null;
}
