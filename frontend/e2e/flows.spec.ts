import fs from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { addCard, logout, PASSWORD, registerNewUser, uniqueId } from './helpers';

test.describe('autenticación', () => {
  test('registro, cierre de sesión y nuevo inicio de sesión', async ({ page }) => {
    const email = await registerNewUser(page);
    await expect(page.getByRole('heading', { name: 'Inicio' })).toBeVisible();

    await logout(page);

    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', PASSWORD);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('credenciales incorrectas muestran el motivo', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', `nadie-${uniqueId()}@example.com`);
    await page.fill('input[name="password"]', 'incorrecta123');
    await page.click('button[type="submit"]');

    await expect(page.getByText('Email o contraseña incorrectos')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('una ruta protegida sin sesión lleva al login y después vuelve', async ({ page }) => {
    const email = await registerNewUser(page);
    await logout(page);

    await page.goto('/statistics');
    await expect(page).toHaveURL(/\/login/);

    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', PASSWORD);
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/statistics/);
  });

  test('una sesión revocada devuelve al login', async ({ page }) => {
    await registerNewUser(page);
    const token = await page.evaluate(() => {
      const stored = localStorage.getItem('cromoteca.auth');
      return stored ? (JSON.parse(stored) as { token: string }).token : '';
    });
    await page.request.post('/api/auth/logout', {
      headers: { Authorization: `Bearer ${token}` },
    });

    await page.goto('/cards');

    await expect(page).toHaveURL(/\/login/);
  });

  test('la sesión se conserva al recargar', async ({ page }) => {
    await registerNewUser(page);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Inicio' })).toBeVisible();
  });

  test('sin Google configurado el acceso con Google vuelve al login con un aviso', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: 'Continuar con Google' }).click();

    await expect(page.getByText('no está configurado')).toBeVisible();
  });
});

