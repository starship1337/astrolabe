import type { MessageCatalog } from '@astl/core';
import fileEn from '../file-messages/en.json' with { type: 'json' };
import filePl from '../file-messages/pl.json' with { type: 'json' };
import en from './messages/ui/en.json' with { type: 'json' };
import pl from './messages/ui/pl.json' with { type: 'json' };

const namespace = 'astl.upload';

/** The student strings (`ui.*`): the element's catalogs, with those every question answered with a file has. */
export const uploadUiMessages: readonly MessageCatalog[] = [
  { namespace, locale: 'en', messages: { ...fileEn, ...en } },
  { namespace, locale: 'pl', messages: { ...filePl, ...pl } },
];
