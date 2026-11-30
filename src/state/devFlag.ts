// Is this a development build (Expo Go / dev server)? Wrapped in a function so tests can pretend otherwise.
export function isDevBuild(): boolean {
  return typeof __DEV__ !== 'undefined' && __DEV__;
}
