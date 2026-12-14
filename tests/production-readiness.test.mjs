import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const vercel = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));

test("deduplication removed the reported triple-overrides", () => {
  for (const name of ["libReturn", "libIssuedLoad", "libIssuedHtml", "adminAu"]) {
    const declaration = new RegExp("\\bfunction\\s+" + name + "\\s*\\(", "g");
    assert.ok([...html.matchAll(declaration)].length <= 1, name + " still has duplicate declarations");
  }
});

test("empty catch blocks are not silently swallowed", () => {
  assert.equal((html.match(/catch\\s*\\([^)]*\\)\\s*\\{\\s*\\}/g) || []).length, 0);
});

test("network requests use an abortable timeout wrapper", () => {
  assert.match(html, /new AbortController\\(\\)/);
  assert.match(html, /fetchWithTimeout/);
});

test("browser error reporting is exposed for catch handlers", () => {
  assert.match(html, /window\\.portalReport=report/);
  assert.match(html, /suppressed-catch/);
});

test("security headers include clickjacking and MIME protections", () => {
  const headers = vercel.headers[0].headers;
  const values = Object.fromEntries(headers.map(h => [h.key, h.value]));
  assert.equal(values["X-Frame-Options"], "DENY");
  assert.equal(values["X-Content-Type-Options"], "nosniff");
  assert.ok(values["Content-Security-Policy-Report-Only"]);
});

test("all image elements have alt text", () => {
  const images = [...html.matchAll(/<img\\b[^>]*>/gi)].map(m => m[0]);
  assert.ok(images.length > 0);
  for (const img of images) assert.match(img, /\\balt\\s*=/i, "image missing alt attribute");
});
