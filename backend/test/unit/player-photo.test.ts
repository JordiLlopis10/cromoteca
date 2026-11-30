import {
  namesMatch,
  normalizePlayerName,
  pickFootballerPage,
  plainText,
  WikipediaPhotoProvider,
} from '../../src/services/player-photo.service';

describe('normalizePlayerName', () => {
  it('ignora tildes, mayúsculas y signos', () => {
    expect(normalizePlayerName('  Vinícius  Júnior ')).toBe('vinicius junior');
    expect(normalizePlayerName('Marc-André ter Stegen')).toBe('marc andre ter stegen');
    expect(normalizePlayerName('Martin Ødegaard')).toBe('martin ødegaard');
  });
});

describe('namesMatch', () => {
  it.each([
    ['Pedri', 'Pedri'],
    ['Julián Álvarez', 'Julián Alvarez'],
    ['Alisson', 'Alisson Becker'],
    ['Rodri', 'Rodri (footballer, born 1996)'],
  ])('%s encaja con el artículo «%s»', (player, title) => {
    expect(namesMatch(player, title)).toBe(true);
  });

  it.each([
    ['Vinícius Júnior', 'Igor Vinícius'],
    ['Pedri', 'Premio Golden Boy'],
    ['Lionel Messi', 'Lionel Scaloni'],
  ])('%s no encaja con «%s»', (player, title) => {
    expect(namesMatch(player, title)).toBe(false);
  });
});

describe('pickFootballerPage', () => {
  it('elige el futbolista con foto aunque no sea el primer resultado', () => {
    const page = pickFootballerPage('Lamine Yamal', [
      { title: 'Yamal', index: 1, description: 'página de desambiguación de Wikimedia' },
      {
        title: 'Lamine Yamal',
        index: 2,
        description: 'futbolista español',
        pageimage: 'Lamine.jpg',
      },
    ]);
    expect(page?.pageimage).toBe('Lamine.jpg');
  });

  it('respeta el orden de relevancia, no el de la respuesta', () => {
    const page = pickFootballerPage('Pedri', [
      { title: 'Pedri', index: 2, description: 'futbolista español', pageimage: 'b.jpg' },
      { title: 'Pedri', index: 1, description: 'futbolista español', pageimage: 'a.jpg' },
    ]);
    expect(page?.pageimage).toBe('a.jpg');
  });

  it('descarta artículos que no son de futbolistas o no tienen foto', () => {
    expect(
      pickFootballerPage('Isco', [
        { title: 'Isco', index: 1, description: 'futbolista español' },
        { title: 'Isco', index: 2, description: 'río de Europa', pageimage: 'rio.jpg' },
      ]),
    ).toBeNull();
  });
});

describe('plainText', () => {
  it('quita el HTML del autor', () => {
    expect(plainText('<a href="//commons.wikimedia.org/wiki/User:X">Bryan &amp; Co</a>')).toBe(
      'Bryan & Co',
    );
    expect(plainText(undefined)).toBeNull();
    expect(plainText('<span></span>')).toBeNull();
  });
});

describe('WikipediaPhotoProvider', () => {
  const json = (body: unknown) =>
    new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

  function fakeFetch(responses: Record<string, unknown>) {
    const urls: URL[] = [];
    const fetchFn = jest.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      urls.push(url);
      const key = `${url.hostname} ${url.searchParams.get('generator') ?? url.searchParams.get('prop')}`;
      return json(responses[key] ?? {});
    });
    return { fetchFn: fetchFn as unknown as typeof fetch, urls };
  }

  it('busca en español y devuelve la foto con su autor y licencia', async () => {
    const { fetchFn, urls } = fakeFetch({
      'es.wikipedia.org search': {
        query: {
          pages: [
            { title: 'Pedri', index: 1, description: 'futbolista español', pageimage: 'P.jpg' },
          ],
        },
      },
      'es.wikipedia.org imageinfo': {
        query: {
          pages: [
            {
              imageinfo: [
                {
                  thumburl: 'https://upload.wikimedia.org/thumb/P.jpg',
                  descriptionurl: 'https://commons.wikimedia.org/wiki/File:P.jpg',
                  extmetadata: {
                    Artist: { value: '<a href="#">Bryan Berlin</a>' },
                    LicenseShortName: { value: 'CC BY-SA 4.0' },
                    LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0' },
                  },
                },
              ],
            },
          ],
        },
      },
    });

    const found = await new WikipediaPhotoProvider(fetchFn).find('Pedri');

    expect(found).toEqual({
      downloadUrl: 'https://upload.wikimedia.org/thumb/P.jpg',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:P.jpg',
      author: 'Bryan Berlin',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    });
    expect(urls[0]?.searchParams.get('gsrsearch')).toBe('Pedri futbolista');
    expect(urls[1]?.searchParams.get('titles')).toBe('File:P.jpg');
  });

  it('prueba en inglés si en español no hay resultado', async () => {
    const { fetchFn, urls } = fakeFetch({
      'es.wikipedia.org search': { query: { pages: [] } },
      'en.wikipedia.org search': { query: { pages: [] } },
    });

    await expect(new WikipediaPhotoProvider(fetchFn).find('Nadie')).resolves.toBeNull();
    expect(urls.map((url) => url.searchParams.get('gsrsearch'))).toEqual([
      'Nadie futbolista',
      'Nadie footballer',
    ]);
  });

  it('usa el equipo como pista y, si no basta, busca solo por el nombre', async () => {
    const { fetchFn, urls } = fakeFetch({});

    await new WikipediaPhotoProvider(fetchFn).find('Ederson', 'Manchester City');

    expect(urls.map((url) => url.searchParams.get('gsrsearch'))).toEqual([
      'Ederson Manchester City futbolista',
      'Ederson futbolista',
      'Ederson footballer',
    ]);
  });

  it('ignora imágenes alojadas fuera de Wikimedia', async () => {
    const { fetchFn } = fakeFetch({
      'es.wikipedia.org search': {
        query: {
          pages: [{ title: 'Isco', index: 1, description: 'futbolista', pageimage: 'I.jpg' }],
        },
      },
      'es.wikipedia.org imageinfo': {
        query: { pages: [{ imageinfo: [{ thumburl: 'https://evil.example/I.jpg' }] }] },
      },
      'en.wikipedia.org search': { query: { pages: [] } },
    });

    await expect(new WikipediaPhotoProvider(fetchFn).find('Isco')).resolves.toBeNull();
  });

  it('solo descarga desde Wikimedia', async () => {
    const { fetchFn } = fakeFetch({});
    await expect(
      new WikipediaPhotoProvider(fetchFn).download('http://localhost/admin'),
    ).rejects.toThrow('Wikimedia');
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
