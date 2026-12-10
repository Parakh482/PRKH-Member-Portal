// Supabase Edge Function: push
// Web Push (standard, free, no Firebase needed). Deploy with "Verify JWT" OFF; the function checks callers itself.
// VAPID key is created once and stored in a private, RLS-protected database schema.
// The private signing key is returned only to this Edge Function's service_role client.
// Actions: config | subscribe | unsubscribe (public)   send (administrator only)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || SRK;
const SUBJECT = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com";
const db = createClient(SB_URL, SRK, { auth: { persistSession: false } });
let VAPID_CONFIG: Promise<any> | null = null;
async function getVapidConfig() {
  if (!VAPID_CONFIG) VAPID_CONFIG = (async () => {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const candidate = await crypto.subtle.exportKey("jwk", pair.privateKey);
    const { data, error } = await db.rpc("tspdc_get_or_create_push_config", {
      p_candidate: candidate,
      p_subject: SUBJECT,
    });
    if (error || !data?.jwk?.x || !data?.jwk?.y || !data?.jwk?.d) {
      VAPID_CONFIG = null;
      throw new Error("Could not initialize secure Web Push keys.");
    }
    return data;
  })();
  return await VAPID_CONFIG;
}

// ==== crypto begin (plain JavaScript on purpose, so it can be tested outside Deno) ====
const enc = new TextEncoder();
const b64u = (u) => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); };
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8));
}
// RFC 8291 (aes128gcm). `test` lets a test inject the ephemeral key and salt.
async function encryptPush(sub, payload, test) {
  const ua = unb64u(sub.p256dh), auth = unb64u(sub.auth);
  let kp, salt;
  if (test) { kp = test.kp; salt = test.salt; }
  else { kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]); salt = crypto.getRandomValues(new Uint8Array(16)); }
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, kp.privateKey, 256));
  const ikm = await hkdf(auth, secret, cat(enc.encode("WebPush: info\0"), ua, asPub), 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(enc.encode(payload), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([65]), asPub, ct);
}
// VAPID (RFC 8292), ES256
async function vapidHeader(endpoint, jwk, subject) {
  const aud = new URL(endpoint).origin;
  const h = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const c = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, d: jwk.d }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(h + "." + c)));
  return "vapid t=" + h + "." + c + "." + b64u(sig) + ", k=" + b64u(cat(new Uint8Array([4]), unb64u(jwk.x), unb64u(jwk.y)));
}
// ==== crypto end ====

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (m: string, status = 400) => out({ error: m }, status);
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");

