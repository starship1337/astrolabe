/**
 * Where fixtures name their pictures and media: `${FIXTURE_ASSETS}<type>/fixtures/<case>/<file>`. The address never
 * resolves (`.test` is a reserved name) and the default URL policy accepts it; the e2e pages, the gallery's
 * screenshots and the docs site serve the files of the fixture folders in its place. Its own module, so plain Node
 * scripts and the docs read it without the fixtures' Vite-only helpers.
 */
export const FIXTURE_ASSETS = 'https://assets.astrolabe.test/';
