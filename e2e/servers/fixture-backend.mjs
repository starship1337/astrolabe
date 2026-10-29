// The node-server example's app with every valid fixture as an exercise (salt = fixture id), at
// /?exercise=<type>/<name>&mode=practice|test: the HTML + backend flows then run over all datasets, not one exercise.
import { createServer } from 'node:http';
import { createApp } from '../../examples/node-server/server.mjs';
import { allFixtures } from '../support/fixtures.mjs';

const exercises = Object.fromEntries(
  allFixtures()
    .filter((fixture) => fixture.valid)
    .map((fixture) => [fixture.id, fixture.source]),
);
const app = await createApp({ exercises, secret: process.env.ASTL_SECRET, title: 'Zestawy danych' });
const port = Number(process.env.PORT ?? 8791);
createServer(app).listen(port, () => console.log(`fixture backend: http://localhost:${port}/`));
