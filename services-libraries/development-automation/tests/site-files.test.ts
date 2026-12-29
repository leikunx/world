import { expect, test } from "bun:test";
import { robotsText, sitemapXml } from "../src/site-files";

const origin = "https://campus.example:8443";
const opening = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';

test("robots points at this build's sitemap and ends in a newline", () => {
  expect(robotsText(origin)).toBe(
    "User-agent: *\nAllow: /\nSitemap: https://campus.example:8443/sitemap.xml\n",
  );
  expect(robotsText("http://localhost:3000")).toEndWith("http://localhost:3000/sitemap.xml\n");
});

test("the sitemap keeps route spelling, order and duplicates without an implicit newline", () => {
  const root = "<url><loc>" + origin + "/</loc></url>";
  const alternate = "<url><loc>" + origin + "/tour_view?mode=second</loc></url>";
  const paths = Object.freeze(["/tour_view?mode=second", "/tour_view?mode=second", "/"]);
  expect(sitemapXml(origin, paths)).toBe(opening + alternate + alternate + root + "</urlset>");
  expect(sitemapXml(origin, ["/"])).toBe(opening + root + "</urlset>");
});

test("XML escapes query separators and keeps existing percent-encoded bytes", () => {
  const page = "/map?view=a%26b&level=<2>";
  expect(sitemapXml(origin, [page])).toBe(
    opening + "<url><loc>" + origin + "/map?view=a%26b&amp;level=&lt;2&gt;</loc></url></urlset>",
  );
});
