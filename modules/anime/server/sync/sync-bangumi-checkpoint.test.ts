import { describe, expect, it, vi } from "vitest";
import {
	bgmActivePointerKey,
	publishSnapshot,
	readActiveSnapshot,
	readSyncCursor,
	r2PutJson,
	writeSyncCursor,
} from "../r2-store";
import { runSyncInner, syncBangumiIncremental } from "./run";
import type { AgwManifest } from "@anime/types";
import { setBangumiFetchDeps } from "../bangumi/http";

function mockBucket() {
	const data = new Map<string, string>();
	const bucket = {
		get: async (key: string) =>
			data.has(key) ? new Response(data.get(key)) : null,
		head: async (key: string) => (data.has(key) ? {} : null),
		put: async (key: string, value: string | ArrayBuffer) => {
			if (typeof value === "string") data.set(key, value);
			else data.set(key, new TextDecoder().decode(value));
		},
		delete: async (key: string) => {
			data.delete(key);
		},
	} as unknown as R2Bucket;
	return { bucket, data };
}

const manifest: AgwManifest = {
	version: 1,
	gatewayEnabled: true,
	syncIntervalHours: 24,
	bangumi: { userId: "tester", subjectTypes: [2] },
};

const manifestTwoTypes: AgwManifest = {
	...manifest,
	bangumi: { userId: "tester", subjectTypes: [1, 2] },
};

const manifestThreeTypes: AgwManifest = {
	...manifest,
	bangumi: { userId: "tester", subjectTypes: [1, 2, 3] },
};

function partialKeyFor(userId: string, subjectType: number): string {
	return `bgm/snapshots/${encodeURIComponent(userId)}/subject_${subjectType}/partial.json`;
}

async function seedCompleteSnapshot(
	bucket: R2Bucket,
	userId: string,
	subjectType: number,
	items: { subject_id: number; type: number; subject: { name: string } }[],
): Promise<void> {
	await publishSnapshot(
		bucket,
		bgmActivePointerKey(userId, subjectType),
		partialKeyFor(userId, subjectType),
		items,
		items.length,
	);
}

function collectionPage(offset: number, count: number, total: number) {
	const items = Array.from({ length: count }, (_, i) => ({
		subject_id: offset + i + 1,
		type: 2,
		subject: { name: `s${offset + i + 1}` },
	}));
	return JSON.stringify({ data: items, total });
}

describe("syncBangumiIncremental empty subject types", () => {
	it("publishes empty type 1 (total 0) and completes type 2", async () => {
		const fetchImpl = vi.fn(async (input: RequestInfo) => {
			const u = new URL(typeof input === "string" ? input : input.toString());
			const subjectType = Number(u.searchParams.get("subject_type"));
			const offset = Number(u.searchParams.get("offset") || "0");
			if (subjectType === 1) {
				return new Response(JSON.stringify({ data: [], total: 0 }), {
					status: 200,
				});
			}
			if (subjectType === 2 && offset === 0) {
				const items = [{ subject_id: 42, type: 2, subject: { name: "x" } }];
				return new Response(
					JSON.stringify({ data: items, total: 1 }),
					{ status: 200 },
				);
			}
			throw new Error(`unexpected subject_type=${subjectType} offset=${offset}`);
		});
		setBangumiFetchDeps({
			fetchImpl: fetchImpl as typeof fetch,
			sleep: async () => {},
			maxAttempts: 1,
		});
		const { bucket } = mockBucket();
		const env = { BANGUMI_ACCESS_TOKEN: "t" } as import("@anime/types").AgwBindings;
		const result = await syncBangumiIncremental(
			bucket,
			env,
			manifestTwoTypes,
			5,
		);
		expect(result.cursor).toBeUndefined();
		const emptySnap = await readActiveSnapshot<unknown[]>(
			bucket,
			bgmActivePointerKey("tester", 1),
		);
		expect(emptySnap?.data).toEqual([]);
		expect(emptySnap?.pointer.itemCount).toBe(0);
		const animeSnap = await readActiveSnapshot<{ subject_id: number }[]>(
			bucket,
			bgmActivePointerKey("tester", 2),
		);
		expect(animeSnap?.data).toHaveLength(1);
		expect(animeSnap?.data?.[0]?.subject_id).toBe(42);
	});
});

