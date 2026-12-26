// Also embedded in the opening HTML by sky-preload.ts. Keep this function
// self-contained so the first requests can start before any module is ready.
export async function fetchPart(
  url: string,
  ctrl: AbortController,
  urgent: boolean,
  idleMs = 18_000,
): Promise<ArrayBuffer> {
  const cancel = () => ctrl.abort();
  let timer = setTimeout(cancel, idleMs);
  const progress = () => {
    clearTimeout(timer);
    timer = setTimeout(cancel, idleMs);
  };
  try {
    const response = await fetch(url, {
      signal: ctrl.signal,
      priority: urgent ? "high" : "low",
    } as RequestInit);
    if (!response.ok) throw Error("资源读取失败 " + response.status);
    if (!response.body) throw Error("模型分片为空");
    progress();
    // A full transfer can exceed the idle limit on a slow connection.
    // Keep cancellation tied to the original fetch, including its body.
    const stream = response.body.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, output) {
          if (chunk.byteLength) progress();
          output.enqueue(chunk);
        },
      }),
    );
    return await new Response(stream).arrayBuffer();
  } finally {
    clearTimeout(timer);
  }
}
