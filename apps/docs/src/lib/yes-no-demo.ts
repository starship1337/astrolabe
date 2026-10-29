/** The "Write your own interaction" guide: its `<acme-yes-no>` next to the built-ins. */
import { yesNoDefinition } from '../examples/yes-no/definition.js';
import { yesNoElement } from '../examples/yes-no/element.js';
import { interactionDefinitions, interactionElements } from './interactions.js';
import { startLivePlayers } from './live.js';

startLivePlayers([...interactionDefinitions, yesNoDefinition], [...interactionElements, yesNoElement]);
