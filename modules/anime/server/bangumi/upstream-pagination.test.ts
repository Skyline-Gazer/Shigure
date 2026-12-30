import { describe, expect, it, vi } from "vitest";
import {
	collectionsOffsetPastEndFromError,
	fetchBangumiCollectionsPage,
	fetchBangumiCollectionsPageWithTotal,
	isOffsetExceedsTotal400Body,
	parseBangumiCollectionsOffsetCap,
	shouldEndCollectionsPagination,
} from "./upstream";
import {
	BANGUMI_ERROR_BODY_SNIPPET_MAX,
	BangumiHttpError,
	setBangumiFetchDeps,
} from "./http";

const LIVE_BANGUMI_400_BODY = JSON.stringify({
	title: "Bad Request",
	details: { Input: "offset", Value: "570" },
	description: "offset should be less than or equal to 567",
	descriptionCN: "请求参数 offset 不合法",
	request_id: "req-abc",
});

describe("parseBangumiCollectionsOffsetCap", () => {
	it("parses live Bangumi JSON 400 description", () => {
		expect(parseBangumiCollectionsOffsetCap(LIVE_BANGUMI_400_BODY)).toBe(567);
		expect(
			parseBangumiCollectionsOffsetCap(
				"offset should be less than or equal to 30",
			),
		).toBe(30);
	});

	it("fails when bodySnippet truncates before the cap description", () => {
		const padded = JSON.stringify({
			title: "Bad Request",
			details: { filler: "x".repeat(220) },
			description: "offset should be less than or equal to 567",
		});
		const at200 = padded.slice(0, 200);
		expect(parseBangumiCollectionsOffsetCap(at200)).toBeNull();
	});

	it("parses when bodySnippet keeps 500 chars", () => {
		const padded = JSON.stringify({
			title: "Bad Request",
			details: { filler: "x".repeat(220) },
			description: "offset should be less than or equal to 567",
		});
		const snippet = padded.slice(0, BANGUMI_ERROR_BODY_SNIPPET_MAX);
		expect(parseBangumiCollectionsOffsetCap(snippet)).toBe(567);
	});
});

describe("isOffsetExceedsTotal400Body", () => {
	it("recognizes Bangumi offset cap message", () => {
		expect(isOffsetExceedsTotal400Body(LIVE_BANGUMI_400_BODY)).toBe(true);
		expect(isOffsetExceedsTotal400Body('{"error":"bad limit"}')).toBe(false);
	});
});

describe("collectionsOffsetPastEndFromError", () => {
	it("EOF when collectedCount meets parsed cap without knownTotal", () => {
		const err = new BangumiHttpError(
			400,
			LIVE_BANGUMI_400_BODY.slice(0, BANGUMI_ERROR_BODY_SNIPPET_MAX),
			"/collections",
		);
		expect(
			collectionsOffsetPastEndFromError(err, 570, { collectedCount: 567 }),
		).toEqual({ cap: 567 });
		expect(
			collectionsOffsetPastEndFromError(err, 570, { collectedCount: 10 }),
		).toBeNull();
	});

	it("does not treat vague offset 400 as EOF", () => {
		const err = new BangumiHttpError(400, "invalid offset param", "/collections");
		expect(
			collectionsOffsetPastEndFromError(err, 60, {
				collectedCount: 100,
				knownTotal: 100,
			}),
		).toBeNull();
	});

	it("allows legacy EOF when knownTotal matches collected", () => {
		const err = new BangumiHttpError(
			400,
			"offset exceeds total collection size",
			"/collections",
		);
		expect(
			collectionsOffsetPastEndFromError(err, 120, {
				collectedCount: 100,
				knownTotal: 100,
			}),
		).toEqual({ cap: 100 });
	});
});

describe("shouldEndCollectionsPagination", () => {
	it("ends on empty first page when total is zero", () => {
		expect(
			shouldEndCollectionsPagination({
				batch: [],
				limit: 30,
				offset: 0,
				total: 0,
				collectedCount: 0,
			}),
		).toBe(true);
	});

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
	it("maps Bangumi offset cap 400 to empty page when collectedCount >= cap", async () => {
		const fetchImpl = vi.fn().mockResolvedValue(
			new Response(LIVE_BANGUMI_400_BODY, { status: 400 }),
		);
		setBangumiFetchDeps({
			fetchImpl: fetchImpl as typeof fetch,
			sleep: async () => {},
			maxAttempts: 1,
		});
		const page = await fetchBangumiCollectionsPageWithTotal(
			"https://api.bgm.tv",
			"user",
			2,
			30,
			570,
			"token",
			{ collectedCount: 567 },
		);
		expect(page.data).toEqual([]);
		expect(page.total).toBe(567);
	});

	it("throws when collectedCount is below parsed cap", async () => {
		const fetchImpl = vi.fn().mockResolvedValue(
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
		await expect(
			fetchBangumiCollectionsPageWithTotal(
				"https://api.bgm.tv",
				"user",
				2,
				30,
				30,
				"token",
				{ collectedCount: 10 },
			),
		).rejects.toBeInstanceOf(BangumiHttpError);
	});

	it("maps legacy offset exceeds 400 when knownTotal aligns", async () => {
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
	it("rethrows offset 400 when collectedCount below cap", async () => {
		const fetchImpl = vi.fn().mockResolvedValue(
			new Response(
				JSON.stringify({
					description: "offset should be less than or equal to 200",
				}),
				{ status: 400 },
			),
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