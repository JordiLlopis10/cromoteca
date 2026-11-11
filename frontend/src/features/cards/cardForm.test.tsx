import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'react-toastify';
import { apiError, makeCard, makeCollection, mockApi, renderApp } from '@/test/utils';
import { CardFormDialog } from './CardFormDialog';
import {
  buildCardSchema,
  emptyFormValues,
  imageProblem,
  toCardPayload,
  toFormValues,
  MAX_IMAGE_SIZE_BYTES,
  type CardFormValues,
} from './cardFormSchema';
import { ImageUpload } from './ImageUpload';
import { usePendingCards } from './pendingCards';

const collections = [makeCollection()];

const validValues: CardFormValues = {
  ...emptyFormValues(),
  playerName: 'Lionel Messi',
  team: 'Inter Miami',
  season: '2024',
  collectionName: 'Topps Chrome',
  acquisitionSource: 'purchased',
  purchasePrice: '25,50',
};

function errorsOf(values: CardFormValues) {
  const result = buildCardSchema(collections).safeParse(values);
  return result.success ? {} : result.error.flatten().fieldErrors;
}

describe('buildCardSchema', () => {
  it('acepta un cromo válido', () => {
    expect(errorsOf(validValues)).toEqual({});
  });

  it.each([
    ['playerName', '', 'obligatorio'],
    ['playerName', 'A'.repeat(101), '100'],
    ['team', 'A'.repeat(51), '50'],
    ['collectionName', '', 'obligatorio'],
    ['season', '24', '4 dígitos'],
    ['season', '1800', '4 dígitos'],
    ['sequenceNumber', '0', 'positivo'],
    ['sequenceNumber', '1.5', 'positivo'],
  ] as const)('rechaza %s = "%s"', (field, value, message) => {
    const errors = errorsOf({ ...validValues, [field]: value }) as Record<string, string[]>;
    expect(errors[field]?.[0]).toContain(message);
  });

  it('exige un precio válido si el cromo es comprado', () => {
    for (const purchasePrice of ['', '0', '1000000', 'abc']) {
      expect(errorsOf({ ...validValues, purchasePrice })).toHaveProperty('purchasePrice');
    }
  });

  it('el coste del sobre es opcional pero se valida si se indica', () => {
    const pack = { ...validValues, acquisitionSource: 'pack_opening' as const };

    expect(errorsOf({ ...pack, packCost: '' })).toEqual({});
    expect(errorsOf({ ...pack, packCost: '1,50' })).toEqual({});
    expect(errorsOf({ ...pack, packCost: '0' })).toHaveProperty('packCost');
  });

  it('pide editorial y total solo si la colección es nueva', () => {
    const errors = errorsOf({ ...validValues, collectionName: 'Colección nueva' });

    expect(errors).toHaveProperty('publisher');
    expect(errors).toHaveProperty('totalSequenceNumbers');
  });

  it('una colección conocida en otra temporada también es nueva', () => {
    expect(errorsOf({ ...validValues, season: '2020' })).toHaveProperty('publisher');
  });

  it('reconoce la colección sin distinguir mayúsculas', () => {
    expect(errorsOf({ ...validValues, collectionName: 'topps chrome' })).toEqual({});
  });
});

describe('toCardPayload', () => {
  it('convierte los valores y admite la coma decimal', () => {
    expect(toCardPayload({ ...validValues, sequenceNumber: '7' })).toEqual({
      playerName: 'Lionel Messi',
      team: 'Inter Miami',
      season: 2024,
      collectionName: 'Topps Chrome',
      acquisitionSource: 'purchased',
      currency: 'EUR',
      sequenceNumber: 7,
      purchasePrice: 25.5,
    });
  });

  it('en una apertura de sobre no envía precio de compra', () => {
    const payload = toCardPayload({
      ...validValues,
      acquisitionSource: 'pack_opening',
      packCost: '1,20',
    });

    expect(payload.packCost).toBe(1.2);
    expect(payload).not.toHaveProperty('purchasePrice');
  });

  it('envía null si no hay número de secuencia', () => {
    expect(toCardPayload(validValues).sequenceNumber).toBeNull();
  });
});

