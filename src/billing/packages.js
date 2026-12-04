// THE one place for each store build's Android package name and deep-link scheme.
// Plain CommonJS so app.config.ts (build time) and the app (src/billing/store.ts, src/blocker/rules.ts,
// widget links) all read the same values. Types: packages.d.ts next to this file.
// Galaxy builds get their own package AND scheme, so both versions can sit on one phone without clashing.

const PLAY_PACKAGE = 'com.guilleborges.hobodoro';
const GALAXY_PACKAGE = 'com.guilleborges.hobodoro.galaxy';
const PLAY_SCHEME = 'hobodoro';
const GALAXY_SCHEME = 'hobodoro-galaxy';

const packageFor = (store) => (store === 'galaxy' ? GALAXY_PACKAGE : PLAY_PACKAGE);
const schemeFor = (store) => (store === 'galaxy' ? GALAXY_SCHEME : PLAY_SCHEME);

module.exports = { PLAY_PACKAGE, GALAXY_PACKAGE, PLAY_SCHEME, GALAXY_SCHEME, packageFor, schemeFor };
