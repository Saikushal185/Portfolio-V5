import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";

const idleSeconds = 900;
const mac = (key, text) => createHmac("sha256", key).update(text).digest("hex");

function seal(key, data) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const bytes = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString("base64url");
}

function open(key, value) {
    try {
        const bytes = Buffer.from(value, "base64url");
        const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0,12));
        cipher.setAuthTag(bytes.subarray(12,28));
        return JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString());
    } catch { return null; }
}

async function payload(req) {
    if (Number(req.headers["content-length"]) > 16384) throw Error();
    if (req.body !== undefined) return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    let body = "";
    req.setEncoding("utf8");
    for await (const part of req) {
        body += part;
        if (body.length > 16384) throw Error();
    }
    return JSON.parse(body);
}

// A small per-process cache avoids repeat database calls after a rejection.
// The database enforces the rolling windows across all instances and cold starts.
const blocked = new Map();
export function handler(env) {
    const key = env.PORTFOLIO_SERVER_KEY;
    const url = env.VITE_SUPABASE_URL;
    const apikey = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY;
    const local = env.LOCAL_PREVIEW === "1" && !env.VERCEL;
    const cookieName = local ? "portfolio-local" : "__Host-portfolio";
    return async (req,res) => {
        res.setHeader("Cache-Control","private, no-store");
        res.setHeader("Content-Type","application/json");
        const send = (status, data = {}) => {
            res.statusCode = status;
            res.end(JSON.stringify(data));
        };
        if (req.method !== "POST") return send(405);
        if (!/^application\/json\b/i.test(req.headers["content-type"] || "") ||
            req.headers["x-portfolio"] !== "1" ||
            (req.headers.origin && req.headers.origin !== (local ? "http://" : "https://") + req.headers.host)) return send(403);
        if (!url || !apikey || !/^[0-9a-f]{64}$/.test(key || "")) return send(503);
        const sessionKey = Buffer.from(mac(key,"session:v1"),"hex");
        const cookie = (value, seconds) => res.setHeader("Set-Cookie",cookieName+"="+value+
            "; Path=/; HttpOnly; SameSite=Strict; Max-Age="+seconds+(local ? "" : "; Secure"));
        let body;
        try { body=await payload(req); } catch { return send(400); }
        const action = body?.action;
        const call = (path, method, data, token, extra={}) => fetch(url + path, {
            method, signal: AbortSignal.timeout(8000), redirect:"error",
            headers: { apikey, "Content-Type":"application/json",
                ...(token ? {Authorization:"Bearer "+token} : {}), ...extra },
            body: data === undefined ? undefined : JSON.stringify(data),
        });
        const unauthorized = () => { cookie("",0); return send(401); };
        try {
            if (action === "note" || action === "login") {
                const ip = local ? req.socket.remoteAddress : req.headers["x-vercel-forwarded-for"];
                if (!ip || !isIP(ip)) return send(503);
                const hash = mac(key,action+":"+ip);
                const note = action==="note" && typeof body.message==="string" ? body.message.trim() : null;
                if (action==="note" && (!note || note.length>2000)) return send(400);
                if (action==="login" && (typeof body.email!=="string" || !body.email.trim() || body.email.length>320 ||
                    typeof body.password!=="string" || !body.password || body.password.length>1024)) return send(400);
                if (blocked.get(hash)>Date.now()) return send(429);
                const gate = await call("/rest/v1/rpc/portfolio_request","POST",{
                    proof:mac(key,"gate:v1"),kind:action,ip_hash:hash,note
                });
                if (!gate.ok) return send(503);
                const accepted=await gate.json();
                if (accepted===false) {
                    if (blocked.size>=2048) blocked.delete(blocked.keys().next().value);
                    blocked.set(hash,Date.now()+30000);
                    return send(429);
                }
                if (accepted!==true) return send(503);
                if (action==="note") return send(201);
                const login = await call("/auth/v1/token?grant_type=password","POST",{
                    email:body.email.trim(),password:body.password
                });
                if (!login.ok) return send(login.status===429?429:login.status===400?401:503);
                const auth = await login.json();
                if (!auth.access_token || !auth.expires_at || auth.user?.id!==env.PORTFOLIO_OWNER_ID) return unauthorized();
                const session={token:auth.access_token, expires:auth.expires_at*1000, last:Date.now()};
                cookie(seal(sessionKey,session),idleSeconds);
                return send(200,{last:session.last});
            }
            const raw = (req.headers.cookie || "").split(/;\s*/).find(s=>s.startsWith(cookieName+"="));
            const session = open(sessionKey,raw?.slice(cookieName.length+1));
            if (action==="logout") {
                cookie("",0);
                if (session) await call("/auth/v1/logout?scope=local","POST",undefined,session.token);
                return send(200);
            }
            if (!session || session.expires<=Date.now() || Date.now()-session.last>=idleSeconds*1000) return unauthorized();
            if (action==="session") return send(200,{last:session.last});
            if (action==="touch") {
                session.last=Date.now();
                cookie(seal(sessionKey,session),idleSeconds);
                return send(200,{last:session.last});
            }
            const remove=action==="delete";
            if (!remove && action!=="list") return send(400);
            if (remove && (!Number.isSafeInteger(body.id) || body.id<1)) return send(400);
            const path="/rest/v1/portfolio_notes?"+(remove ? "id=eq."+body.id+"&select=id" : "select=id,message,created_at&order=created_at.desc");
            const result=await call(path,remove?"DELETE":"GET",undefined,session.token,remove?{Prefer:"return=representation"}:{});
            if (result.status===401) return unauthorized();
            if (!result.ok) return send(503);
            const rows=await result.json();
            if (remove && rows.length!==1) return send(409);
            return send(200,{rows});
        } catch { return send(503); }
    };
}

export default handler(process.env);
