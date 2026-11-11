import { CARDS_PER_PAGE, pageRange } from '../../src/services/album.service';
import { calculateCompletion } from '../../src/services/collection.service';

describe('calculateCompletion', () => {
  it('calcula el porcentaje con 1 decimal', () => {
    expect(calculateCompletion(1, 3)).toBe(33.3);
    expect(calculateCompletion(2, 3)).toBe(66.7);
    expect(calculateCompletion(50, 100)).toBe(50);
  });

  it('devuelve 0 para una colección sin cromos', () => {
    expect(calculateCompletion(0, 100)).toBe(0);
    expect(calculateCompletion(5, 0)).toBe(0);
  });

  it('no supera el 100 %', () => {
    expect(calculateCompletion(12, 10)).toBe(100);
  });
});

describe('pageRange', () => {
  it('pagina de 9 en 9 con números correlativos', () => {
    expect(CARDS_PER_PAGE).toBe(9);
    expect(pageRange(1, 30)).toEqual({ startSequence: 1, endSequence: 9 });
    expect(pageRange(2, 30)).toEqual({ startSequence: 10, endSequence: 18 });
  });

  it('la última página acaba en el total de la colección', () => {
    expect(pageRange(4, 30)).toEqual({ startSequence: 28, endSequence: 30 });
  });
});
