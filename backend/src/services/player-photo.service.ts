/**
 * Fotos de referencia de los jugadores para los cromos que no tienen foto propia.
 *
 * Se buscan en Wikipedia (primero en español y luego en inglés) y solo se aceptan imágenes
 * con licencia libre de Wikimedia Commons, guardando autor y licencia para poder citarlos.
 * La foto se descarga una vez, se recorta con la proporción de un cromo y se sirve desde
 * nuestro almacenamiento: el navegador del usuario nunca contacta con Wikimedia.
 */
import { createHash } from 'node:crypto';
import { env } from '../config/env';
import type { PlayerPhoto as PlayerPhotoRow } from '../generated/prisma/client';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { storePlayerPhoto } from './image.service';

export interface PlayerPhoto {
  playerName: string;
  url: string;
  source: string;
  sourceUrl: string | null;
  author: string | null;
  license: string | null;
  licenseUrl: string | null;
}

/** Lo que devuelve un proveedor: dónde descargar la foto y cómo citarla. */
export interface FoundPhoto {
  downloadUrl: string;
  sourceUrl: string | null;
  author: string | null;
  license: string | null;
  licenseUrl: string | null;
}

export interface PlayerPhotoProvider {
  readonly name: string;
  /** El equipo es solo una pista para distinguir jugadores con el mismo nombre. */
  find(playerName: string, team?: string): Promise<FoundPhoto | null>;
  download(url: string): Promise<Buffer>;
}

/** Una búsqueda sin resultado no se repite hasta pasada una semana. */
export const NOT_FOUND_RETRY_MS = 7 * 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 5_000;
const MAX_DOWNLOAD_BYTES = 10 * 1024 * 1024;
const USER_AGENT = 'Cromoteca/1.0 (coleccion personal de cromos de futbol)';

export function normalizePlayerName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .slice(0, 100);
}

const tokens = (value: string) => new Set(normalizePlayerName(value).split(' ').filter(Boolean));

/**
 * El título del artículo debe ser el jugador buscado: «Isco» encaja con «Isco», pero
 * «Vinícius Júnior» no con «Igor Vinícius». Se ignora la aclaración entre paréntesis.
 */
export function namesMatch(playerName: string, articleTitle: string): boolean {
  const wanted = tokens(playerName);
  const title = tokens(articleTitle.replace(/\(.*?\)/g, ''));
  if (wanted.size === 0 || title.size === 0) return false;
  const contains = (a: Set<string>, b: Set<string>) => [...b].every((token) => a.has(token));
  return contains(title, wanted) || contains(wanted, title);
}

const FOOTBALLER = /futbolista|jugador de f[uú]tbol|footballer|football(er)? player|soccer player/i;

interface SearchPage {
  title: string;
  index?: number;
  description?: string;
  pageimage?: string;
}

/** Elige el primer resultado que sea un futbolista con ese nombre y tenga foto libre. */
export function pickFootballerPage(playerName: string, pages: SearchPage[]): SearchPage | null {
  const sorted = [...pages].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  return (
    sorted.find(
      (page) =>
        Boolean(page.pageimage) &&
        FOOTBALLER.test(page.description ?? '') &&
        namesMatch(playerName, page.title),
    ) ?? null
  );
}

/** El autor viene en HTML (normalmente un enlace a su página de usuario). */
export function plainText(html: string | undefined): string | null {
  if (!html) return null;
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text ? text.slice(0, 200) : null;
}

type FetchFn = typeof fetch;

/** Solo se descargan imágenes alojadas en Wikimedia, por HTTPS. */
function isWikimediaUrl(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' && hostname.endsWith('.wikimedia.org');
  } catch {
    return false;
  }
}

export class WikipediaPhotoProvider implements PlayerPhotoProvider {
  readonly name = 'wikipedia';

  constructor(private readonly fetchFn: FetchFn = fetch) {}

