import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { apiError, makeCard, mockApi, renderApp } from '@/test/utils';
import type { CardPayload } from './cardFormSchema';
import { PendingCardsBanner } from './PendingCardsBanner';
import { addPendingCard, removePendingCard } from './pendingCards';

const USER = 'user-1';

const payload = (playerName: string): CardPayload => ({
  playerName,
  team: 'Barcelona',
  season: 2024,
  collectionName: 'Topps Chrome',
  acquisitionSource: 'pack_opening',
  currency: 'EUR',
  sequenceNumber: null,
});

function storedCards(userId = USER) {
  return JSON.parse(localStorage.getItem(`cromoteca.pendingCards.${userId}`) ?? '[]') as unknown[];
}

function clearPending() {
  for (const card of storedCards() as Array<{ id: string }>) {
    removePendingCard(USER, card.id);
  }
}

afterEach(clearPending);

describe('cromos pendientes', () => {
  it('se guardan por usuario', () => {
    addPendingCard(USER, payload('Pedri'), false);

    expect(storedCards()).toHaveLength(1);
    expect(storedCards('otro-usuario')).toHaveLength(0);
  });

  it('sobreviven a una recarga: la cola se lee de localStorage', () => {
    addPendingCard(USER, payload('Pedri'), false);
    mockApi({ 'POST /cards': { status: 500 } });

    renderApp(<PendingCardsBanner />);

    expect(screen.getByRole('alert')).toHaveTextContent('Hay 1 cromo pendiente');
  });
});

describe('PendingCardsBanner', () => {
  it('no muestra nada si no hay pendientes', () => {
    mockApi({});
    const { container } = renderApp(<PendingCardsBanner />);
    expect(container).toBeEmptyDOMElement();
  });

  it('envía los pendientes al abrir la aplicación y los elimina', async () => {
    addPendingCard(USER, payload('Pedri'), false);
    addPendingCard(USER, payload('Gavi'), false);
    const api = mockApi({ 'POST /cards': { status: 201, data: { card: makeCard() } } });

    renderApp(<PendingCardsBanner />);

    await waitFor(() => expect(storedCards()).toHaveLength(0));
    expect(api.callsTo('POST /cards')).toHaveLength(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('si el servidor sigue caído los conserva y deja de intentarlo', async () => {
    addPendingCard(USER, payload('Pedri'), false);
    addPendingCard(USER, payload('Gavi'), false);
    const api = mockApi({ 'POST /cards': { status: 503 } });

    renderApp(<PendingCardsBanner />);

    await waitFor(() => expect(api.callsTo('POST /cards')).toHaveLength(1));
    expect(storedCards()).toHaveLength(2);
    expect(screen.getByRole('alert')).toHaveTextContent('Hay 2 cromos pendientes');
  });

  it('permite reintentar manualmente', async () => {
    addPendingCard(USER, payload('Pedri'), false);
    let status = 503;
    mockApi({ 'POST /cards': () => ({ status, data: { card: makeCard() } }) });
    const user = userEvent.setup();

    renderApp(<PendingCardsBanner />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Reintentar' })).toBeEnabled());

    status = 201;
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => expect(storedCards()).toHaveLength(0));
  });

  it('reintenta al recuperar la conexión', async () => {
    addPendingCard(USER, payload('Pedri'), false);
    let status = 503;
    mockApi({ 'POST /cards': () => ({ status, data: { card: makeCard() } }) });

    renderApp(<PendingCardsBanner />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Reintentar' })).toBeEnabled());

    status = 201;
    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    await waitFor(() => expect(storedCards()).toHaveLength(0));
  });

  it('descarta un pendiente que el servidor rechaza por sus datos', async () => {
    addPendingCard(USER, payload('Pedri'), false);
    mockApi({ 'POST /cards': apiError(409, 'Este cromo ya existe en tu colección') });

    renderApp(<PendingCardsBanner />);

    await waitFor(() => expect(storedCards()).toHaveLength(0));
  });
});
