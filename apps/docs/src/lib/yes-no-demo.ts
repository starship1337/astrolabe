/** The "Write your own component" guide: its `<acme-yes-no>` next to the built-ins. */
import { yesNoDefinition } from '../examples/yes-no/definition.js';
import { yesNoElement } from '../examples/yes-no/element.js';
import { componentDefinitions, componentElements } from './components.js';
import { startLivePlayers } from './live.js';

startLivePlayers([...componentDefinitions, yesNoDefinition], [...componentElements, yesNoElement]);