  private async getJson(url: URL): Promise<unknown> {
    const response = await this.fetchFn(url, {
      headers: { 'User-Agent': USER_AGENT, 'Api-User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`Wikipedia respondió ${response.status}`);
    }
    return response.json();
  }

  private apiUrl(lang: string, params: Record<string, string>): URL {
    const url = new URL(`https://${lang}.wikipedia.org/w/api.php`);
    const all = { action: 'query', format: 'json', formatversion: '2', ...params };
    for (const [key, value] of Object.entries(all)) url.searchParams.set(key, value);
    return url;
  }

  async find(playerName: string, team?: string): Promise<FoundPhoto | null> {
    // Con el equipo, «Ederson» es el portero del City y no otro Ederson; si así no sale
    // nadie (un traspaso reciente, un equipo mal escrito), se busca solo por el nombre.
    const attempts = [
      ...(team ? [{ lang: 'es', query: `${playerName} ${team} futbolista` }] : []),
      { lang: 'es', query: `${playerName} futbolista` },
      { lang: 'en', query: `${playerName} footballer` },
    ];
    for (const { lang, query } of attempts) {
      const search = (await this.getJson(
        this.apiUrl(lang, {
          generator: 'search',
          gsrsearch: query,
          gsrlimit: '5',
          gsrnamespace: '0',
          // pageimages solo devuelve imágenes con licencia libre (pilicense=free por defecto).
          prop: 'pageimages|description',
          piprop: 'name',
        }),
      )) as { query?: { pages?: SearchPage[] } };

      const page = pickFootballerPage(playerName, search.query?.pages ?? []);
      if (!page?.pageimage) continue;

      const photo = await this.imageInfo(lang, page.pageimage);
      if (photo) return photo;
    }
    return null;
  }

  private async imageInfo(lang: string, fileName: string): Promise<FoundPhoto | null> {
    const info = (await this.getJson(
      this.apiUrl(lang, {
        titles: `File:${fileName}`,
        prop: 'imageinfo',
        iiprop: 'url|extmetadata',
        iiurlwidth: '800',
        iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl',
      }),
    )) as {
      query?: {
        pages?: Array<{
          imageinfo?: Array<{
            thumburl?: string;
            url?: string;
            descriptionurl?: string;
            extmetadata?: Record<string, { value?: string } | undefined>;
          }>;
        }>;
      };
    };

    const image = info.query?.pages?.[0]?.imageinfo?.[0];
    const downloadUrl = image?.thumburl ?? image?.url;
    if (!image || !downloadUrl || !isWikimediaUrl(downloadUrl)) return null;

    const meta = image.extmetadata ?? {};
    return {
      downloadUrl,
      sourceUrl: image.descriptionurl ?? null,
      author: plainText(meta.Artist?.value),
      license: plainText(meta.LicenseShortName?.value)?.slice(0, 50) ?? null,
      licenseUrl: meta.LicenseUrl?.value ?? null,
    };
  }

  async download(url: string): Promise<Buffer> {
    if (!isWikimediaUrl(url)) {
      throw new Error('Solo se descargan imágenes de Wikimedia');
    }
    const response = await this.fetchFn(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS * 2),
    });
    if (!response.ok) {
      throw new Error(`Wikimedia respondió ${response.status}`);
    }
    const declared = Number(response.headers.get('content-length') ?? 0);
    if (declared > MAX_DOWNLOAD_BYTES) {
      throw new Error('La imagen es demasiado grande');
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > MAX_DOWNLOAD_BYTES) {
      throw new Error('La imagen es demasiado grande');
    }
    return buffer;
  }
}

/** Como mucho dos búsquedas a la vez: Wikimedia pide no saturar su API. */
function createLimiter(max: number) {
  let active = 0;
  const queue: Array<() => void> = [];
  return async <T>(task: () => Promise<T>): Promise<T> => {
    if (active >= max) {
      await new Promise<void>((resolve) => queue.push(resolve));
    }
    active += 1;
    try {
      return await task();
    } finally {
      active -= 1;
      queue.shift()?.();
    }
  };
}

