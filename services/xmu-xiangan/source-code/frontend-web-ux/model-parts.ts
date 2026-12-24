export async function download(urls: string[]) {
  const parts = await Promise.all(
    urls.map(async (url) => {
      const response = await fetch(url, { cache: "force-cache" });
      if (!response.ok) throw Error(url);
      return response.arrayBuffer();
    }),
  );
  const stream = new Blob(parts).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}
