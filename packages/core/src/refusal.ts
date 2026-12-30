/**
 * What a host rejects with when it takes no file and says why, from an author (`uploadAsset`, `pickPicture`) or from a
 * student (`FileStore.upload`): its message, already in the language of the interface, is shown as it is, instead of
 * the generic failure text.
 */
export class UploadRefused extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'UploadRefused';
  }
}

/**
 * The words of a host's refusal: the message of an `UploadRefused`, known by its name so that another copy of this
 * package counts too; undefined for any other error and for a refusal without words.
 */
export function refusalOf(error: unknown): string | undefined {
  return error instanceof Error && error.name === 'UploadRefused' && error.message.trim() !== ''
    ? error.message
    : undefined;
}
