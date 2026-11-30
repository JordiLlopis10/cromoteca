import { useGetPlayerPhotoQuery } from '@/api/api';
import type { PlayerPhoto } from '@/types';

/**
 * Foto de referencia del jugador. Solo se pide cuando el cromo no tiene foto propia:
 * la foto del cromo del usuario siempre tiene prioridad. El equipo ayuda a distinguir
 * jugadores con el mismo nombre.
 */
export function usePlayerPhoto(
  playerName: string,
  team?: string,
  { skip = false }: { skip?: boolean } = {},
): { photo: PlayerPhoto | null; isLoading: boolean } {
  const name = playerName.trim();
  const { data, isLoading } = useGetPlayerPhotoQuery(
    { name, ...(team?.trim() ? { team: team.trim() } : {}) },
    { skip: skip || !name },
  );
  return { photo: data ?? null, isLoading };
}

/** «Foto: Autor · CC BY-SA 4.0»: la atribución que piden las licencias libres. */
export function photoCredit(photo: PlayerPhoto): string {
  const parts = [photo.author, photo.license].filter(Boolean);
  return `Foto: ${parts.length ? parts.join(' · ') : 'Wikimedia Commons'}`;
}
