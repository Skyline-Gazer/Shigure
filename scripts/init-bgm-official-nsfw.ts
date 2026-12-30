/**
 * Bootstrap Bangumi official NSFW flags into R2 (`meta/bgm/nsfw/subjects/{id}.json`).
 *
 * Usage:
 *   pnpm exec tsx scripts/init-bgm-official-nsfw.ts [--dry-run] [--limit N]
 *
 * Optional: BANGUMI_ACCESS_TOKEN — same as Worker; some R18 subjects may only
 * report nsfw:true with Bangumi account permission (anonymous often nsfw:false).
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	type BgmNsfwCacheEntry,
	bgmNsfwSubjectCacheKey,
	booleanToNsfwCacheStatus,
	isBgmNsfwCacheValid,
} from "@anime/server/bangumi/nsfw";
import manifest from "../src/constants/anime-gateway-manifest.json" with {
	type: "json",
};

const BUCKET = "anime-cache";
const DRY = process.argv.includes("--dry-run");
const LIMIT_ARG = process.argv.find((a) => a.startsWith("--limit="));
const LIMIT = LIMIT_ARG
	? Number.parseInt(LIMIT_ARG.split("=")[1] ?? "", 10)
	: undefined;
const STATE_KEY = "meta/bgm/nsfw/init_state.json";
const CONCURRENCY = 4;

type InitState = {
	phase: "collect" | "fetch";
	subjectType: number;
	offset: number;
	ids: number[];
	fetchIndex: number;
	skippedValid: number;
	fetched: number;
	written: number;
	done?: boolean;
	updatedAt?: string;
};

function objectPath(key: string): string {
	return `${BUCKET}/${key}`;
}

function wrangler(args: string[]): { ok: boolean; out: string } {
	if (DRY) return { ok: true, out: "" };
	const r = spawnSync("pnpm", ["exec", "wrangler", ...args], {
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	});
	const out = `${r.stdout ?? ""}${r.stderr ?? ""}`;
	return { ok: r.status === 0, out };
}

function r2GetJson<T>(key: string): T | null {
	const file = join(tmpdir(), `r2-${key.replace(/\//g, "_")}`);
	const g = wrangler([
		"r2",
		"object",
		"get",
		objectPath(key),
		"--remote",
		"--file",
		file,
	]);
	if (!g.ok) return null;
	try {
		return JSON.parse(readFileSync(file, "utf8")) as T;
	} catch {
		return null;
	}
}

function r2PutJson(key: string, value: unknown): boolean {
	if (DRY) return true;
	const dir = join(tmpdir(), "agw-r2-put");
	mkdirSync(dir, { recursive: true });
	const file = join(dir, "payload.json");
	writeFileSync(file, JSON.stringify(value));
	const p = wrangler([
		"r2",
		"object",
		"put",
		objectPath(key),
		"--remote",
		"--file",
		file,
		"--content-type",
		"application/json; charset=utf-8",
	]);
	if (!p.ok) {
		console.error(`R2 put failed ${key}:\n${p.out}`);
	}
	return p.ok;
}

async function fetchCollectionsPage(
	userId: string,
	subjectType: number,
	offset: number,
): Promise<{ batch: { subject_id: number }[]; total: number }> {
	const url = `https://api.bgm.tv/v0/users/${encodeURIComponent(userId)}/collections?subject_type=${subjectType}&limit=50&offset=${offset}`;
	let resp: Response | null = null;
	for (let attempt = 0; attempt < 5; attempt++) {
		resp = await fetch(url, {
			headers: {
				Accept: "application/json",
				"User-Agent": "Shigure-BGM-NSFW-Init/1.0",
			},
		});
		if (resp.ok) break;
		if (resp.status === 429 || resp.status >= 500) {
			await sleep(2000 * (attempt + 1));
			continue;
		}
		break;
	}
	if (!resp?.ok) {
		throw new Error(
			`Bangumi collections ${resp?.status ?? "?"} type=${subjectType} offset=${offset}`,
		);
	}
	const payload = (await resp.json()) as {
		data?: { subject_id: number }[];
		total?: number;
	};
	return {
		batch: payload.data ?? [],
		total: typeof payload.total === "number" ? payload.total : 0,
	};
}

function bangumiAuthHeader(): Record<string, string> {
	const token = process.env.BANGUMI_ACCESS_TOKEN?.trim();
	if (!token) return {};
	return { Authorization: `Bearer ${token}` };
}

async function fetchSubjectNsfw(
	subjectId: number,
): Promise<{ entry: BgmNsfwCacheEntry; rateLimited: boolean }> {
	const url = `https://api.bgm.tv/v0/subjects/${subjectId}`;
	const headers = {
		Accept: "application/json",
		"User-Agent": "Shigure-BGM-NSFW-Init/1.0",
		...bangumiAuthHeader(),
	};
	let resp: Response | null = null;
	for (let attempt = 0; attempt < 8; attempt++) {
		try {
			resp = await fetch(url, { headers });
			break;
		} catch (err) {
			const delay = Math.min(60_000, 2000 * 2 ** attempt);
			console.warn(
				`fetch subject ${subjectId} network error (attempt ${attempt + 1}/8), retry in ${delay}ms:`,
				err instanceof Error ? err.message : err,
			);
			await sleep(delay);
		}
	}
	if (!resp) {
		return {
			entry: {
				status: "unknown",
				updatedAt: new Date().toISOString(),
				httpStatus: 0,
			},
			rateLimited: true,
		};
	}
	if (resp.status === 429) {
		return {
			entry: {
				status: "unknown",
				updatedAt: new Date().toISOString(),
				httpStatus: 429,
			},
			rateLimited: true,
		};
	}
	if (!resp.ok) {
		return {
			entry: {
				status: "unknown",
				updatedAt: new Date().toISOString(),
				httpStatus: resp.status,
			},
			rateLimited: false,
		};
	}
	const payload = (await resp.json()) as { nsfw?: boolean };
	return {
		entry: {
			status: booleanToNsfwCacheStatus(payload.nsfw),
			updatedAt: new Date().toISOString(),
			httpStatus: resp.status,
		},
		rateLimited: false,
	};
}

function sleep(ms: number): Promise<void> {
	return new Promise((r) => setTimeout(r, ms));
}

async function main() {
	const bangumi = manifest.bangumi;
	if (!bangumi?.userId) {
		console.error("No bangumi user in anime-gateway-manifest.json");
		process.exit(1);
	}
	const userId = bangumi.userId;
	const subjectTypes = bangumi.subjectTypes ?? [1, 2, 3, 4];

	let state =
		r2GetJson<InitState>(STATE_KEY) ??
		({
			phase: "collect",
			subjectType: subjectTypes[0] ?? 2,
			offset: 0,
			ids: [],
			fetchIndex: 0,
			skippedValid: 0,
			fetched: 0,
			written: 0,
		} satisfies InitState);

	if (state.done && !process.argv.includes("--force")) {
		console.log(
			`Init already done. ids=${state.ids.length} written=${state.written} skipped=${state.skippedValid}. Use --force to restart.`,
		);
		return;
	}
	if (process.argv.includes("--force")) {
		state = {
			phase: "collect",
			subjectType: subjectTypes[0] ?? 2,
			offset: 0,
			ids: [],
			fetchIndex: 0,
			skippedValid: 0,
			fetched: 0,
			written: 0,
		};
	}

	const idSet = new Set(state.ids);

	function collectIdsFromSnapshotJson(rows: unknown[]): void {
		for (const row of rows) {
			const id = (row as { subject_id?: number }).subject_id;
			if (typeof id === "number") idSet.add(id);
		}
	}

	function readActiveSnapshotIds(userId: string, subjectType: number): number {
		const pointerKey = `meta/bgm/users/${encodeURIComponent(userId)}/subject_${subjectType}/active.json`;
		const pointer = r2GetJson<{ objectKey?: string; itemCount?: number }>(
			pointerKey,
		);
		if (!pointer?.objectKey) return 0;
		const rows = r2GetJson<unknown[]>(pointer.objectKey);
		if (!rows?.length) return 0;
		collectIdsFromSnapshotJson(rows);
		return rows.length;
	}

	if (state.phase === "collect") {
		let typeIdx = subjectTypes.indexOf(state.subjectType);
		if (typeIdx < 0) typeIdx = 0;

		for (let ti = typeIdx; ti < subjectTypes.length; ti++) {
			const subjectType = subjectTypes[ti];
			if (subjectType === undefined) continue;
			let offset = ti === typeIdx ? state.offset : 0;

			const snapCount = readActiveSnapshotIds(userId, subjectType);
			if (snapCount > 0) {
				console.log(
					`collect subject_type=${subjectType} from R2 snapshot items=${snapCount} unique_ids=${idSet.size}`,
				);
				state = {
					...state,
					subjectType: subjectTypes[ti + 1] ?? subjectType,
					offset: 0,
					ids: [...idSet],
					updatedAt: new Date().toISOString(),
				};
				r2PutJson(STATE_KEY, state);
				if (ti === subjectTypes.length - 1) state.phase = "fetch";
				if (LIMIT !== undefined && idSet.size >= LIMIT) {
					state.phase = "fetch";
					state.ids = [...idSet].slice(0, LIMIT);
					break;
				}
				continue;
			}

			while (true) {
				const { batch, total } = await fetchCollectionsPage(
					userId,
					subjectType,
					offset,
				);
				for (const row of batch) {
					idSet.add(row.subject_id);
				}
				offset += 50;
				const done =
					batch.length === 0 ||
					batch.length < 50 ||
					(total > 0 && offset >= total);

				state = {
					...state,
					phase: done && ti === subjectTypes.length - 1 ? "fetch" : "collect",
					subjectType: done
						? (subjectTypes[ti + 1] ?? subjectType)
						: subjectType,
					offset: done ? 0 : offset,
					ids: [...idSet],
					updatedAt: new Date().toISOString(),
				};
				console.log(
					`collect subject_type=${subjectType} offset=${offset} unique_ids=${idSet.size}`,
				);
				r2PutJson(STATE_KEY, state);

				if (LIMIT !== undefined && idSet.size >= LIMIT) {
					state.phase = "fetch";
					state.ids = [...idSet].slice(0, LIMIT);
					break;
				}

				if (done) break;
				await sleep(100);
			}
			if (LIMIT !== undefined && idSet.size >= LIMIT) break;
			if (ti === subjectTypes.length - 1) {
				state.phase = "fetch";
				state.ids = [...idSet];
			}
		}
	}

	const ids = LIMIT !== undefined ? state.ids.slice(0, LIMIT) : state.ids;
	let idx = state.fetchIndex;

	while (idx < ids.length) {
		const slice = ids.slice(idx, idx + CONCURRENCY);
		const work = await Promise.all(
			slice.map(async (id) => {
				const cacheKey = bgmNsfwSubjectCacheKey(id);
				const existing = r2GetJson<BgmNsfwCacheEntry>(cacheKey);
				if (isBgmNsfwCacheValid(existing)) {
					return { id, skipped: true, written: false, rateLimited: false };
				}
				const { entry, rateLimited } = await fetchSubjectNsfw(id);
				if (rateLimited) {
					return { id, skipped: false, written: false, rateLimited: true };
				}
				const ok = r2PutJson(cacheKey, entry);
				return {
					id,
					skipped: false,
					written: ok,
					rateLimited: false,
					status: entry.status,
				};
			}),
		);

		if (work.some((w) => w.rateLimited)) {
			console.warn("Rate limited (429); backing off 60s");
			await sleep(60_000);
			continue;
		}

		await sleep(200);

		for (const row of work) {
			idx += 1;
			if (row.skipped) state.skippedValid += 1;
			else {
				state.fetched += 1;
				if (row.written) state.written += 1;
			}
		}
		state.fetchIndex = idx;
		state.updatedAt = new Date().toISOString();
		r2PutJson(STATE_KEY, state);

		console.log(
			`fetch progress ${idx}/${ids.length} fetched=${state.fetched} written=${state.written} skipped_valid=${state.skippedValid}`,
		);

		if (LIMIT !== undefined && idx >= LIMIT) break;
		await sleep(120);
	}

	const complete = idx >= ids.length;
	if (complete) {
		state.done = true;
		r2PutJson(STATE_KEY, state);
	}

	console.log(
		`Complete unique_ids=${ids.length} fetched=${state.fetched} written=${state.written} skipped_valid=${state.skippedValid}${DRY ? " (dry-run)" : ""}${complete ? "" : " (paused — re-run to resume)"}`,
	);
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
