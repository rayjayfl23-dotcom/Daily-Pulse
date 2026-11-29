import { createPrivateKey, sign } from "node:crypto";

const b64url = (value: string | Buffer) => Buffer.from(value).toString("base64url");

/** Rebuilds a PEM from a pasted .p8 file however its line breaks came through (real, "\n" or none). */
function toPem(raw: string): string {
  const body = raw
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN [A-Z ]+-----/g, "")
    .replace(/-----END [A-Z ]+-----/g, "")
    .replace(/\s+/g, "");
  const lines = body.match(/.{1,64}/g) ?? [];
  return `-----BEGIN PRIVATE KEY-----\n${lines.join("\n")}\n-----END PRIVATE KEY-----\n`;
}

/**
 * Server-side: an ES256-signed JSON Web Token made with an Apple Developer private key (the .p8 file's text), as
 * WeatherKit and the Apple Maps Server API require. `header` adds fields beside alg and kid.
 */
export function appleDeveloperToken({
  keyId,
  privateKey,
  header = {},
  claims,
}: {
  keyId: string;
  privateKey: string;
  header?: Record<string, string>;
  claims: Record<string, string | number>;
}): string {
  const signingInput = `${b64url(JSON.stringify({ alg: "ES256", kid: keyId, ...header }))}.${b64url(JSON.stringify(claims))}`;
  const key = createPrivateKey({ key: toPem(privateKey), format: "pem" });
  const signature = sign("sha256", Buffer.from(signingInput), { key, dsaEncoding: "ieee-p1363" });
  return `${signingInput}.${b64url(signature)}`;
}