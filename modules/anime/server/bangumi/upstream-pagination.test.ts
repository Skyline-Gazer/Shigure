import { describe, expect, it, vi } from "vitest";
import {
	collectionsOffsetPastEndFromError,
	fetchBangumiCollectionsPage,
	fetchBangumiCollectionsPageWithTotal,
	isOffsetExceedsTotal400Body,
	shouldEndCollectionsPagination,
} from "./upstream";
import { BangumiHttpError, setBangumiFetchDeps } from "./http";

describe("isOffsetExceedsTotal400Body", () => {
	it("requires offset and exceed/total language", () => {
		expect(isOffsetExceedsTotal400Body('{"error":"offset exceeds total"}')).toBe(
			true,
		);
		expect(isOffsetExceedsTotal400Body('{"error":"bad limit"}')).toBe(false);
	});
});

describe("collectionsOffsetPastEndFromError", () => {
	it("does not treat vague offset 400 as EOF without total context", () => {
		const err = new BangumiHttpError(400, "invalid offset param", "/collections");
		expect(
			collectionsOffsetPastEndFromError(err, 60, {
				collectedCount: 10,
				knownTotal: 100,
			}),
		).toBe(false);
	});

	it("allows EOF when offset >= known total", () => {
		const err = new BangumiHttpError(
			400,
			"offset exceeds total collection size",
			"/collections",
		);
		expect(
			collectionsOffsetPastEndFromError(err, 120, {
				collectedCount: 90,
				knownTotal: 100,
			}),
		).toBe(true);
	});
});

describe("shouldEndCollectionsPagination", () => {
	it("ends on short page without dropping items", () => {
		const batch = [{ subject_id: 1 } as never];
		expect(
			shouldEndCollectionsPagination({
				batch,
				limit: 30,
				offset: 30,
				total: 31,
				collectedCount: 30,
			}),
		).toBe(true);
	});
});

describe("fetchBangumiCollectionsPageWithTotal", () => {
	it("maps offset-past-total 400 to empty page when totals align", async () => {
		const items = Array.from({ length: 30 }, (_, i) => ({
			subject_id: i + 1,
		}));
		const fetchImpl = vi
			.fn()
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ data: items, total: 30 }), {
					status: 200,
				}),
			)
			.mockResolvedValueOnce(
				new Response("offset exceeds total", { status: 400 }),
			);
		setBangumiFetchDeps({
			fetchImpl: fetchImpl as typeof fetch,
			sleep: async () => {},
			maxAttempts: 1,
		});
		const first = await fetchBangumiCollectionsPageWithTotal(
			"https://api.bgm.tv",
			"user",
			2,
			30,
			0,
			"token",
			{ collectedCount: 0 },
		);
		expect(first.data).toHaveLength(30);
		const second = await fetchBangumiCollectionsPageWithTotal(
			"https://api.bgm.tv",
			"user",
			2,
			30,
			30,
			"token",
			{ collectedCount: 30, knownTotal: 30 },
		);
		expect(second.data).toEqual([]);
		expect(second.total).toBe(30);
	});
});

describe("fetchBangumiCollectionsPage", () => {
	it("rethrows offset 400 when totals disagree", async () => {
		const fetchImpl = vi.fn().mockResolvedValue(
			new Response("offset exceeds total", { status: 400 }),
		);
		setBangumiFetchDeps({ fetchImpl, sleep: async () => {}, maxAttempts: 1 });
		await expect(
			fetchBangumiCollectionsPage(
				"https://api.bgm.tv",
				"user",
				2,
				30,
				60,
				"token",
				{ collectedCount: 10, knownTotal: 200 },
			),
		).rejects.toBeInstanceOf(BangumiHttpError);
	});
});