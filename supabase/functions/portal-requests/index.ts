import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || "";
const db = createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
const allowed = new Set([
  "https://prkh-member-portal.vercel.app",
  "https://tspdc-student-portal.vercel.app",
  "https://tspdc-student-portal-git-main-tspdc-student-portal.vercel.app"
]);
const allowedPreview = (o: string | null) => !!o && /^https:\/\/prkh-member-portal-[a-z0-9-]+\.vercel\.app$/i.test(o);
const isAllowed = (o: string | null) => !o || allowed.has(o) || allowedPreview(o);
const cors = (o: string | null) => ({
  "Access-Control-Allow-Origin": o && isAllowed(o) ? o : "https://prkh-member-portal.vercel.app",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});
const json = (v: unknown, status = 200, o: string | null = null) =>
  new Response(JSON.stringify(v), { status, headers: { ...cors(o), "Content-Type": "application/json" } });
const enc = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const dec = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = (b: Uint8Array) => [...b].map(x => x.toString(16).padStart(2, "0")).join("");
async function sha(s: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
}
const clean = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
const bearer = (r: Request) => (r.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
async function isAdmin(token: string) {
  if (!token || !ANON) return false;
  try {
    const r = await fetch(URL + "/rest/v1/rpc/tspdc_level", {
      method: "POST",
      headers: { apikey: ANON, Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: "{}"
    });
    return r.ok && Number(await r.json()) >= 2;
  } catch { return false; }
}
async function getStudent(roll: string) {
  const [{ data: auth }, { data: student }] = await Promise.all([
    db.from("tspdc_docs").select("data").eq("collection", "auth").eq("id", roll).maybeSingle(),
    db.from("tspdc_docs").select("data").eq("collection", "students").eq("id", roll).maybeSingle()
  ]);
  if (!auth?.data?.pub || !student?.data?.name) return null;
  return { pub: String(auth.data.pub), name: String(student.data.name), course: String(student.data.course || "") };
}
async function issueChallenge(roll: string) {
  const student = await getStudent(roll);
  if (!student) return null;
  const recent = await db.from("portal_request_challenges").select("id", { count: "exact", head: true }).eq("student_id", roll).gt("created_at", new Date(Date.now() - 15000).toISOString());
  if (recent.error) throw recent.error;
  if ((recent.count || 0) >= 5) throw new Error("Please wait 15 seconds before requesting another verification challenge.");
  const nonce = crypto.getRandomValues(new Uint8Array(32));
  const key = await crypto.subtle.importKey("spki", dec(student.pub), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
  const encrypted = await crypto.subtle.encrypt({ name: "RSA-OAEP" }, key, nonce);
  const nonceHex = hex(nonce);
  const { data, error } = await db.from("portal_request_challenges")
    .insert({ student_id: roll, nonce_hash: await sha(nonceHex), expires_at: new Date(Date.now() + 120000).toISOString() })
    .select("id").single();
  if (error) throw error;
  return { challenge_id: data.id, encrypted_nonce: enc(new Uint8Array(encrypted)) };
}
async function consumeChallenge(roll: string, id: string, proof: string) {
  if (!/^[a-f0-9]{64}$/i.test(proof) || !/^[0-9a-f-]{36}$/i.test(id)) return false;
  const { data, error } = await db.from("portal_request_challenges")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", id).eq("student_id", roll).eq("nonce_hash", await sha(proof.toLowerCase()))
    .is("consumed_at", null).gt("expires_at", new Date().toISOString())
    .select("id").maybeSingle();
  if (error) throw error;
  return !!data;
}
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (!isAllowed(origin)) return json({ error: "Origin not allowed" }, 403, null);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "POST required" }, 405, origin);
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400, origin); }
  try {
    const action = clean(b.action, 40);
    if (action === "challenge") {
      const roll = clean(b.roll, 60).toUpperCase();
      if (!roll || /[\\/]/.test(roll)) return json({ error: "Valid student ID required." }, 400, origin);
      const c = await issueChallenge(roll);
      if (!c) return json({ error: "Student account not found." }, 404, origin);
      return json({ ok: true, ...c }, 200, origin);
    }
    if (action === "student-submit" || action === "student-list") {
      const roll = clean(b.roll, 60).toUpperCase();
      const id = clean(b.challenge_id, 50);
      const proof = clean(b.proof, 80).toLowerCase();
      if (!await consumeChallenge(roll, id, proof)) return json({ error: "Student verification expired. Please retry." }, 401, origin);
      if (action === "student-list") {
        const { data, error } = await db.from("portal_requests").select("*").eq("student_id", roll).order("created_at", { ascending: false }).limit(50);
        if (error) throw error;
        return json({ ok: true, requests: data || [] }, 200, origin);
      }
      const student = await getStudent(roll);
      if (!student) return json({ error: "Student account not found." }, 404, origin);
      const kind = clean(b.request_type, 20);
      if (kind === "complaint") {
        const subject = clean(b.subject, 120), message = clean(b.message, 3000);
        if (subject.length < 3 || message.length < 10) return json({ error: "Enter a subject and at least 10 characters of details." }, 400, origin);
        const { data, error } = await db.from("portal_requests").insert({
          request_type: "complaint", student_id: roll, student_name: student.name, course: student.course,
          subject, message, status: "pending"
        }).select("*").single();
        if (error) throw error;
        return json({ ok: true, request: data }, 201, origin);
      }
      if (kind === "certificate") {
        const type = clean(b.certificate_type, 20), purpose = clean(b.purpose, 300);
        if (!["bonafide", "character"].includes(type) || purpose.length < 3)
          return json({ error: "Choose a certificate type and enter its purpose." }, 400, origin);
        const { data, error } = await db.from("portal_requests").insert({
          request_type: "certificate", student_id: roll, student_name: student.name, course: student.course,
          certificate_type: type, purpose, status: "pending"
        }).select("*").single();
        if (error) throw error;
        return json({ ok: true, request: data }, 201, origin);
      }
      return json({ error: "Unknown request type." }, 400, origin);
    }
    const token = bearer(req);
    if (!await isAdmin(token)) return json({ error: "Verified administrator access required." }, 403, origin);
    if (action === "admin-list") {
      const type = clean(b.request_type, 20);
      if (!["complaint", "certificate", "all"].includes(type)) return json({ error: "Invalid request type." }, 400, origin);
      let query = db.from("portal_requests").select("*").order("created_at", { ascending: false }).limit(250);
      if (type !== "all") query = query.eq("request_type", type);
      const { data, error } = await query;
      if (error) throw error;
      return json({ ok: true, requests: data || [] }, 200, origin);
    }
    if (action === "admin-update") {
      const id = clean(b.id, 50), status = clean(b.status, 20);
      const reply = clean(b.admin_reply, 1000), note = clean(b.admin_note, 1000);
      const allowedStatus = ["pending", "solved", "approved", "rejected"];
      if (!/^[0-9a-f-]{36}$/i.test(id) || !allowedStatus.includes(status))
        return json({ error: "Invalid request update." }, 400, origin);
      const { data: current, error: readError } = await db.from("portal_requests").select("*").eq("id", id).maybeSingle();
      if (readError) throw readError;
      if (!current) return json({ error: "Request not found." }, 404, origin);
      if (current.request_type === "complaint" && !["pending", "solved"].includes(status))
        return json({ error: "Invalid complaint status." }, 400, origin);
      if (current.request_type === "certificate" && !["pending", "approved", "rejected"].includes(status))
        return json({ error: "Invalid certificate status." }, 400, origin);
      const patch: Record<string, unknown> = { status, admin_reply: reply, admin_note: note, updated_at: new Date().toISOString() };
      if (current.request_type === "complaint") patch.solved_at = status === "solved" ? new Date().toISOString() : null;
      if (current.request_type === "certificate" && status === "approved") {
        patch.approved_at = new Date().toISOString();
        patch.approved_by = clean(bearer(req) ? "Administrator" : "", 80);
        patch.certificate_no = current.certificate_no || ("PRKH/" + (current.certificate_type === "bonafide" ? "BON" : "CHR") + "/" + new Date().getFullYear() + "/" + id.slice(0, 8).toUpperCase());
      }
      const { data, error } = await db.from("portal_requests").update(patch).eq("id", id).select("*").single();
      if (error) throw error;
      return json({ ok: true, request: data }, 200, origin);
    }
    return json({ error: "Unknown action." }, 400, origin);
  } catch (e) {
    console.error("portal-requests:", String((e as Error)?.message || e));
    return json({ error: "Request service failed. Please retry or contact the administrator." }, 500, origin);
  }
});