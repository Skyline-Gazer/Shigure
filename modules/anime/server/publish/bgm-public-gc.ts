import { META_PREFIX, r2GetJson, r2PutJson } from "../r2-store";
import {
	type BgmPublicManifest,
	manifestKey,
	manifestPrevKey,
	publicPrefix,
} from "./bgm-public";
import {
	collectProtectedPublicKeys,
	hashFromPublicObjectPath,
} from "./bgm-public-ref";

export const BGM_PUBLIC_GC_GRACE_MS: number = 7 * 24 * 60 * 60 * 1000;
export const BGM_PUBLIC_GC_LIST_PAGE_SIZE: number = 200;
export const BGM_PUBLIC_GC_MAX_DELETES: number = 20;

const GC_SEGMENTS = ["indexes", "chunks", "firstpages"] as const;

export type BgmPublicGcState = {
	candidates: Record<string, string>;
};

export type BgmPublicGcResult = {
	ok: boolean;
	dryRun: boolean;
	skippedReason?: string;
	protectedCount: number;
	scanned: number;
	candidates: number;
	eligible: number;
	deleted: number;
	reported: string[];
};

function gcStateKey(userId: string): string {
	return `${META_PREFIX}bgm/users/${encodeURIComponent(userId)}/public_gc_state.json`;
}

function isDryRun(env: { BGM_PUBLIC_GC_DRY_RUN?: string }): boolean {
	const raw = env.BGM_PUBLIC_GC_DRY_RUN?.trim();
	if (raw === "0" || raw === "false") return false;
	return true;
}

export async function runBgmPublicGc(
	bucket: R2Bucket,
	userId: string,
	env: { BGM_PUBLIC_GC_DRY_RUN?: string },
	now: number = Date.now(),
): Promise<BgmPublicGcResult> {
	const dryRun = isDryRun(env);
	const empty: BgmPublicGcResult = {
		ok: false,
		dryRun,
		protectedCount: 0,
		scanned: 0,
		candidates: 0,
		eligible: 0,
		deleted: 0,
		reported: [],
	};

	const current = await r2GetJson<BgmPublicManifest>(
		bucket,
		manifestKey(userId),
	);
	if (!current) {
		return { ...empty, skippedReason: "no_manifest" };
	}

	const previous = await r2GetJson<BgmPublicManifest>(
		bucket,
		manifestPrevKey(userId),
	);

	const { keys: protectedKeys, complete } = await collectProtectedPublicKeys(
		bucket,
		userId,
		[current, previous],
	);
	if (!complete) {
		return {
			...empty,
			skippedReason: "incomplete_refs",
			protectedCount: protectedKeys.size,
		};
	}

	const prefix = publicPrefix(userId);
	const state = (await r2GetJson<BgmPublicGcState>(
		bucket,
		gcStateKey(userId),
	)) ?? {
		candidates: {},
	};
	const nextCandidates: Record<string, string> = {};
	let scanned = 0;
	let eligible = 0;
	let deleted = 0;
	const reported: string[] = [];

	for (const segment of GC_SEGMENTS) {
		let cursor: string | undefined;
		do {
			const page = await bucket.list({
				prefix: `${prefix}${segment}/`,
				limit: BGM_PUBLIC_GC_LIST_PAGE_SIZE,
				cursor,
			});
			for (const obj of page.objects) {
				scanned += 1;
				const key = obj.key;
				if (protectedKeys.has(key)) {
					continue;
				}
				const hash = hashFromPublicObjectPath(prefix, segment, key);
				const invalidFormat = hash === null;
				const seenAt = state.candidates[key];
				if (!seenAt) {
					nextCandidates[key] = new Date(now).toISOString();
					reported.push(
						invalidFormat ? `orphan_invalid:${key}` : `orphan_new:${key}`,
					);
					continue;
				}
				nextCandidates[key] = seenAt;
				const age = now - Date.parse(seenAt);
				if (age < BGM_PUBLIC_GC_GRACE_MS) {
					reported.push(`grace:${key}`);
					continue;
				}
				eligible += 1;
				if (dryRun) {
					reported.push(`dry_delete:${key}`);
					continue;
				}
				if (deleted >= BGM_PUBLIC_GC_MAX_DELETES) {
					reported.push(`cap:${key}`);
					continue;
				}
				await bucket.delete(key);
				deleted += 1;
				reported.push(`deleted:${key}`);
			}
			cursor = page.truncated ? page.cursor : undefined;
		} while (cursor);
	}

	// Re-protect: drop candidates that are protected again
	for (const key of Object.keys(nextCandidates)) {
		if (protectedKeys.has(key)) {
			delete nextCandidates[key];
		}
	}

	await r2PutJson(bucket, gcStateKey(userId), {
		candidates: nextCandidates,
	});

	return {
		ok: true,
		dryRun,
		protectedCount: protectedKeys.size,
		scanned,
		candidates: Object.keys(nextCandidates).length,
		eligible,
		deleted,
		reported,
	};
}
