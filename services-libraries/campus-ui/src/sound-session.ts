type SoundModule = typeof import("./sound");

export function soundSession(options: {
  load(context: AudioContext): Promise<SoundModule>;
  audible(): boolean;
  changed(state: "on" | "off" | "failed"): void;
}) {
  let context: AudioContext | undefined;
  let sound: ReturnType<SoundModule["createSound"]> | undefined;

  function pause() {
    if (sound) sound.pause();
    // The user gesture may have started the context before the module arrived.
    else if (context) void context.suspend().catch(() => {});
  }

  function close() {
    // Detach before closing. A second tap can create a new context immediately.
    const old = context;
    context = undefined;
    sound?.pause();
    sound = undefined;
    if (old && old.state !== "closed") void old.close().catch(() => {});
  }

  async function toggle() {
    if (context) {
      close();
      options.changed("off");
      return;
    }
    let current: AudioContext | undefined;
    try {
      current = context = new AudioContext();
      const { createSound } = await options.load(current);
      if (context !== current) return;
      sound = createSound(current);
      if (options.audible()) sound.bell();
      else sound.pause();
      options.changed("on");
    } catch {
      if (context !== current) return;
      close();
      options.changed("failed");
    }
  }

  return {
    toggle,
    pause,
    get sound() {
      return sound;
    },
  };
}
