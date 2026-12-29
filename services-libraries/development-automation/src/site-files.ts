export function robotsText(origin: string) {
  return "User-agent: *\nAllow: /\nSitemap: " + origin + "/sitemap.xml\n";
}

export function sitemapXml(origin: string, paths: readonly string[]) {
  const entries = paths.map((path) => {
    const url = (origin + path)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
    return "<url><loc>" + url + "</loc></url>";
  });
  return (
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + entries.join("") + "</urlset>"
  );
}
