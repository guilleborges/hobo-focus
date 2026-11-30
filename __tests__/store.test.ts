import { initialState, reducer, State } from '../src/state/store';

const loaded: State = { ...initialState, loaded: true };

describe('store reducer', () => {
  it('rewards a finished focus session with the item and caps', () => {
    const t = Date.now();
    let s = reducer(loaded, { type: 'START', timer: { kind: 'focus', startedAt: t, endsAt: t + 25 * 60000, minutes: 25 } });
    s = reducer(s, { type: 'FINISH_FOCUS', success: true, itemId: 'sock', caps: 5 });
    expect(s.active).toBeNull();
    expect(s.caps).toBe(initialState.caps + 5);
    expect(s.stash.sock).toBe(1);
    expect(s.sessions[0]).toMatchObject({ success: true, minutes: 25, itemId: 'sock' });
  });

  it('ignores FINISH_FOCUS when nothing is running', () => {
    expect(reducer(loaded, { type: 'FINISH_FOCUS', success: true, itemId: 'sock', caps: 5 })).toBe(loaded);
  });

  it('sells items for their value and removes empty entries', () => {
    const s = reducer({ ...loaded, stash: { rolex: 1 } }, { type: 'SELL', itemId: 'rolex', count: 1 });
    expect(s.caps).toBe(initialState.caps + 120);
    expect(s.stash.rolex).toBeUndefined();
  });

  it('buys and equips decor only when affordable', () => {
    const poor = reducer({ ...loaded, caps: 10 }, { type: 'BUY', decorId: 'box' });
    expect(poor.owned).not.toContain('box');
    const rich = reducer({ ...loaded, caps: 100 }, { type: 'BUY', decorId: 'box' });
    expect(rich.owned).toContain('box');
    expect(rich.equipped.shelter).toBe('box');
    expect(rich.caps).toBe(70);
  });

  it('cannot buy the same decor twice', () => {
    const once = reducer({ ...loaded, caps: 100 }, { type: 'BUY', decorId: 'box' });
    expect(reducer(once, { type: 'BUY', decorId: 'box' }).caps).toBe(70);
  });
});
