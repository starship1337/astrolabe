import type { MessageCatalog } from '@astl/core';
import fileEn from '../file-messages/en.json' with { type: 'json' };
import filePl from '../file-messages/pl.json' with { type: 'json' };
import en from './messages/ui/en.json' with { type: 'json' };
import pl from './messages/ui/pl.json' with { type: 'json' };

const namespace = 'astl.recording';

/**
 * The student strings (`ui.*`): those every question answered with a file has, and the element's own, which say
 * "recording" where the others say the name of a file.
 */
export const recordingUiMessages: readonly MessageCatalog[] = [
  { namespace, locale: 'en', messages: { ...fileEn, ...en } },
  { namespace, locale: 'pl', messages: { ...filePl, ...pl } },
];
