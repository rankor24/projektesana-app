// OAuth 2.0 with PKCE (S256) for Lane 1, the person's own Asana (developers.asana.com/docs/oauth, checked 2026-12-01):
//   authorize  GET  https://app.asana.com/-/oauth_authorize  client_id, redirect_uri, response_type=code, state, code_challenge(_method)
//   token      POST https://app.asana.com/-/oauth_token      grant_type=authorization_code, client_id, client_secret, redirect_uri, code, code_verifier
//   refresh    POST the same                                 grant_type=refresh_token, refresh_token, client_id, client_secret
// A localhost / 127.0.0.1 redirect must use PKCE, and redirect_uri must match the one registered in the office's Asana app exactly, so the
// port is fixed (AsanaSettings.oauthPort). The access token lives an hour; the refresh token is kept encrypted and used when it runs out.
// The Asana docs mark client_secret as required at the token endpoint even with PKCE, so the office app's secret is asked once and kept
// encrypted like any key.
import { createHash, randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";

export const AUTHORIZE_URL = "https://app.asana.com/-/oauth_authorize";
export const TOKEN_URL = "https://app.asana.com/-/oauth_token";

export const redirectUri = (port: number) => `http://127.0.0.1:${port}/callback`;

const b64url = (b: Buffer) => b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function pkcePair(): { verifier: string; challenge: string } {
	const verifier = b64url(randomBytes(48));
	return { verifier, challenge: b64url(createHash("sha256").update(verifier, "ascii").digest()) };
}

export function authorizeUrl(o: { clientId: string; port: number; state: string; challenge: string }): string {
	const u = new URL(AUTHORIZE_URL);
	u.searchParams.set("client_id", o.clientId);
	u.searchParams.set("redirect_uri", redirectUri(o.port));
	u.searchParams.set("response_type", "code");
	u.searchParams.set("state", o.state);
	u.searchParams.set("code_challenge_method", "S256");
	u.searchParams.set("code_challenge", o.challenge);
	return u.toString();
}

export interface TokenSet {
	accessToken: string;
	refreshToken: string;
	/** epoch ms */
	expiresAt: number;
	user?: { gid: string; name: string; email?: string };
}

async function tokenCall(form: Record<string, string>, f: typeof fetch, now: number): Promise<TokenSet> {
	const res = await f(TOKEN_URL, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" }, body: new URLSearchParams(form).toString(), signal: AbortSignal.timeout(30_000) });
	const j = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_in?: number; data?: { id?: number | string; gid?: string; name?: string; email?: string }; error?: string; error_description?: string };
	if (!res.ok || !j.access_token) throw new Error(`Asana pieteikšanās neizdevās: ${j.error_description ?? j.error ?? res.status}`);
	const gid = j.data?.gid ?? (j.data?.id !== undefined ? String(j.data.id) : "");
	return { accessToken: j.access_token, refreshToken: j.refresh_token ?? form.refresh_token ?? "", expiresAt: now + Math.max(60, j.expires_in ?? 3600) * 1000, ...(gid ? { user: { gid, name: j.data?.name ?? "", email: j.data?.email } } : {}) };
}

export function refreshTokens(o: { clientId: string; clientSecret: string; refreshToken: string; fetch?: typeof fetch; now?: number }): Promise<TokenSet> {
	return tokenCall({ grant_type: "refresh_token", client_id: o.clientId, client_secret: o.clientSecret, refresh_token: o.refreshToken }, o.fetch ?? fetch, o.now ?? Date.now());
}

const PAGE = (title: string, text: string) =>
	`<!doctype html><meta charset="utf-8"><title>${title}</title><body style="font:15px system-ui;margin:48px;color:#222"><h2>${title}</h2><p>${text}</p></body>`;

/** The whole sign-in: a loopback server on the fixed port, the browser to Asana, the code back, the token exchange. Ends on success, an Asana
 *  refusal, a wrong state, or after `timeoutMs`. Only one runs at a time per port (a second start fails at listen). */
export async function signIn(o: { clientId: string; clientSecret: string; port: number; openUrl: (url: string) => void; fetch?: typeof fetch; timeoutMs?: number }): Promise<TokenSet> {
	if (!o.clientId.trim()) throw new Error("Asana OAuth klienta ID nav iestatīts (Iestatījumi → Asana → Savienojums).");
	if (!o.clientSecret.trim()) throw new Error("Asana OAuth klienta noslēpums nav ievadīts.");
	const { verifier, challenge } = pkcePair();
	const state = b64url(randomBytes(24));
	let server: Server | null = null;
	const code = await new Promise<string>((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error("Asana pieteikšanās netika pabeigta laikā (5 min).")), o.timeoutMs ?? 5 * 60_000);
		server = createServer((req, res) => {
			const u = new URL(req.url ?? "/", `http://127.0.0.1:${o.port}`);
			if (u.pathname !== "/callback") {
				res.writeHead(404).end();
				return;
			}
			const done = (ok: boolean, msg: string) => {
				res.writeHead(ok ? 200 : 400, { "Content-Type": "text/html; charset=utf-8" }).end(PAGE(ok ? "Asana pieslēgta" : "Asana netika pieslēgta", msg));
			};
			if (u.searchParams.get("state") !== state) {
				done(false, "Nederīgs pieprasījums (state). Mēģini vēlreiz no lietotnes.");
				return;
			}
			const err = u.searchParams.get("error");
			const c = u.searchParams.get("code");
			clearTimeout(timer);
			if (err || !c) {
				done(false, `Asana atteica: ${err ?? "nav koda"}.`);
				reject(new Error(`Asana atteica pieteikšanos: ${err ?? "nav koda"}`));
				return;
			}
			done(true, "Vari aizvērt šo logu un atgriezties lietotnē.");
			resolve(c);
		});
		server.once("error", (e) => {
			clearTimeout(timer);
			reject(new Error(`Ports ${o.port} nav pieejams pieteikšanās atbildei: ${(e as Error).message}`));
		});
		server.listen(o.port, "127.0.0.1", () => o.openUrl(authorizeUrl({ clientId: o.clientId, port: o.port, state, challenge })));
	}).finally(() => (server as Server | null)?.close());
	return tokenCall({ grant_type: "authorization_code", client_id: o.clientId, client_secret: o.clientSecret, redirect_uri: redirectUri(o.port), code, code_verifier: verifier }, o.fetch ?? fetch, Date.now());
}
