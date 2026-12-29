/** Coordinate the lazy photo module for one game. */
export function postcardActions<Photos extends { gallery(): void }>(options: {
  load(): Promise<Photos>;
  available(): boolean;
  capture(photos: Photos): void;
  failed(): void;
}) {
  let intent = 0;

  async function open(gallery: boolean) {
    const ticket = ++intent;
    const current = () => ticket === intent && options.available();
    let photos: Photos;
    try {
      photos = await options.load();
    } catch {
      if (current()) options.failed();
      return;
    }
    if (!current()) return;
    try {
      if (gallery) photos.gallery();
      else options.capture(photos);
    } catch {
      // The action may have opened its own sheet before failing.
      options.failed();
    }
  }

  return {
    capture: () => open(false),
    gallery: () => open(true),
    cancel() {
      intent++;
    },
  };
}