describe('toFormValues', () => {
  it('un coste de sobre 0 se muestra vacío', () => {
    const card = makeCard({ acquisitionSource: 'pack_opening', purchasePrice: null, packCost: 0 });
    expect(toFormValues(card).packCost).toBe('');
  });
});

describe('imageProblem', () => {
  const file = (type: string, size = 1) => {
    const image = new File(['x'], 'cromo', { type });
    Object.defineProperty(image, 'size', { value: size });
    return image;
  };

  it.each(['image/jpeg', 'image/png', 'image/webp'])('acepta %s', (type) => {
    expect(imageProblem(file(type))).toBeNull();
  });

  it('rechaza otros formatos', () => {
    expect(imageProblem(file('image/gif'))).toContain('JPEG, PNG y WEBP');
  });

  it('rechaza archivos de más de 10 MB', () => {
    expect(imageProblem(file('image/png', MAX_IMAGE_SIZE_BYTES + 1))).toContain('10 MB');
  });

  it('acepta exactamente 10 MB', () => {
    expect(imageProblem(file('image/png', MAX_IMAGE_SIZE_BYTES))).toBeNull();
  });
});

describe('ImageUpload', () => {
  const selectFile = (file: File) =>
    fireEvent.change(screen.getByLabelText('Imagen del cromo'), { target: { files: [file] } });

  it('informa del límite de tamaño y no acepta el archivo', () => {
    const onChange = vi.fn();
    renderApp(<ImageUpload value={null} onChange={onChange} />);

    const large = new File(['x'], 'enorme.png', { type: 'image/png' });
    Object.defineProperty(large, 'size', { value: MAX_IMAGE_SIZE_BYTES + 1 });
    selectFile(large);

    expect(screen.getByRole('alert')).toHaveTextContent('10 MB');
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('entrega un archivo válido', () => {
    const onChange = vi.fn();
    renderApp(<ImageUpload value={null} onChange={onChange} />);

    const file = new File(['x'], 'cromo.png', { type: 'image/png' });
    selectFile(file);

    expect(onChange).toHaveBeenCalledWith(file);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('muestra la barra de progreso durante la carga', () => {
    renderApp(<ImageUpload value={null} progress={40} onChange={() => undefined} />);

    expect(screen.getByRole('progressbar', { name: 'Progreso de la carga' })).toHaveAttribute(
      'aria-valuenow',
      '40',
    );
  });

  it('muestra la imagen actual del cromo al editar', () => {
    renderApp(
      <ImageUpload
        value={null}
        currentImageUrl="https://cdn.test/a.webp"
        onChange={() => undefined}
      />,
    );

    expect(screen.getByAltText('Vista previa del cromo')).toHaveAttribute(
      'src',
      'https://cdn.test/a.webp',
    );
  });
});

describe('CardFormDialog', () => {
  async function fillCard(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText('Jugador'), 'Pedri');
    await user.type(screen.getByLabelText('Equipo'), 'Barcelona');
    await user.clear(screen.getByLabelText('Temporada'));
    await user.type(screen.getByLabelText('Temporada'), '2024');
    await user.type(screen.getByRole('combobox', { name: 'Colección' }), 'Topps Chrome');
  }

  const collectionsRoute = { 'GET /collections': { data: { collections } } };
  const created = makeCard({ playerName: 'Pedri' });

  it('muestra todos los campos del cromo', async () => {
    mockApi(collectionsRoute);
    renderApp(<CardFormDialog open onClose={() => undefined} />);

    for (const label of ['Jugador', 'Equipo', 'Temporada', 'Número', 'Moneda']) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
    expect(screen.getByRole('combobox', { name: 'Colección' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Apertura de sobre' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Comprado' })).toBeInTheDocument();
  });

  it('cambia el campo de coste según la fuente de adquisición', async () => {
    mockApi(collectionsRoute);
    const user = userEvent.setup();
    renderApp(<CardFormDialog open onClose={() => undefined} />);

    expect(screen.getByLabelText('Coste del sobre (opcional)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Comprado' }));

    expect(screen.getByLabelText('Precio de compra')).toBeInTheDocument();
    expect(screen.queryByLabelText('Coste del sobre (opcional)')).not.toBeInTheDocument();
  });

  it('pide los datos de la colección cuando es nueva', async () => {
    mockApi(collectionsRoute);
    const user = userEvent.setup();
    renderApp(<CardFormDialog open onClose={() => undefined} />);

    await user.type(screen.getByRole('combobox', { name: 'Colección' }), 'Mi colección');

    expect(screen.getByLabelText('Total de cromos')).toBeInTheDocument();
  });

  it('guarda el cromo y cierra el diálogo', async () => {
    const api = mockApi({
      ...collectionsRoute,
      'POST /cards': { status: 201, data: { card: created } },
    });
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderApp(<CardFormDialog open onClose={onClose} />);
    await screen.findByRole('button', { name: 'Añadir cromo' });
    await waitFor(() => expect(api.callsTo('GET /collections')).toHaveLength(1));

    await fillCard(user);
    await user.click(screen.getByRole('button', { name: 'Añadir cromo' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.bodyOf('POST /cards')).toMatchObject({
      playerName: 'Pedri',
      season: 2024,
      acquisitionSource: 'pack_opening',
    });
  });

  it('muestra los errores del backend junto a cada campo', async () => {
    mockApi({
      ...collectionsRoute,
      'POST /cards': apiError(409, 'Este cromo ya existe en tu colección', {
        sequenceNumber: 'Ese número ya lo tienes',
      }),
    });
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderApp(<CardFormDialog open onClose={onClose} />);
    await screen.findByRole('combobox', { name: 'Colección' });
    await waitFor(() => expect(screen.queryByText(/Esta colección es nueva/)).toBeNull());

    await fillCard(user);
    await user.click(screen.getByRole('button', { name: 'Añadir cromo' }));

    expect(await screen.findByText('Este cromo ya existe en tu colección')).toBeInTheDocument();
    expect(screen.getByText('Ese número ya lo tienes')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('conserva los datos localmente si el servidor falla (Req 8.6)', async () => {
    const warning = vi.spyOn(toast, 'warning');
    mockApi({
      ...collectionsRoute,
      'POST /cards': {
        status: 500,
        data: { error: { category: 'DATABASE_ERROR', message: 'No se ha podido guardar' } },
      },
    });
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderApp(
      <>
        <CardFormDialog open onClose={onClose} />
        <PendingProbe />
      </>,
    );
    await screen.findByRole('combobox', { name: 'Colección' });

    await fillCard(user);
    await user.type(screen.getByLabelText('Número'), '5');
    await waitFor(() => expect(screen.queryByText(/Esta colección es nueva/)).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Añadir cromo' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(warning).toHaveBeenCalled();
    expect(within(screen.getByTestId('pending')).getByText('Pedri')).toBeInTheDocument();
  });

  it('con imagen y fallo de red mantiene el formulario para reintentar (Req 10.7)', async () => {
    const api = mockApi(collectionsRoute);
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderApp(<CardFormDialog open onClose={onClose} />);
    await screen.findByRole('combobox', { name: 'Colección' });
    await waitFor(() => expect(api.callsTo('GET /collections')).toHaveLength(1));

    await fillCard(user);
    fireEvent.change(screen.getByLabelText('Imagen del cromo'), {
      target: { files: [new File(['x'], 'cromo.png', { type: 'image/png' })] },
    });
    await user.click(screen.getByRole('button', { name: 'Añadir cromo' }));

    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('No se ha podido conectar');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('en modo edición carga los datos y envía PUT', async () => {
    const card = makeCard();
    const api = mockApi({
      ...collectionsRoute,
      'PUT /cards/card-1': { data: { card } },
    });
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderApp(<CardFormDialog open card={card} onClose={onClose} />);

    expect(screen.getByLabelText('Jugador')).toHaveValue('Lionel Messi');
    await waitFor(() => expect(api.callsTo('GET /collections')).toHaveLength(1));

    await user.clear(screen.getByLabelText('Equipo'));
    await user.type(screen.getByLabelText('Equipo'), 'Argentina');
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.bodyOf('PUT /cards/card-1')).toMatchObject({ team: 'Argentina' });
  });
});

function PendingProbe() {
  const pending = usePendingCards('user-1');
  return (
    <ul data-testid="pending">
      {pending.map((card) => (
        <li key={card.id}>{card.payload.playerName}</li>
      ))}
    </ul>
  );
}
