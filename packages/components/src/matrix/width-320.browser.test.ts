import { fixtureModels } from '../testing/models.js';
import { describeMatrix } from './testing/matrix.js';

describeMatrix({ width: 320, models: await fixtureModels() });
