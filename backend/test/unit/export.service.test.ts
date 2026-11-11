import {
  buildCSVContent,
  buildExportFilename,
  CSV_HEADER,
  escapeCSV,
  toCSVRow,
} from '../../src/services/export.service';

const card = {
  playerName: 'Lionel Messi',
  team: 'Inter Miami',
  season: 2024,
  collectionName: 'Topps Chrome',
  acquisitionSource: 'purchased',
  purchasePrice: 25.5,
  packCost: null,
  currency: 'EUR',
} as unknown as Parameters<typeof toCSVRow>[0];

describe('escapeCSV', () => {
  it('no toca los valores simples', () => {
    expect(escapeCSV('Lionel Messi')).toBe('Lionel Messi');
  });

  it('entrecomilla valores con comas', () => {
    expect(escapeCSV('Messi, Lionel')).toBe('"Messi, Lionel"');
  });

  it('duplica las comillas', () => {
    expect(escapeCSV('The "King" Card')).toBe('"The ""King"" Card"');
  });

  it.each(['a\nb', 'a\rb'])('entrecomilla saltos de línea: %j', (value) => {
    expect(escapeCSV(value)).toBe(`"${value}"`);
  });
});

describe('toCSVRow', () => {
  it('usa el precio de compra en un cromo comprado', () => {
    expect(toCSVRow(card)).toBe('Lionel Messi,Inter Miami,2024,Topps Chrome,purchased,25.50,EUR');
  });

  it('usa el coste del sobre en una apertura de sobre', () => {
    const row = toCSVRow({
      ...card,
      acquisitionSource: 'pack_opening',
      purchasePrice: null,
      packCost: 1.2,
    } as unknown as typeof card);

    expect(row).toContain('pack_opening,1.20,EUR');
  });

  it('muestra 0.00 si no hay coste', () => {
    const row = toCSVRow({
      ...card,
      acquisitionSource: 'pack_opening',
      purchasePrice: null,
    } as unknown as typeof card);

    expect(row).toContain('pack_opening,0.00,EUR');
  });

  it('escapa los textos', () => {
    expect(toCSVRow({ ...card, playerName: 'Messi, Lionel' })).toMatch(/^"Messi, Lionel",/);
  });
});

describe('buildCSVContent', () => {
  it('incluye la cabecera y una fila por cromo', () => {
    const lines = buildCSVContent([card, card]).trimEnd().split('\n');

    expect(lines[0]).toBe('player,team,season,collection,acquisition_source,price,currency');
    expect(lines).toHaveLength(3);
  });

  it('una colección vacía genera solo la cabecera (Req 14.8)', () => {
    expect(buildCSVContent([])).toBe(`${CSV_HEADER}\n`);
  });
});

describe('buildExportFilename', () => {
  it('sigue el formato collection_export_YYYYMMDD_HHMMSS.csv', () => {
    const filename = buildExportFilename(new Date('2026-03-05T09:07:02.123Z'));
    expect(filename).toBe('collection_export_20260305_090702.csv');
  });
});