// Only the real browser push services may be used as a destination (stops this function being used to call other sites).
const PUSH_HOSTS = ["fcm.googleapis.com", "updates.push.services.mozilla.com", "push.services.mozilla.com", "web.push.apple.com", "push.apple.com", "notify.windows.com"];
function goodEndpoint(u: string) {
  try { const x = new URL(u); return x.protocol === "https:" && u.length < 1000 && PUSH_HOSTS.some((h) => x.hostname === h || x.hostname.endsWith("." + h)); } catch { return false; }
}
async function level(token: string) {
  if (!token) return 0;
  try {
    const r = await fetch(SB_URL + "/rest/v1/rpc/tspdc_level", { method: "POST", headers: { apikey: ANON, Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: "{}" });
    return r.ok ? Number(await r.json()) || 0 : 0;
  } catch { return 0; }
}
async function emailOf(token: string) {
  try { const r = await fetch(SB_URL + "/auth/v1/user", { headers: { apikey: ANON, Authorization: "Bearer " + token } }); return r.ok ? String((await r.json()).email || "") : ""; } catch { return ""; }
}
const bearer = (req: Request) => (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return fail("Method not allowed", 405);
  let b: any;
  try { b = await req.json(); } catch { return fail("Bad request"); }
  try {
    if (b.action === "config") {
      const cfg = await getVapidConfig();
      return out({ key: b64u(cat(new Uint8Array([4]), unb64u(cfg.jwk.x), unb64u(cfg.jwk.y))) });
    }

    if (b.action === "subscribe") {
      const s = b.sub || {}, k = s.keys || {};
      if (!goodEndpoint(s.endpoint)) return fail("Unsupported browser push service.");
      let p256, au;
      try { p256 = unb64u(k.p256dh); au = unb64u(k.auth); } catch { return fail("Bad request"); }
      if (p256.length !== 65 || au.length !== 16) return fail("Bad request");
      const rec: any = { endpoint: s.endpoint, p256dh: k.p256dh, auth: k.auth, ts: Date.now() };
      if (b.kind === "staff") {
        const t = bearer(req);
        if ((await level(t)) < 1) return fail("Sign in again.", 401);
        rec.kind = "staff"; rec.who = await emailOf(t);
      } else {
        const roll = String(b.roll || "").trim().toUpperCase();
        if (!/^[A-Z0-9]{3,14}$/.test(roll)) return fail("Bad request");
        const { data } = await db.from("tspdc_docs").select("id").eq("collection", "auth").eq("id", roll).maybeSingle();
        if (!data) return fail("Bad request");
        rec.kind = "student"; rec.who = roll; rec.course = String(b.course || "").slice(0, 60);
      }
      const id = await sha(s.endpoint);
      const { count } = await db.from("tspdc_docs").select("id", { count: "exact", head: true }).eq("collection", "pushsubs");
      if ((count || 0) > 20000) return fail("Too many subscriptions.", 429);
      const { error } = await db.from("tspdc_docs").upsert({ collection: "pushsubs", id, data: rec }, { onConflict: "collection,id" });
      if (error) return fail("Could not save. Try again.", 500);
      return out({ ok: true });
    }

    if (b.action === "unsubscribe") {
      if (!goodEndpoint(b.endpoint)) return fail("Bad request");
      await db.from("tspdc_docs").delete().eq("collection", "pushsubs").eq("id", await sha(b.endpoint));
      return out({ ok: true });
    }

    if (b.action === "send") {
      if ((await level(bearer(req))) < 2) return fail("Only the administrator can send notifications.", 403);
      const cfg = await getVapidConfig();
      const title = String(b.title || "TSPDC").slice(0, 80), body = String(b.body || "").slice(0, 200), course = String(b.course || "All");
      const payload = JSON.stringify({ t: title, b: body, u: "./", g: "tspdc-notice" });
      const subs: any[] = [];
      for (let from = 0; from < 20000; from += 1000) {
        const { data, error } = await db.from("tspdc_docs").select("id,data").eq("collection", "pushsubs").range(from, from + 999);
        if (error) return fail("Could not read subscriptions.", 500);
        subs.push(...(data || []));
        if (!data || data.length < 1000) break;
      }
      const targets = subs.filter((r) => r.data.kind === "staff" || course === "All" || !r.data.course || r.data.course === course);
      let sent = 0, failed = 0, removed = 0, i = 0;
      const one = async (r: any) => {
        try {
          const body2 = await encryptPush({ p256dh: r.data.p256dh, auth: r.data.auth }, payload);
          let res: Response | null = null;
          for (let attempt = 0; attempt < 3; attempt++) {
            res = await fetch(r.data.endpoint, {
              method: "POST",
              headers: { Authorization: await vapidHeader(r.data.endpoint, cfg.jwk, cfg.subject || SUBJECT), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "normal" },
              body: body2,
            });
            const retryable = [429, 500, 502, 503, 504].includes(res.status);
            if (!retryable || attempt === 2) break;
            const retryAfter = Number(res.headers.get("retry-after") || 0);
            await res.arrayBuffer().catch(() => {});
            await new Promise((resolve) => setTimeout(resolve, Math.min(retryAfter > 0 ? retryAfter * 1000 : 300 * (2 ** attempt), 2500)));
          }
          if (!res) throw new Error("Push endpoint did not return a response");
          if (res.status === 201 || res.status === 200 || res.status === 202) sent++;
          else if (res.status === 404 || res.status === 410) { removed++; await db.from("tspdc_docs").delete().eq("collection", "pushsubs").eq("id", r.id); } // expired: clean up
          else failed++;
          await res.arrayBuffer().catch(() => {});
        } catch { failed++; }
      };
      await Promise.all(Array.from({ length: 15 }, async () => { while (i < targets.length) await one(targets[i++]); }));
      const summary = { title, course, sent, failed, removed, total: targets.length };
      const { error: logError } = await db.from("portal_push_deliveries").insert(summary);
      if (logError) console.error("Could not save push delivery summary:", logError.message);
      if (failed > 0) {
        const { error: eventError } = await db.from("portal_error_events").insert({
          severity: "warning", source: "web-push", route: "/updates",
          message: "Push delivery had " + failed + " failed endpoint(s) out of " + targets.length + "."
        });
        if (eventError) console.error("Could not save push warning:", eventError.message);
      }
      return out({ ok: true, sent, failed, removed, total: targets.length });
    }
    return fail("Unknown action");
  } catch (_e) {
    return fail("Server error. Try again.", 500);
  }
});