const limit = createLimiter(2);
const inFlight = new Map<string, Promise<PlayerPhoto | null>>();

let provider: PlayerPhotoProvider | null =
  env.PLAYER_PHOTO_PROVIDER === 'wikipedia' ? new WikipediaPhotoProvider() : null;

/** Para los tests: sustituye el proveedor (o lo desactiva con null). */
export function setPlayerPhotoProvider(next: PlayerPhotoProvider | null): void {
  provider = next;
}

function toPlayerPhoto(row: PlayerPhotoRow): PlayerPhoto | null {
  if (row.status !== 'found' || !row.imageUrl) return null;
  return {
    playerName: row.playerName,
    url: row.imageUrl,
    source: row.source ?? 'wikipedia',
    sourceUrl: row.sourceUrl,
    author: row.author,
    license: row.license,
    licenseUrl: row.licenseUrl,
  };
}

const storageKey = (nameKey: string) =>
  createHash('sha256').update(nameKey).digest('hex').slice(0, 24);

async function fetchAndStore(
  source: PlayerPhotoProvider,
  nameKey: string,
  playerName: string,
  team: string | undefined,
): Promise<PlayerPhoto | null> {
  try {
    const found = await source.find(playerName, team);
    if (!found) {
      await prisma.playerPhoto.upsert({
        where: { nameKey },
        create: { nameKey, playerName, status: 'not_found' },
        update: { status: 'not_found', fetchedAt: new Date() },
      });
      return null;
    }

    const imageUrl = await storePlayerPhoto(
      await source.download(found.downloadUrl),
      storageKey(nameKey),
    );
    const data = {
      playerName,
      status: 'found',
      imageUrl,
      source: source.name,
      sourceUrl: found.sourceUrl,
      author: found.author,
      license: found.license,
      licenseUrl: found.licenseUrl,
      fetchedAt: new Date(),
    };
    const row = await prisma.playerPhoto.upsert({
      where: { nameKey },
      create: { nameKey, ...data },
      update: data,
    });
    return toPlayerPhoto(row);
  } catch (error) {
    // Un fallo de red no se recuerda: se volverá a intentar en la próxima visita.
    logger.warn('No se pudo obtener la foto del jugador', {
      playerName,
      error: String(error),
    });
    return null;
  }
}

/**
 * La foto se guarda por nombre: el equipo solo ayuda en la primera búsqueda. Dos
 * jugadores con el mismo nombre comparten foto (la del primero que se buscó).
 */
export async function getPlayerPhoto(
  playerName: string,
  team?: string,
): Promise<PlayerPhoto | null> {
  const name = playerName.trim();
  const nameKey = normalizePlayerName(name);
  if (!nameKey) return null;

  const cached = await prisma.playerPhoto.findUnique({ where: { nameKey } });
  if (cached?.status === 'found') return toPlayerPhoto(cached);

  const source = provider;
  if (!source) return null;
  if (cached && Date.now() - cached.fetchedAt.getTime() < NOT_FOUND_RETRY_MS) return null;

  const pending = inFlight.get(nameKey);
  if (pending) return pending;

  const request = limit(() =>
    fetchAndStore(source, nameKey, name, team?.trim() || undefined),
  ).finally(() => inFlight.delete(nameKey));
  inFlight.set(nameKey, request);
  return request;
}

/** Al dar de alta un cromo se busca ya la foto, para que esté lista al abrir el álbum. */
export function prefetchPlayerPhoto(playerName: string, team?: string): void {
  if (!provider) return;
  getPlayerPhoto(playerName, team).catch((error: unknown) => {
    logger.warn('Falló la búsqueda anticipada de la foto', { error: String(error) });
  });
}
