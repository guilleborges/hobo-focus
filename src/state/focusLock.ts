// While focusing, the tab bar is locked so you can't wander off.
// The Bench ("index") tab is ALWAYS allowed: it's where the timer, Give up and Collect live.
export const BENCH_TAB = 'index';

export function blocksTab(routeName: string, focusing: boolean): boolean {
  return focusing && routeName !== BENCH_TAB;
}
