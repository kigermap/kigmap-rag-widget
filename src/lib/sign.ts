/**
 * HMAC-SHA256 signing for Kigmap RAG Open API.
 */

const PUBLIC_KEY = import.meta.env.VITE_RAG_PUBLIC_KEY || "";
const SECRET_KEY = import.meta.env.VITE_RAG_SECRET_KEY || "";
const BASE_URL = import.meta.env.VITE_RAG_BASE_URL || "";

async function sha256Hex(data: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmacSha256Hex(key: string, data: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(data));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function uuid(): string {
  return crypto.randomUUID();
}

export async function signedFetch(path: string, body: string): Promise<Response> {
  const method = "POST";
  const ts = Math.floor(Date.now() / 1000).toString();
  const nonce = uuid();
  const bodySha = await sha256Hex(body);
  const payload = [method, path, ts, nonce, bodySha].join("\n");
  const signature = await hmacSha256Hex(SECRET_KEY, payload);

  return fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Public-Key": PUBLIC_KEY,
      "X-Timestamp": ts,
      "X-Nonce": nonce,
      "X-Body-SHA256": bodySha,
      "X-Signature": signature,
    },
    body,
  });
}