test('flujo completo: cromo, búsqueda, álbum, precios, estadísticas y exportación', async ({
  page,
}) => {
  const collectionName = `Panini E2E ${uniqueId()}`;
  await registerNewUser(page);

  await addCard(
    page,
    {
      playerName: 'Kylian Mbappé',
      team: 'Real Madrid',
      season: '2024',
      collectionName,
      sequenceNumber: '2',
      price: '35,50',
      totalCards: '18',
    },
    true,
  );

  // Aparece en la lista con su imagen.
  await expect(page.getByAltText('Cromo de Kylian Mbappé').first()).toBeVisible();

  // Búsqueda parcial sin distinguir mayúsculas.
  await page.getByRole('link', { name: 'Buscar' }).click();
  await page.fill('input[name="playerName"]', 'MBAP');
  await expect(page.locator('.search-results .player-name')).toHaveText(['Kylian Mbappé']);

  // Álbum: se elige en la estantería; ranura ocupada y 9 ranuras por página.
  await page.getByRole('link', { name: 'Álbumes', exact: true }).click();
  await page.getByRole('link', { name: `Abrir el álbum ${collectionName} 2024` }).click();
  const firstPage = page.getByRole('region', { name: 'Página 1', exact: true });
  await expect(firstPage.locator('.album-slot')).toHaveCount(9);
  await expect(page.locator('.album-slot.owned')).toHaveCount(1);
  await expect(page.getByText('1 de 18 cromos')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Anterior' })).toBeDisabled();

  // Ficha del cromo: precios e historial.
  await page.locator('.album-slot.owned').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/Precios simulados/)).toBeVisible();
  await expect(dialog.getByText('35,50 €')).toBeVisible();
  await dialog.getByRole('button', { name: 'Ver la tabla de precios' }).click();
  await expect(dialog.getByRole('cell', { name: /Simulado/ }).first()).toBeVisible();
  await dialog.getByRole('button', { name: 'Cerrar' }).last().click();

  // Estadísticas actualizadas.
  await page.getByRole('link', { name: 'Estadísticas' }).click();
  await expect(page.getByText('5,6 %')).toBeVisible();
  await expect(page.getByText('35,50 €').first()).toBeVisible();

  // Exportación: el archivo descargado contiene el cromo.
  await page.getByRole('link', { name: 'Exportar' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar CSV' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^collection_export_\d{8}_\d{6}\.csv$/);
  const content = await fs.readFile(await download.path(), 'utf8');
  expect(content).toContain('player,team,season,collection,acquisition_source,price,currency');
  expect(content).toContain(`Kylian Mbappé,Real Madrid,2024,${collectionName},purchased,35.50,EUR`);
});

test('lista de deseos: marcar, priorizar, adquirir y eliminar', async ({ page }) => {
  const collectionName = `Panini Deseos ${uniqueId()}`;
  await registerNewUser(page);
  await addCard(page, {
    playerName: 'Pedri',
    team: 'Barcelona',
    season: '2024',
    collectionName,
    sequenceNumber: '1',
    totalCards: '18',
  });

  await page.goto('/album');
  await page.getByRole('link', { name: `Abrir el álbum ${collectionName} 2024` }).click();

  // Marca dos cromos vacíos.
  await page.getByRole('button', { name: 'Ranura 2: sin cromo' }).click();
  await page.getByRole('radio', { name: 'Necesitado' }).check();
  await page.getByRole('button', { name: 'Añadir a la lista' }).click();
  await expect(
    page.getByRole('button', { name: 'Ranura 2: Necesitado, prioridad media' }),
  ).toHaveClass(/wishlisted/);

  await page.getByRole('button', { name: 'Ranura 3: sin cromo' }).click();
  await page.getByRole('button', { name: 'Añadir a la lista' }).click();
  await expect(
    page.getByRole('button', { name: 'Ranura 3: Deseado, prioridad media' }),
  ).toBeVisible();

  // Cambia la prioridad en la lista de deseos.
  await page.getByRole('link', { name: 'Deseos', exact: true }).click();
  await expect(page.getByText('2 cromos')).toBeVisible();
  await page.getByRole('combobox', { name: 'Prioridad' }).first().click();
  await page.getByRole('option', { name: 'Alta' }).click();
  await page.getByRole('button', { name: 'Alta' }).click();
  await expect(page.getByRole('heading', { name: /N\.º/ })).toHaveCount(1);
  await page.getByRole('button', { name: 'Todas' }).click();

  // Adquirir un cromo lo quita de la lista.
  await addCard(page, {
    playerName: 'Gavi',
    team: 'Barcelona',
    season: '2024',
    collectionName,
    sequenceNumber: '2',
  });
  await page.goto('/wishlist');
  await expect(page.getByText('1 cromos')).toBeVisible();

  // Eliminación manual.
  await page.getByRole('button', { name: /^Quitar el cromo 3/ }).click();
  await expect(page.getByText('Tu lista de deseos está vacía')).toBeVisible();
});

test('cromos: duplicado, edición, agrupación y borrado', async ({ page }) => {
  const collectionName = `Topps E2E ${uniqueId()}`;
  await registerNewUser(page);
  const card = {
    playerName: 'Lamine Yamal',
    team: 'Barcelona',
    season: '2024',
    collectionName,
    sequenceNumber: '1',
    totalCards: '9',
  };
  await addCard(page, card);

  // El mismo número en la misma colección se rechaza con un aviso claro.
  await page.goto('/cards?new=1');
  const form = page.getByRole('dialog');
  await page.fill('input[name="playerName"]', 'Otro jugador');
  await page.fill('input[name="team"]', 'Barcelona');
  await page.fill('input[name="season"]', '2024');
  await page.fill('input[name="collectionName"]', collectionName);
  await page.fill('input[name="sequenceNumber"]', '1');
  await form.getByRole('button', { name: 'Añadir cromo' }).click();
  await expect(form.getByText('Este cromo ya existe en tu colección')).toBeVisible();
  await form.getByRole('button', { name: 'Cancelar' }).click();

  // Edición.
  await page.getByText('Lamine Yamal').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Editar' }).click();
  await page.fill('input[name="team"]', 'España');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Cromo actualizado')).toBeVisible();
  await expect(page.locator('.card-item').getByText('España')).toBeVisible();

  // Agrupación por equipo con encabezado y conteo.
  await page.getByRole('combobox', { name: 'Agrupar por' }).click();
  await page.getByRole('option', { name: 'Equipo' }).click();
  await expect(page.getByRole('heading', { name: 'España' })).toBeVisible();
  await expect(page.getByText('1 cromo', { exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'Agrupar por' }).click();
  await page.getByRole('option', { name: 'Sin agrupar' }).click();

  // Borrado con confirmación.
  await page.getByText('Lamine Yamal').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar' }).click();
  await page
    .getByRole('dialog', { name: '¿Eliminar este cromo?' })
    .getByRole('button', { name: 'Eliminar' })
    .click();
  await expect(page.getByText('Aún no tienes cromos')).toBeVisible();
});

test('si la API se cae al guardar, el cromo queda pendiente y se envía después', async ({
  page,
}) => {
  const collectionName = `Panini Offline ${uniqueId()}`;
  await registerNewUser(page);
  await addCard(page, {
    playerName: 'Nico Williams',
    team: 'Athletic Club',
    season: '2024',
    collectionName,
    sequenceNumber: '1',
    totalCards: '9',
  });

  await page.route('**/api/cards', (route) =>
    route.request().method() === 'POST' ? route.abort() : route.continue(),
  );

  await page.goto('/cards?new=1');
  const dialog = page.getByRole('dialog');
  await page.fill('input[name="playerName"]', 'Oihan Sancet');
  await page.fill('input[name="team"]', 'Athletic Club');
  await page.fill('input[name="season"]', '2024');
  await page.fill('input[name="collectionName"]', collectionName);
  await page.fill('input[name="sequenceNumber"]', '2');
  await dialog.getByRole('button', { name: 'Añadir cromo' }).click();

  await expect(page.getByText(/Hay 1 cromo pendiente de guardar/)).toBeVisible();

  await page.unroute('**/api/cards');
  await page.reload();

  await expect(page.getByText(/pendiente de guardar/)).toBeHidden();
  await expect(page.locator('.player-name', { hasText: 'Oihan Sancet' })).toBeVisible();
});
