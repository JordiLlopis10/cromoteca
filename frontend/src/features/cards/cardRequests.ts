import type { AxiosProgressEvent } from 'axios';
import { client } from '@/api/client';
import type { Card } from '@/types';
import type { CardPayload } from './cardFormSchema';

/** Procesar una imagen puede llevar hasta 60 s en el servidor (Req 10.9). */
const UPLOAD_TIMEOUT_MS = 70_000;

type ProgressHandler = (percentage: number) => void;

function uploadProgress(onProgress?: ProgressHandler) {
  return (event: AxiosProgressEvent) => {
    if (onProgress && event.total) {
      onProgress(Math.round((event.loaded / event.total) * 100));
    }
  };
}

function toFormData(payload: CardPayload, image: File): FormData {
  const form = new FormData();
  for (const [field, value] of Object.entries(payload)) {
    if (value !== null && value !== undefined) {
      form.append(field, String(value));
    }
  }
  form.append('image', image);
  return form;
}

export async function createCardRequest(
  payload: CardPayload,
  image?: File | null,
  onProgress?: ProgressHandler,
): Promise<Card> {
  const { data } = await client.post<{ card: Card }>(
    '/cards',
    image ? toFormData(payload, image) : payload,
    { timeout: UPLOAD_TIMEOUT_MS, onUploadProgress: uploadProgress(onProgress) },
  );
  return data.card;
}

export async function updateCardRequest(cardId: string, payload: CardPayload): Promise<Card> {
  const { data } = await client.put<{ card: Card }>(`/cards/${cardId}`, payload);
  return data.card;
}

export async function uploadCardImage(
  cardId: string,
  image: File,
  onProgress?: ProgressHandler,
): Promise<Card> {
  const form = new FormData();
  form.append('image', image);
  const { data } = await client.post<{ card: Card }>(`/cards/${cardId}/image`, form, {
    timeout: UPLOAD_TIMEOUT_MS,
    onUploadProgress: uploadProgress(onProgress),
  });
  return data.card;
}
