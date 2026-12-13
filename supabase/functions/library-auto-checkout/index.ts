// Scheduled library checkout. Runs from Supabase Cron every minute.
// Uses the student's existing public key so their library-hours record remains end-to-end encrypted.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
const enc = new TextEncoder();
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-library-cron-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (v: unknown, status = 200) =>
  new Response(JSON.stringify(v), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fromB64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const toB64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));

function indiaNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const v = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return { date: `${v.year}-${v.month}-${v.day}`, minute: Number(v.hour) * 60 + Number(v.minute) };
}
function parseClosingClock(s: unknown, period: unknown) {
  if (typeof s !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) return null;
  const [rawHour, minute] = s.split(":").map(Number);
  // The admin UI stores a 12-hour clock plus AM/PM. Older rows without a
  // period use PM, matching the current Library Desk default.
  const meridiem = period === "AM" || period === "PM" ? period : "PM";
  if (rawHour > 12 && meridiem === "AM") return null;
  const hour = rawHour > 12 ? rawHour : (rawHour % 12) + (meridiem === "PM" ? 12 : 0);
  return hour * 60 + minute;
}
async function sealToStudent(pubB64: string, payload: Record<string, unknown>) {
  const pub = await crypto.subtle.importKey("spki", fromB64(pubB64),
    { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
  const aes = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, enc.encode(JSON.stringify(payload)));
  const raw = await crypto.subtle.exportKey("raw", aes);
  const wrapped = await crypto.subtle.encrypt({ name: "RSA-OAEP" }, pub, raw);
  return { k: toB64(new Uint8Array(wrapped)), iv: toB64(iv), c: toB64(new Uint8Array(cipher)) };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);
  try {
    const token = req.headers.get("x-library-cron-token") || "";
    const { data: authorized, error: authError } = await db.rpc("verify_library_cron_token", { p_token: token });
    if (authError || authorized !== true) return json({ error: "Unauthorized" }, 401);

    const { data: cfgRow, error: cfgError } = await db.from("tspdc_docs").select("data")
      .eq("collection", "seatcfg").eq("id", "main").maybeSingle();
    if (cfgError) throw cfgError;
    const closing = parseClosingClock(cfgRow?.data?.closingTime, cfgRow?.data?.closingPeriod || "PM");
    if (closing === null) return json({ ok: true, closed: 0, skipped: "Library closing time is not configured." });

    const now = indiaNow();
    if (now.minute < closing) {
      // Earlier-day unfinished visits are still reconciled, even before today's closing time.
    }
    const { data: rows, error } = await db.from("tspdc_docs").select("id,data")
      .eq("collection", "seatlog").order("id").limit(5000);
    if (error) throw error;

    let closed = 0, skipped = 0;
    const failures: string[] = [];
    for (const row of rows || []) {
      const roll = String(row.id || "");
      const e = row.data || {};
      const date = String(e.date || "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > now.date) { skipped++; continue; }
      if (date === now.date && now.minute < closing) { skipped++; continue; }

      try {
        const inn = Number(e.inn);
        if (!Number.isFinite(inn) || inn < 0 || inn > 1439) throw new Error("Invalid time-in value");
        const { data: studentRow, error: studentError } = await db.from("tspdc_docs").select("data")
          .eq("collection", "students").eq("id", roll).maybeSingle();
        if (studentError) throw studentError;
        const pub = String(studentRow?.data?.pub || "");
        if (!pub) throw new Error("Student public key is missing");

        const mins = Math.max(0, closing - inn);
        const visitId = `s${Number(e.ts) || 0}_${roll}`;
        const vaultKey = `v_${visitId}`;
        const visit = {
          id: visitId, date, inn, out: closing, mins,
          by: "Automatic library closing", at: Date.now(),
        };

        // Idempotent encrypted vault upsert. A retry uses the same logical visit key.
        const encrypted = await sealToStudent(pub, {
          key: vaultKey, t: "v", date, inn, out: closing, mins,
        });
        const { error: vaultError } = await db.from("tspdc_docs").upsert({
          collection: "vault", id: `${roll}__${vaultKey}`,
          data: { roll, ts: Date.now(), ...encrypted },
        }, { onConflict: "collection,id" });
        if (vaultError) throw vaultError;

        // Atomic, duplicate-safe visit append + active seatlog removal.
        const { data: done, error: finishError } = await db.rpc("tspdc_finish_seat_visit", {
          p_roll: roll, p_visit: visit,
        });
        if (finishError || done !== true) throw finishError || new Error("Could not finalize visit");
        closed++;
      } catch (err) {
        skipped++;
        failures.push(roll + ": " + String((err as Error)?.message || err).slice(0, 120));
      }
    }

    // Keep the public live-seat counter synchronized after all completed checkouts.
    const { count, error: countError } = await db.from("tspdc_docs").select("id", { count: "exact", head: true })
      .eq("collection", "seatlog").eq("data->>date", now.date);
    if (countError) throw countError;
    const { data: liveRow, error: liveError } = await db.from("tspdc_docs").select("data")
      .eq("collection", "seats").eq("id", "live").maybeSingle();
    if (liveError) throw liveError;
    const liveData = liveRow?.data || {};
    // Avoid a database write on every one-minute cron tick when the live count is unchanged.
    // Check-ins/check-outs and the day rollover still update the counter immediately/next tick.
    if (Number(liveData.occ ?? -1) !== (count || 0) || liveData.day !== now.date) {
      const { error: syncError } = await db.from("tspdc_docs").upsert({
        collection: "seats", id: "live",
        data: { occ: count || 0, day: now.date, ts: Date.now() },
      }, { onConflict: "collection,id" });
      if (syncError) throw syncError;
    }
    return json({ ok: failures.length === 0, date: now.date, closingTime: cfgRow?.data?.closingTime,
      closed, skipped, failures: failures.slice(0, 20) });
  } catch (err) {
    console.error("library-auto-checkout:", err);
    return json({ error: String((err as Error)?.message || err) }, 500);
  }
});
