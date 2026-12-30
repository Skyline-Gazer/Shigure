import { describe, expect, it, vi } from "vitest";
import {
	bgmActivePointerKey,
	readActiveSnapshot,
	readSyncCursor,
} from "../r2-store";
import { syncBangumiIncremental } from "./run";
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

function collectionPage(offset: number, count: number, total: number) {
	const items = Array.from({ length: count }, (_, i) => ({
		subject_id: offset + i + 1,
		type: 2,
		subject: { name: `s${offset + i + 1}` },
	}));
	return JSON.stringify({ data: items, total });
}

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
				return new Response("offset exceeds total", { status: 400 });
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