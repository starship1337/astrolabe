import { fixtureModels } from '../testing/models.js';
import { describeMatrix } from './testing/matrix.js';

describeMatrix({ width: 1280, models: await fixtureModels() });
