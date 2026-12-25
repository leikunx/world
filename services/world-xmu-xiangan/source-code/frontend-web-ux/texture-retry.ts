// Retry only the failed image. Keep the preview visible and never exceed
// the existing worker count, even when every request fails together.
export async function decodeDetail<T>(
  request: () => Promise<T>,
  available: () => boolean,
  wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await request();
    } catch (error) {
      if (attempt >= 2 || !available()) throw error;
      await wait(350 * 4 ** attempt);
      if (!available()) throw error;
    }
  }
}
