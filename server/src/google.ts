import { createPublicKey, verify, type JsonWebKey } from "node:crypto";

/**
 * "Continue with Google": the app gets a signed ID token from Google and sends it here.
 * We check Google's signature, that it was issued for OUR client id, that it hasn't expired,
 * and that Google has verified the email, before trusting who it says the person is.
 */

export type GoogleIdentity = { sub: string; email: string; name: string; picture: string | null };
type Jwk = JsonWebKey & { kid: string };
export type KeySource = () => Promise<Jwk[]>;

let cache: { keys: Jwk[]; until: number } | null = null;
export const googleKeys: KeySource = async () => {
  if (cache && cache.until > Date.now()) return cache.keys;
  const res = await fetch("https://www.googleapis.com/oauth2/v3/certs");
  if (!res.ok) throw new Error(`Couldn't reach Google (${res.status})`);
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get("cache-control") ?? "")?.[1] ?? 3600);
  const { keys } = (await res.json()) as { keys: Jwk[] };
  cache = { keys, until: Date.now() + maxAge * 1000 };
  return keys;
};

const b64 = (s: string) => Buffer.from(s, "base64url");

export async function verifyGoogleIdToken(token: string, clientId: string, keys: KeySource = googleKeys): Promise<GoogleIdentity> {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Malformed token");
  const header = JSON.parse(b64(parts[0]).toString()) as { alg: string; kid: string };
  if (header.alg !== "RS256") throw new Error("Unexpected signing algorithm");
  const jwk = (await keys()).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("Unknown signing key");
  const ok = verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey({ key: jwk, format: "jwk" }), b64(parts[2]));
  if (!ok) throw new Error("Bad signature");

  const c = JSON.parse(b64(parts[1]).toString()) as Record<string, unknown>;
  const nowSec = Date.now() / 1000; // real time, never the demo time machine
  if (c.iss !== "accounts.google.com" && c.iss !== "https://accounts.google.com") throw new Error("Not issued by Google");
  if (c.aud !== clientId) throw new Error("Token is for a different app");
  if (typeof c.exp !== "number" || c.exp < nowSec - 60) throw new Error("Token expired");
  if (c.email_verified !== true && c.email_verified !== "true") throw new Error("Google hasn't verified this email");
  if (typeof c.sub !== "string" || typeof c.email !== "string") throw new Error("Token is missing who you are");
  return {
    sub: c.sub,
    email: c.email.toLowerCase(),
    name: (typeof c.name === "string" && c.name) || c.email.split("@")[0],
    picture: typeof c.picture === "string" ? c.picture : null,
  };
}
