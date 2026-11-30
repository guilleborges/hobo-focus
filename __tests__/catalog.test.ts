import { DECOR, GIFTS, TRASH, rollGift, rollTrash } from '../src/data/catalog';

describe('catalog', () => {
  it('has unique ids', () => {
    const ids = [...DECOR, ...GIFTS, ...TRASH].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('rollGift always returns a real (non-trash) gift', () => {
    for (let i = 0; i < 200; i++) {
      expect(GIFTS).toContain(rollGift(25));
    }
  });

  it('rollTrash returns trash', () => {
    expect(TRASH).toContain(rollTrash());
  });
});
