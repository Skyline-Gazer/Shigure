/**
 * One-shot (or resumable) BGM image index backfill into production R2.
 * Uses public Bangumi API + wrangler R2 (OAuth). No Worker secrets required.
 *
 * Usage: pnpm exec tsx scripts/backfill-bgm-r2-image-indexes.ts [--dry-run]
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import manifest from "../src/constants/anime-gateway-manifest.json" with {
	type: "json",
};

const BUCKET = "anime-cache";
const DRY = process.argv.includes("--dry-run");
const STATE_KEY = "meta/bgm/backfill/image_index_state.json";
const SOURCES_KEY = "meta/bgm/image_sources.json";

function imageIdFromUrl(url: string): string {
	return createHash("sha256").update(url).digest("hex");
}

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

type IndexEntry = {
	sourceUrl: string;
	objectKey: string;
	contentType: string;
};

async function fetchPage(
	userId: string,
	subjectType: number,
	offset: number,
): Promise<{ batch: unknown[]; total: number }> {
	const url = `https://api.bgm.tv/v0/users/${encodeURIComponent(userId)}/collections?subject_type=${subjectType}&limit=50&offset=${offset}`;
	const resp = await fetch(url, {
		headers: {
			Accept: "application/json",
			"User-Agent": "Shigure-AGW-Backfill/1.0",
		},
	});
	if (!resp.ok) {
		throw new Error(`Bangumi ${resp.status} offset=${offset}`);
	}
	const payload = (await resp.json()) as {
		data?: unknown[];
		total?: number;
	};
	return {
		batch: payload.data ?? [],
		total: typeof payload.total === "number" ? payload.total : 0,
	};
}

function collectImageUrls(batch: unknown[]): string[] {
	const urls: string[] = [];
	for (const row of batch) {
		const item = row as {
			subject?: { images?: Record<string, string | undefined> };
		};
		const imgs = item.subject?.images;
		if (!imgs) continue;
		for (const url of Object.values(imgs)) {
			if (
				url?.startsWith("https://lain.bgm.tv") ||
				url?.startsWith("https://bgm.tv")
			) {
				urls.push(url);
			}
		}
	}
	return urls;
}

async function main() {
	const bangumi = manifest.bangumi;
	if (!bangumi?.userId) {
		console.error("No bangumi user in anime-gateway-manifest.json");
		process.exit(1);
	}
	const userId = bangumi.userId;
	const subjectTypes = bangumi.subjectTypes ?? [1, 2, 3, 4];

	let state = r2GetJson<{
		subjectType: number;
		offset: number;
		written: number;
		done?: boolean;
	}>(STATE_KEY) ?? { subjectType: subjectTypes[0], offset: 0, written: 0 };

	if (state.done) {
		console.log("Backfill state marked done; pass --force to restart.");
		if (!process.argv.includes("--force")) return;
		state = { subjectType: subjectTypes[0], offset: 0, written: 0 };
	}

	const sourceMap: Record<string, string> =
		r2GetJson<Record<string, string>>(SOURCES_KEY) ?? {};
	let written = state.written;
	let stIdx = subjectTypes.indexOf(
		state.subjectType as (typeof subjectTypes)[number],
	);
	if (stIdx < 0) stIdx = 0;

	for (let ti = stIdx; ti < subjectTypes.length; ti++) {
		const subjectType = subjectTypes[ti]!;
		let offset = ti === stIdx ? state.offset : 0;

		while (true) {
			const { batch, total } = await fetchPage(userId, subjectType, offset);
			const urls = [...new Set(collectImageUrls(batch))];
			for (const sourceUrl of urls) {
				const imageId = imageIdFromUrl(sourceUrl);
				sourceMap[imageId] = sourceUrl;
			}

			const putIndexes = async () => {
				let pageWritten = 0;
				const chunk = 8;
				for (let i = 0; i < urls.length; i += chunk) {
					const slice = urls.slice(i, i + chunk);
					await Promise.all(
						slice.map((sourceUrl) => {
							const imageId = imageIdFromUrl(sourceUrl);
							const indexKey = `meta/bgm/images/${imageId}.json`;
							const entry: IndexEntry = {
								sourceUrl,
								objectKey: "",
								contentType: "image/jpeg",
							};
							if (DRY) {
								pageWritten += 1;
								return Promise.resolve();
							}
							const ok = r2PutJson(indexKey, entry);
							if (ok) pageWritten += 1;
							return Promise.resolve();
						}),
					);
				}
				return pageWritten;
			};
			written += await putIndexes();

			offset += 50;
			const done =
				batch.length === 0 ||
				batch.length < 50 ||
				(total > 0 && offset >= total);

			console.log(
				`subject_type=${subjectType} offset=${offset} batch=${batch.length} total=${total} map_size=${Object.keys(sourceMap).length} indexes_written=${written}`,
			);

			if (!DRY) {
				r2PutJson(SOURCES_KEY, sourceMap);
				r2PutJson(STATE_KEY, {
					subjectType,
					offset,
					written,
					done,
					updatedAt: new Date().toISOString(),
				});
			}

			if (done) break;
			await new Promise((r) => setTimeout(r, 150));
		}
	}

	if (!DRY) {
		r2PutJson(SOURCES_KEY, sourceMap);
		r2PutJson(STATE_KEY, {
			subjectType: subjectTypes[subjectTypes.length - 1],
			offset: 0,
			written,
			done: true,
			updatedAt: new Date().toISOString(),
		});
	}
	console.log(
		`Complete. map=${Object.keys(sourceMap).length} index_puts=${written}${DRY ? " (dry-run)" : ""}`,
	);
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
