import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const LIST_API =
	"https://api.cloudflare.com/client/v4/accounts/{accountId}/r2/buckets/{bucket}/objects";

export function resolveCloudflareApiToken(): string {
	const fromEnv = process.env.CLOUDFLARE_API_TOKEN?.trim();
	if (fromEnv) return fromEnv;
	const configPath = join(
		homedir(),
		".config",
		".wrangler",
		"config",
		"default.toml",
	);
	try {
		const text = readFileSync(configPath, "utf8");
		const m = /^oauth_token\s*=\s*"([^"]+)"/m.exec(text);
		if (m?.[1]) return m[1];
	} catch {
		/* no wrangler config */
	}
	throw new Error(
		"Set CLOUDFLARE_API_TOKEN or run wrangler login for R2 list API access.",
	);
}

export const DEFAULT_CF_ACCOUNT_ID = "f082535090d97b0927e4ed69c9a56685";

export async function listR2ObjectKeys(params: {
	accountId: string;
	bucket: string;
	prefix: string;
	authToken: string;
	perPage?: number;
}): Promise<string[]> {
	const keys: string[] = [];
	let cursor: string | undefined;
	const perPage = params.perPage ?? 1000;

	for (;;) {
		const url = new URL(
			LIST_API.replace("{accountId}", params.accountId).replace(
				"{bucket}",
				params.bucket,
			),
		);
		url.searchParams.set("prefix", params.prefix);
		url.searchParams.set("per_page", String(perPage));
		if (cursor) url.searchParams.set("cursor", cursor);

		const res = await fetch(url, {
			headers: { Authorization: `Bearer ${params.authToken}` },
		});
		const body = (await res.json()) as {
			success?: boolean;
			errors?: { message: string }[];
			result?: { key: string }[];
			result_info?: { cursor?: string; is_truncated?: boolean };
		};
		if (!res.ok || !body.success) {
			const msg =
				body.errors?.map((e) => e.message).join("; ") || `HTTP ${res.status}`;
			throw new Error(`R2 list failed for prefix ${params.prefix}: ${msg}`);
		}
		for (const row of body.result ?? []) {
			if (row.key) keys.push(row.key);
		}
		const info = body.result_info;
		if (info?.is_truncated && info.cursor) {
			cursor = info.cursor;
			continue;
		}
		break;
	}
	return keys;
}

export async function listR2KeySetForPrefixes(
	prefixes: string[],
	options: {
		accountId: string;
		bucket: string;
		authToken: string;
	},
): Promise<Set<string>> {
	const set = new Set<string>();
	for (const prefix of prefixes) {
		const keys = await listR2ObjectKeys({
			accountId: options.accountId,
			bucket: options.bucket,
			prefix,
			authToken: options.authToken,
		});
		for (const k of keys) set.add(k);
	}
	return set;
}
