import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const vercel = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));

test("all named function declarations are unique", () => {
  const names = [...html.matchAll(/^\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm)].map(m => m[1]);
  const duplicates = names.filter((name, index) => names.indexOf(name) !== index);
  assert.deepEqual([...new Set(duplicates)], []);
});

test("empty catch blocks are not silently swallowed", () => {
  assert.equal((html.match(/catch\s*\([^)]*\)\s*\{\s*\}/g) || []).length, 0);
});

test("network requests use an abortable timeout wrapper", () => {
  assert.match(html, /new AbortController\(\)/);
  assert.match(html, /fetchWithTimeout/);
});

test("browser error reporting is exposed, redacted, and rate-limited per source", () => {
  assert.match(html, /window\.portalReport=report/);
  assert.match(html, /lastBySource=new Map\(\)/);
  assert.match(html, /Bearer \[redacted\]/);
  assert.match(html, /Portal monitoring unavailable/);
  for (const source of ["admin-list-refresh", "admin-list-load", "audit-password-change", "library-seat-sync", "library-seatlog-cleanup", "database-initialization", "student-password-unlock", "student-session-persist", "student-login-failed", "auth-token-refresh"]) {
    assert.ok(html.includes(source), "missing reporting source: " + source);
  }
});

test("security headers include clickjacking and MIME protections", () => {
  const headers = vercel.headers[0].headers;
  const values = Object.fromEntries(headers.map(h => [h.key, h.value]));
  assert.equal(values["X-Frame-Options"], "DENY");
  assert.equal(values["X-Content-Type-Options"], "nosniff");
  assert.ok(values["Content-Security-Policy-Report-Only"]);
});

test("all image elements have alt text", () => {
  const images = [...html.matchAll(/<img\b[^>]*>/gi)].map(m => m[0]);
  assert.ok(images.length > 0);
  for (const img of images) assert.match(img, /\balt\s*=/i, "image missing alt attribute");
});
