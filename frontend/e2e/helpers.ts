import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'Password123!';

export const uniqueId = () => Math.random().toString(36).slice(2, 10);

export async function registerNewUser(page: Page): Promise<string> {
  const email = `e2e-${uniqueId()}@example.com`;
  await page.goto('/register');
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/dashboard/);
  return email;
}

export async function logout(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page).toHaveURL(/\/login/);
}

export interface NewCard {
  playerName: string;
  team: string;
  season: string;
  collectionName: string;
  sequenceNumber: string;
  price?: string;
  /** Solo si la colección aún no existe. */
  totalCards?: string;
}

// PNG válido de 1x1: basta para recorrer todo el flujo de imágenes del backend.
const PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

export async function addCard(page: Page, card: NewCard, withImage = false): Promise<void> {
  await page.goto('/cards?new=1');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Añadir cromo' })).toBeVisible();

  if (withImage) {
    await page.setInputFiles('input[type="file"]', {
      name: 'cromo.png',
      mimeType: 'image/png',
      buffer: PIXEL_PNG,
    });
  }

  await page.fill('input[name="playerName"]', card.playerName);
  await page.fill('input[name="team"]', card.team);
  await page.fill('input[name="season"]', card.season);
  await page.fill('input[name="collectionName"]', card.collectionName);
  await page.fill('input[name="sequenceNumber"]', card.sequenceNumber);

  if (card.totalCards) {
    await dialog.getByRole('combobox', { name: 'Editorial' }).click();
    await page.getByRole('option', { name: 'Panini' }).click();
    await page.fill('input[name="totalSequenceNumbers"]', card.totalCards);
  }

  if (card.price) {
    await dialog.getByRole('button', { name: 'Comprado' }).click();
    await page.fill('input[name="purchasePrice"]', card.price);
  }

  await dialog.getByRole('button', { name: 'Añadir cromo' }).click();
  await expect(page.getByText('Cromo añadido a tu colección')).toBeVisible();
}
