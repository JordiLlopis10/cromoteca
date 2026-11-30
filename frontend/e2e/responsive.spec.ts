import { expect, test } from '@playwright/test';
import { PASSWORD } from './helpers';

const VIEWPORTS = [
  { name: 'móvil', width: 390, height: 844, columns: 2 },
  { name: 'tableta', width: 820, height: 1100, columns: 3 },
  { name: 'escritorio', width: 1280, height: 800, columns: 5 },
];

async function loginAsDemoUser(page: import('@playwright/test').Page) {
  await page.goto('/login');
  await page.fill('input[name="email"]', 'ana@cromoteca.dev');
  await page.fill('input[name="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/dashboard/);
}

for (const { name, width, height, columns } of VIEWPORTS) {
  test.describe(`diseño ${name} (${width}px)`, () => {
    test.use({ viewport: { width, height } });

    test.beforeEach(async ({ page }) => {
      await loginAsDemoUser(page);
    });

    test(`la cuadrícula de cromos tiene ${columns} columnas`, async ({ page }) => {
      await page.goto('/cards');
      await page.locator('.card-item').first().waitFor();

      const firstRowTop = await page
        .locator('.card-item')
        .first()
        .evaluate((element) => element.getBoundingClientRect().top);
      const tops = await page
        .locator('.card-item')
        .evaluateAll((elements) => elements.map((el) => el.getBoundingClientRect().top));

      expect(tops.filter((top) => Math.abs(top - firstRowTop) < 2)).toHaveLength(columns);
    });

    test('ninguna página se desborda en horizontal', async ({ page }) => {
      for (const path of [
        '/dashboard',
        '/cards',
        '/search',
        '/album',
        '/wishlist',
        '/statistics',
      ]) {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `desbordamiento en ${path}`).toBeLessThanOrEqual(0);
      }
    });

    test('cada página del álbum muestra 3 columnas', async ({ page }) => {
      await page.goto('/album');
      await page.locator('.album-cover a').first().click();
      const albumPage = page.locator('.album-page').first();
      await albumPage.locator('.album-slot').first().waitFor();

      const firstRowTop = await albumPage
        .locator('.album-slot')
        .first()
        .evaluate((element) => element.getBoundingClientRect().top);
      const tops = await albumPage
        .locator('.album-slot')
        .evaluateAll((elements) => elements.map((el) => el.getBoundingClientRect().top));

      expect(tops.filter((top) => Math.abs(top - firstRowTop) < 2)).toHaveLength(3);
    });

    test('el álbum abierto no se desborda en horizontal', async ({ page }) => {
      await page.goto('/album');
      await page.locator('.album-cover a').first().click();
      await page.locator('.album-slot').first().waitFor();
      await page.waitForLoadState('networkidle');

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}

test.describe('navegación móvil', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('usa menú hamburguesa', async ({ page }) => {
    await loginAsDemoUser(page);

    await expect(page.getByRole('link', { name: 'Estadísticas' })).toBeHidden();

    await page.getByRole('button', { name: 'Abrir menú' }).click();
    await page.getByRole('link', { name: 'Estadísticas' }).click();

    await expect(page).toHaveURL(/\/statistics/);
  });

  test('los filtros de búsqueda están en un panel lateral', async ({ page }) => {
    await loginAsDemoUser(page);
    await page.goto('/search');

    await expect(page.locator('input[name="playerName"]')).toBeHidden();

    await page.getByRole('button', { name: 'Filtros' }).click();

    await expect(page.locator('input[name="playerName"]')).toBeVisible();
  });

  test('los botones tienen al menos 44 px de alto', async ({ page }) => {
    await loginAsDemoUser(page);
    await page.goto('/cards');
    await page.locator('.card-item').first().waitFor();

    const heights = await page
      .locator('main button:visible, header button:visible')
      .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().height));

    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  });
});
