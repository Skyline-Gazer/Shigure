import { afterEach, describe, expect, it, vi } from "vitest";
import { resetBangumiFetchDeps, setBangumiFetchDeps } from "./http";
import {
	bgmNsfwSubjectCacheKey,
	isBgmNsfwCacheValid,
	readBgmNsfwCache,
	refreshBgmNsfwPortableComplete,
} from "./nsfw";

afterEach(() => {
	resetBangumiFetchDeps();
	vi.unstubAllGlobals();
});

function mockBucket() {
	const data = new Map<string, string>();
	return {
		bucket: {
			get: async (key: string) =>
				data.has(key) ? new Response(data.get(key)) : null,
			put: async (key: string, value: string | ArrayBuffer) => {
				if (typeof value === "string") data.set(key, value);
			},
		} as unknown as R2Bucket,
		data,
	};
}

describe("refreshBgmNsfwPortableComplete", () => {
	it("fetches more than NSFW_SYNC_BUDGET_SLICE when many ids need cache", async () => {
		const { bucket } = mockBucket();
		const ids = Array.from({ length: 12 }, (_, i) => i + 1);
		const detailCalls: number[] = [];

		setBangumiFetchDeps({
			fetchImpl: vi.fn(async (input: RequestInfo) => {
				const u = new URL(typeof input === "string" ? input : input.toString());
				const m = u.pathname.match(/\/subjects\/(\d+)$/);
				if (m) detailCalls.push(Number(m[1]));
				return new Response(JSON.stringify({ nsfw: false }), { status: 200 });
			}) as typeof fetch,
			sleep: async () => {},
		});

		const result = await refreshBgmNsfwPortableComplete(
			bucket,
			"https://api.bgm.tv",
			ids,
			"token",
			{ delayMs: 0 },
		);

		expect(result.detailRequests).toBe(12);
		expect(result.detailRequests).toBeGreaterThan(5);
		expect(result.remainingUnknown).toBe(0);
		expect(detailCalls.sort((a, b) => a - b)).toEqual(ids);

		for (const id of ids) {
			const entry = await readBgmNsfwCache(bucket, id);
			expect(isBgmNsfwCacheValid(entry)).toBe(true);
			expect(entry?.status).toBe("false");
		}
	});

	it("skips ids with valid cache", async () => {
		const { bucket, data } = mockBucket();
		const cachedId = 99;
		data.set(
			bgmNsfwSubjectCacheKey(cachedId),
			JSON.stringify({
				status: "false",
				updatedAt: new Date().toISOString(),
			}),
		);
		let fetchCount = 0;
		setBangumiFetchDeps({
			fetchImpl: vi.fn(async () => {
				fetchCount += 1;
				return new Response(JSON.stringify({ nsfw: true }), { status: 200 });
			}) as typeof fetch,
			sleep: async () => {},
		});

		await refreshBgmNsfwPortableComplete(
			bucket,
			"https://api.bgm.tv",
			[cachedId, 100],
			"token",
			{ delayMs: 0 },
		);
		expect(fetchCount).toBe(1);
	});
});