describe("syncBangumiIncremental offset-past-total 400", () => {
	it("publishes full snapshot when next offset hits Bangumi 400 EOF", async () => {
		const items30 = Array.from({ length: 30 }, (_, i) => ({
			subject_id: i + 1,
			type: 2,
			subject: { name: `s${i + 1}` },
		}));
		const fetchImpl = vi.fn(async (input: RequestInfo) => {
			const u = new URL(typeof input === "string" ? input : input.toString());
			const offset = Number(u.searchParams.get("offset") || "0");
			if (offset === 0) {
				return new Response(
					JSON.stringify({ data: items30, total: 30 }),
					{ status: 200 },
				);
			}
			if (offset === 30) {
				return new Response(
					JSON.stringify({
						description: "offset should be less than or equal to 30",
					}),
					{ status: 400 },
				);
			}
			throw new Error(`unexpected offset ${offset}`);
		});
		setBangumiFetchDeps({
			fetchImpl: fetchImpl as typeof fetch,
			sleep: async () => {},
			maxAttempts: 1,
		});
		const { bucket } = mockBucket();
		const env = { BANGUMI_ACCESS_TOKEN: "t" } as import("@anime/types").AgwBindings;
		const result = await syncBangumiIncremental(bucket, env, manifest, 5);
		expect(result.cursor).toBeUndefined();
		const snap = await readActiveSnapshot<{ subject_id: number }[]>(
			bucket,
			bgmActivePointerKey("tester", 2),
		);
		expect(snap?.data).toHaveLength(30);
		expect(snap?.pointer.itemCount).toBe(30);
	});

	it("resume: partial with cap items, no knownTotal, Bangumi cap 400 succeeds", async () => {
		const { bucket } = mockBucket();
		const partialKey = "bgm/snapshots/tester/subject_2/partial.json";
		const items30 = Array.from({ length: 30 }, (_, i) => ({
			subject_id: i + 1,
			type: 2,
			subject: { name: `s${i + 1}` },
		}));
		await r2PutJson(bucket, partialKey, items30);
		const cursor = {
			provider: "bgm" as const,
			phase: "fetch" as const,
			subjectType: 2,
			offset: 30,
			partialObjectKey: partialKey,
			budgetRemaining: 5,
		};
		await writeSyncCursor(bucket, cursor);
		const fetchImpl = vi.fn(async (input: RequestInfo) => {
			const u = new URL(typeof input === "string" ? input : input.toString());
			const offset = Number(u.searchParams.get("offset") || "0");
			if (offset === 30) {
				return new Response(
					JSON.stringify({
						description: "offset should be less than or equal to 30",
					}),
					{ status: 400 },
				);
			}
			throw new Error(`unexpected offset ${offset}`);
		});
		setBangumiFetchDeps({
			fetchImpl: fetchImpl as typeof fetch,
			sleep: async () => {},
			maxAttempts: 1,
		});
		const env = { BANGUMI_ACCESS_TOKEN: "t" } as import("@anime/types").AgwBindings;
		const result = await syncBangumiIncremental(
			bucket,
			env,
			manifest,
			5,
			cursor,
		);
		expect(result.cursor).toBeUndefined();
		expect(fetchImpl).toHaveBeenCalledTimes(1);
		const snap = await readActiveSnapshot<{ subject_id: number }[]>(
			bucket,
			bgmActivePointerKey("tester", 2),
		);
		expect(snap?.data).toHaveLength(30);
	});

	it("resume: collectedCount below cap on same 400 throws", async () => {
		const { bucket } = mockBucket();
		const partialKey = "bgm/snapshots/tester/subject_2/partial.json";
		const items10 = Array.from({ length: 10 }, (_, i) => ({
			subject_id: i + 1,
			type: 2,
			subject: { name: `s${i + 1}` },
		}));
		await r2PutJson(bucket, partialKey, items10);
		const cursor = {
			provider: "bgm" as const,
			phase: "fetch" as const,
			subjectType: 2,
			offset: 30,
			partialObjectKey: partialKey,
			budgetRemaining: 5,
		};
		await writeSyncCursor(bucket, cursor);
		const fetchImpl = vi.fn(async () =>
			new Response(
				JSON.stringify({
					description: "offset should be less than or equal to 30",
				}),
				{ status: 400 },
			),
		);
		setBangumiFetchDeps({
			fetchImpl: fetchImpl as typeof fetch,
			sleep: async () => {},
			maxAttempts: 1,
		});
		const env = { BANGUMI_ACCESS_TOKEN: "t" } as import("@anime/types").AgwBindings;
		await expect(
			syncBangumiIncremental(bucket, env, manifest, 5, cursor),
		).rejects.toBeInstanceOf(Error);
		const still = await readSyncCursor(bucket);
		expect(still?.offset).toBe(30);
	});
});

