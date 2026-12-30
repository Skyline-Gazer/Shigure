import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgwManifest } from "@anime/types";
import { META_PREFIX } from "../r2-store";
import { resetBangumiFetchDeps, setBangumiFetchDeps } from "../bangumi/http";
import { drainBangumiStubBackfill } from "./run";
import { syncBangumiIncremental } from "./run";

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
	bangumi: { userId: "821993", subjectTypes: [2] },
};

const stubKey = `${META_PREFIX}bgm/users/821993/subject_2/stub_backfill.json`;

afterEach(() => {
	resetBangumiFetchDeps();
	vi.unstubAllGlobals();
});

describe("drainBangumiStubBackfill without snapshot", () => {
	it("does not fetch collections at stale offset; collection sync starts at 0", async () => {
		const { bucket, data } = mockBucket();
		data.set(stubKey, JSON.stringify({ offset: 570, done: true }));

		const collectionsFetch = vi.fn();
		setBangumiFetchDeps({
			fetchImpl: collectionsFetch as typeof fetch,
			sleep: async () => {},
		});

		const env = { BANGUMI_ACCESS_TOKEN: "t" } as import("@anime/types").AgwBindings;
		const remaining = await drainBangumiStubBackfill(bucket, env, manifest, 18);
		expect(remaining).toBe(18);
		expect(collectionsFetch).not.toHaveBeenCalled();
		expect(data.has(stubKey)).toBe(false);

		const offsets: number[] = [];
		setBangumiFetchDeps({
			fetchImpl: vi.fn(async (input: RequestInfo) => {
				const u = new URL(typeof input === "string" ? input : input.toString());
				if (!u.pathname.includes("/collections")) {
					throw new Error(`unexpected ${u.pathname}`);
				}
				const offset = Number(u.searchParams.get("offset") || "0");
				offsets.push(offset);
				return new Response(
					JSON.stringify({
						data: [{ subject_id: 1, type: 2, subject: { name: "a" } }],
						total: 1,
					}),
					{ status: 200 },
				);
			}) as typeof fetch,
			sleep: async () => {},
			maxAttempts: 1,
		});

		await syncBangumiIncremental(bucket, env, manifest, 3);
		expect(offsets).toEqual([0]);
	});
});