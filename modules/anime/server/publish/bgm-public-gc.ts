import { META_PREFIX, r2GetJson, r2PutJson } from "../r2-store";
import {
	type BgmPublicManifest,
	manifestKey,
	manifestPrevKey,
	publicPrefix,
} from "./bgm-public";
import {
	classifyPublicObjectForGc,
	collectProtectedPublicKeys,
	isGcCollectiblePublicObjectKey,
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

function candidateAgeMs(now: number, seenAt: string): number | null {
	const t = Date.parse(seenAt);
	if (!Number.isFinite(t)) return null;
	return now - t;
}

function sanitizeGcState(
	prefix: string,
	candidates: Record<string, string>,
	reported: string[],
): Record<string, string> {
	const next: Record<string, string> = {};
	for (const [key, seenAt] of Object.entries(candidates)) {
		if (!isGcCollectiblePublicObjectKey(prefix, key)) {
			reported.push(`purge_state:${key}`);
			continue;
		}
		if (candidateAgeMs(Number.MAX_SAFE_INTEGER, seenAt) === null) {
			reported.push(`purge_state_bad_ts:${key}`);
			continue;
		}
		next[key] = seenAt;
	}
	return next;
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
	const reported: string[] = [];
	const rawState = (await r2GetJson<BgmPublicGcState>(
		bucket,
		gcStateKey(userId),
	)) ?? {
		candidates: {},
	};
	const state = {
		candidates: sanitizeGcState(prefix, rawState.candidates, reported),
	};
	const nextCandidates: Record<string, string> = {};
	let scanned = 0;
	let eligible = 0;
	let deleted = 0;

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
				const classified = classifyPublicObjectForGc(prefix, segment, key);
				if (classified.kind === "skip") {
					if (rawState.candidates[key]) {
						reported.push(`purge_state:${key}`);
					}
					reported.push(`skip_shape:${key}`);
					continue;
				}

				const seenAt = state.candidates[key];
				if (!seenAt) {
					nextCandidates[key] = new Date(now).toISOString();
					const tag =
						classified.kind === "legacy_padstart_hex"
							? "orphan_padstart_hex"
							: "orphan_new";
					reported.push(`${tag}:${key}`);
					continue;
				}

				const age = candidateAgeMs(now, seenAt);
				if (age === null) {
					reported.push(`bad_ts:${key}`);
					nextCandidates[key] = new Date(now).toISOString();
					continue;
				}
				nextCandidates[key] = seenAt;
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
