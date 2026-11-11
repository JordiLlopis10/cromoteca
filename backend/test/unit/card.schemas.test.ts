import { ValidationError } from '../../src/lib/errors';
import { parseInput } from '../../src/lib/validation';
import { cardInputSchema } from '../../src/schemas/card.schemas';

const validCard = {
  playerName: 'Lionel Messi',
  team: 'Inter Miami',
  season: 2024,
  collectionName: 'Topps Chrome',
  acquisitionSource: 'purchased',
  purchasePrice: 25.5,
  currency: 'EUR',
};

function validationError(input: unknown): ValidationError {
  try {
    parseInput(cardInputSchema, input);
  } catch (error) {
    return error as ValidationError;
  }
  throw new Error('Se esperaba un error de validación');
}

describe('cardInputSchema', () => {
  it('acepta un cromo válido', () => {
    expect(parseInput(cardInputSchema, validCard)).toMatchObject({
      playerName: 'Lionel Messi',
      season: 2024,
      purchasePrice: 25.5,
    });
  });

  it('convierte los campos numéricos de un formulario multipart', () => {
    const parsed = parseInput(cardInputSchema, {
      ...validCard,
      season: '2024',
      purchasePrice: '25.50',
      sequenceNumber: '7',
    });

    expect(parsed).toMatchObject({ season: 2024, purchasePrice: 25.5, sequenceNumber: 7 });
  });

  it('usa EUR como moneda por defecto', () => {
    const { currency: _currency, ...withoutCurrency } = validCard;
    expect(parseInput(cardInputSchema, withoutCurrency).currency).toBe('EUR');
  });

  it('indica qué atributos faltan (Req 2.6)', () => {
    const error = validationError({ team: 'Inter Miami', acquisitionSource: 'purchased' });

    expect(error.message).toContain('playerName');
    expect(error.message).toContain('season');
    expect(error.message).toContain('collectionName');
    expect(error.message).toContain('purchasePrice');
    expect(error.details?.playerName).toBe('El nombre del jugador es obligatorio');
  });

  it('trata como ausentes los campos vacíos de un formulario', () => {
    const error = validationError({ ...validCard, playerName: '   ' });
    expect(error.message).toBe('Faltan atributos obligatorios: playerName');
  });

  it.each([
    ['playerName', 'A'.repeat(101), 'playerName'],
    ['team', 'A'.repeat(51), 'team'],
    ['collectionName', 'A'.repeat(101), 'collectionName'],
    ['season', 999, 'season'],
    ['season', 2101, 'season'],
    ['season', 20.5, 'season'],
    ['purchasePrice', 0.001, 'purchasePrice'],
    ['purchasePrice', 1_000_000, 'purchasePrice'],
    ['currency', 'euro', 'currency'],
    ['acquisitionSource', 'regalo', 'acquisitionSource'],
    ['sequenceNumber', 0, 'sequenceNumber'],
    ['sequenceNumber', -3, 'sequenceNumber'],
  ])('rechaza %s = %s', (field, value, expectedField) => {
    const error = validationError({ ...validCard, [field]: value });
    expect(error.details?.[expectedField]).toBeDefined();
  });

  it.each([
    ['playerName', 'A'.repeat(100)],
    ['team', 'A'.repeat(50)],
    ['purchasePrice', 0.01],
    ['purchasePrice', 999_999.99],
    ['season', 1900],
    ['season', 2100],
  ])('acepta el valor límite %s = %s', (field, value) => {
    expect(() => parseInput(cardInputSchema, { ...validCard, [field]: value })).not.toThrow();
  });

  it('exige precio de compra en un cromo comprado', () => {
    const { purchasePrice: _purchasePrice, ...card } = validCard;
    const error = validationError(card);
    expect(error.details?.purchasePrice).toContain('obligatorio');
  });

  it('el coste del sobre es opcional en una apertura de sobre', () => {
    const { purchasePrice: _purchasePrice, ...card } = validCard;
    const parsed = parseInput(cardInputSchema, { ...card, acquisitionSource: 'pack_opening' });
    expect(parsed.packCost).toBeUndefined();
  });

  it('valida el rango del coste del sobre si se indica', () => {
    const error = validationError({
      ...validCard,
      acquisitionSource: 'pack_opening',
      packCost: 0.001,
    });
    expect(error.details?.packCost).toBeDefined();
  });

  it('rechaza HTML en los textos', () => {
    const error = validationError({ ...validCard, playerName: '<script>alert("XSS")</script>' });
    expect(error.details?.playerName).toContain('no permitidos');
  });

  it('admite nombres con acentos, apóstrofos y guiones', () => {
    expect(
      parseInput(cardInputSchema, { ...validCard, playerName: "N'Golo Kanté-Ibáñez" }).playerName,
    ).toBe("N'Golo Kanté-Ibáñez");
  });
});
