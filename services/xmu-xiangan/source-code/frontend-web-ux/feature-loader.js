// Included at the start of the generated entry. A blob module has no relative
// base URL, so point Bun's shared imports at the already evaluated campus entry.
const campusFeatures = new Map();
function loadCampusFeature(parts) {
  const key = parts.join(",");
  if (!campusFeatures.has(key)) {
    const loading = Promise.all(
      parts.map(async (path) => {
        const response = await fetch(path);
        if (!response.ok) throw new Error(path);
        return response.arrayBuffer();
      }),
    ).then(async (pieces) => {
      const stream = new Blob(pieces).stream().pipeThrough(new DecompressionStream("gzip"));
      const code = (await new Response(stream).text()).replaceAll(
        '"./campus.js"',
        JSON.stringify(import.meta.url),
      );
      const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
      try {
        return await import(url);
      } finally {
        URL.revokeObjectURL(url);
      }
    });
    campusFeatures.set(key, loading);
    loading.catch(() => campusFeatures.delete(key));
  }
  return campusFeatures.get(key);
}
