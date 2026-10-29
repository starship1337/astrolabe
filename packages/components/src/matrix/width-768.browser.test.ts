import { fixtureModels } from '../testing/models.js';
import { describeMatrix } from './testing/matrix.js';

describeMatrix({ width: 768, models: await fixtureModels() });
