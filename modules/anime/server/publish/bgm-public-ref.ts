import { r2GetJson } from "../r2-store";
import type { BgmPublicIndex, BgmPublicManifest } from "./bgm-public";
import {
	chunkObjectKey,
	firstPageObjectKey,
	indexObjectKey,
	manifestKey,
	manifestPrevKey,
} from "./bgm-public";

export const PUBLIC_CONTENT_HASH_RE: RegExp = /^[a-f0-9]{64}$/;
export { FIRST_PAGE_VISIBLE_LIMIT } from "./bgm-public";

export function isValidPublicContentHash(hash: string): boolean {
	return PUBLIC_CONTENT_HASH_RE.test(hash);
}

export function hashFromPublicObjectPath(
	prefix: string,
	segment: "indexes" | "chunks" | "firstpages",
	fullKey: string,
): string | null {
	const base = `${prefix}${segment}/`;
	if (!fullKey.startsWith(base) || !fullKey.endsWith(".json")) return null;
	const name = fullKey.slice(base.length, -5);
	return isValidPublicContentHash(name) ? name : null;
}

export type ProtectedPublicKeys = {
	keys: Set<string>;
	complete: boolean;
};

export async function collectProtectedPublicKeys(
	bucket: R2Bucket,
	userId: string,
	manifests: Array<BgmPublicManifest | null>,
): Promise<ProtectedPublicKeys> {
	const keys = new Set<string>();
	const prefix = `public/bgm/${encodeURIComponent(userId)}/`;

	keys.add(manifestKey(userId));
	keys.add(manifestPrevKey(userId));

	let complete = true;

	for (const manifest of manifests) {
		if (!manifest?.categories) continue;
		for (const ref of Object.values(manifest.categories)) {
			if (ref.indexHash && isValidPublicContentHash(ref.indexHash)) {
				keys.add(indexObjectKey(userId, ref.indexHash));
			} else if (ref.indexHash) {
				complete = false;
			}
			if (ref.firstPageHash && isValidPublicContentHash(ref.firstPageHash)) {
				keys.add(firstPageObjectKey(userId, ref.firstPageHash));
			} else if (ref.firstPageHash) {
				complete = false;
			}
		}
	}

	const indexKeys = [...keys].filter((k) => k.includes("/indexes/"));
	for (const indexKey of indexKeys) {
		const index = await r2GetJson<BgmPublicIndex>(bucket, indexKey);
		if (!index?.entries) {
			complete = false;
			continue;
		}
		for (const entry of index.entries) {
			if (entry.ch && isValidPublicContentHash(entry.ch)) {
				keys.add(chunkObjectKey(userId, entry.ch));
			} else if (entry.ch) {
				complete = false;
			}
		}
	}

	void prefix;
	return { keys, complete };
}