describe("syncBangumiIncremental checkpoint", () => {
	it("resumes from cursor/partial without re-fetching completed offsets", async () => {
		const offsets: number[] = [];
		const fetchImpl = vi.fn(async (input: RequestInfo) => {
			const u = new URL(typeof input === "string" ? input : input.toString());
			const offset = Number(u.searchParams.get("offset") || "0");
			offsets.push(offset);
			if (offset === 0) {
				return new Response(collectionPage(0, 30, 45), { status: 200 });
			}
			if (offset === 30) {
				throw new TypeError("fetch failed");
			}
			return new Response(collectionPage(offset, 15, 45), { status: 200 });
		});
		setBangumiFetchDeps({
			fetchImpl: fetchImpl as typeof fetch,
			sleep: async () => {},
			maxAttempts: 1,
		});

		const { bucket, data } = mockBucket();
		const env = { BANGUMI_ACCESS_TOKEN: "t" } as import("@anime/types").AgwBindings;

		await expect(
			syncBangumiIncremental(bucket, env, manifest, 5),
		).rejects.toThrow("fetch failed");

		expect(offsets).toEqual([0, 30]);
		const cursor = await readSyncCursor(bucket);
		expect(cursor?.offset).toBe(30);
		expect(cursor?.subjectType).toBe(2);
		const partialKey = cursor?.partialObjectKey!;
		expect(JSON.parse(data.get(partialKey)!).length).toBe(30);

		offsets.length = 0;
		const fetchImpl2 = vi.fn(async (input: RequestInfo) => {
			const u = new URL(typeof input === "string" ? input : input.toString());
			const offset = Number(u.searchParams.get("offset") || "0");
			offsets.push(offset);
			if (offset === 30) {
				return new Response(collectionPage(30, 15, 45), { status: 200 });
			}
			throw new Error(`unexpected offset ${offset}`);
		});
		setBangumiFetchDeps({
			fetchImpl: fetchImpl2 as typeof fetch,
			sleep: async () => {},
		});

		const second = await syncBangumiIncremental(
			bucket,
			env,
			manifest,
			5,
			cursor ?? undefined,
		);
		expect(offsets).toEqual([30]);
		expect(second.cursor).toBeUndefined();
		const pointer = await bucket.get(bgmActivePointerKey("tester", 2));
		expect(pointer).not.toBeNull();
	});
});

describe("syncBangumiIncremental skip complete types", () => {
	it("does not re-fetch types with complete snapshots when cursor is stale", async () => {
		const { bucket } = mockBucket();
		const userId = "tester";
		await seedCompleteSnapshot(bucket, userId, 1, []);
		const animeItems = Array.from({ length: 5 }, (_, i) => ({
			subject_id: i + 1,
			type: 2,
			subject: { name: `a${i + 1}` },
		}));
		await seedCompleteSnapshot(bucket, userId, 2, animeItems);

		await writeSyncCursor(bucket, {
			provider: "bgm",
			phase: "fetch",
			subjectType: 1,
			offset: 0,
			partialObjectKey: partialKeyFor(userId, 1),
			budgetRemaining: 20,
		});

		const subjectTypes: number[] = [];
		setBangumiFetchDeps({
			fetchImpl: vi.fn(async (input: RequestInfo) => {
				const u = new URL(typeof input === "string" ? input : input.toString());
				if (!u.pathname.includes("/collections")) {
					throw new Error(`unexpected url ${u.pathname}`);
				}
				subjectTypes.push(Number(u.searchParams.get("subject_type")));
				return new Response(JSON.stringify({ data: [], total: 0 }), {
					status: 200,
				});
			}) as typeof fetch,
			sleep: async () => {},
			maxAttempts: 1,
		});

		const env = { BANGUMI_ACCESS_TOKEN: "t" } as import("@anime/types").AgwBindings;
		await syncBangumiIncremental(bucket, env, manifestThreeTypes, 5);
		expect(subjectTypes).toEqual([3]);
	});

	it("runSyncInner catch keeps cursor from failed page, not stale entry cursor", async () => {
		const { bucket } = mockBucket();
		const userId = "tester";
		await seedCompleteSnapshot(bucket, userId, 1, []);
		await seedCompleteSnapshot(
			bucket,
			userId,
			2,
			[{ subject_id: 1, type: 2, subject: { name: "x" } }],
		);
		await writeSyncCursor(bucket, {
			provider: "bgm",
			phase: "fetch",
			subjectType: 1,
			offset: 0,
			partialObjectKey: partialKeyFor(userId, 1),
			budgetRemaining: 50,
		});

		const timeoutErr = new Error("The operation was aborted due to timeout");
		timeoutErr.name = "TimeoutError";
		setBangumiFetchDeps({
			fetchImpl: vi.fn(async (input: RequestInfo) => {
				const u = new URL(typeof input === "string" ? input : input.toString());
				const subjectType = Number(u.searchParams.get("subject_type"));
				if (subjectType === 3) throw timeoutErr;
				return new Response(JSON.stringify({ data: [], total: 0 }), {
					status: 200,
				});
			}) as typeof fetch,
			sleep: async () => {},
			maxAttempts: 1,
		});

		const env = { BANGUMI_ACCESS_TOKEN: "t" } as import("@anime/types").AgwBindings;
		await expect(
			runSyncInner(bucket, env, manifestThreeTypes, 50),
		).rejects.toThrow("timeout");

		const onDisk = await readSyncCursor(bucket);
		expect(onDisk?.subjectType).toBe(3);
		expect(onDisk?.offset).toBe(0);
	});
});