import { afterEach, describe, expect, it, vi } from "vitest";
import {
	BangumiHttpError,
	bangumiFetch,
	bangumiFetchJson,
	bangumiFetchRaw,
	isRetryableHttpStatus,
	isRetryableNetworkError,
	resetBangumiFetchDeps,
	setBangumiFetchDeps,
} from "./http";

afterEach(() => {
	resetBangumiFetchDeps();
	vi.unstubAllGlobals();
});

function mockResponse(body: string, status = 200, headers?: HeadersInit): Response {
	return new Response(body, { status, headers });
}

describe("isRetryableNetworkError", () => {
	it("treats fetch failed and AbortError as retryable", () => {
		expect(isRetryableNetworkError(new TypeError("fetch failed"))).toBe(true);
		expect(isRetryableNetworkError(new DOMException("timeout", "AbortError"))).toBe(
			true,
		);
		const timeoutErr = new Error("The operation was aborted due to timeout");
		timeoutErr.name = "TimeoutError";
		expect(isRetryableNetworkError(timeoutErr)).toBe(true);
		expect(
			isRetryableNetworkError(
				Object.assign(new Error("x"), { cause: { code: "ECONNRESET" } }),
			),
		).toBe(true);
	});
});

describe("bangumiFetch retries", () => {
	it("retries TimeoutError then succeeds", async () => {
		const timeoutErr = new Error("The operation was aborted due to timeout");
		timeoutErr.name = "TimeoutError";
		const fetchImpl = vi
			.fn()
			.mockRejectedValueOnce(timeoutErr)
			.mockResolvedValueOnce(mockResponse('{"ok":true}'));
		setBangumiFetchDeps({
			fetchImpl,
			sleep: async () => {},
			maxAttempts: 4,
		});
		await bangumiFetchJson("https://api.bgm.tv/v0/me", {}, { phase: "test" });
		expect(fetchImpl).toHaveBeenCalledTimes(2);
	});

	it("succeeds after transient network throw", async () => {
		const fetchImpl = vi
			.fn()
			.mockRejectedValueOnce(new TypeError("fetch failed"))
			.mockResolvedValueOnce(mockResponse('{"ok":true}'));
		setBangumiFetchDeps({
			fetchImpl,
			sleep: async () => {},
			maxAttempts: 4,
		});
		const { bodyText } = await bangumiFetch(
			"https://api.bgm.tv/v0/me",
			{},
			{ phase: "test" },
		);
		expect(bodyText).toBe('{"ok":true}');
		expect(fetchImpl).toHaveBeenCalledTimes(2);
	});

	it("honors Retry-After on 429 then succeeds", async () => {
		const sleeps: number[] = [];
		const fetchImpl = vi
			.fn()
			.mockResolvedValueOnce(
				mockResponse("slow", 429, { "Retry-After": "2" }),
			)
			.mockResolvedValueOnce(mockResponse('{"ok":1}'));
		setBangumiFetchDeps({
			fetchImpl,
			sleep: async (ms) => {
				sleeps.push(ms);
			},
		});
		await bangumiFetchJson("https://api.bgm.tv/v0/me", {}, { phase: "test" });
		expect(sleeps[0]).toBe(2000);
		expect(fetchImpl).toHaveBeenCalledTimes(2);
	});

	it("retries 5xx then succeeds", async () => {
		const fetchImpl = vi
			.fn()
			.mockResolvedValueOnce(mockResponse("err", 503))
			.mockResolvedValueOnce(mockResponse('{"data":[]}'));
		setBangumiFetchDeps({
			fetchImpl,
			sleep: async () => {},
		});
		const data = await bangumiFetchJson<{ data: unknown[] }>(
			"https://api.bgm.tv/v0/users/u/collections",
			{},
			{ phase: "test" },
		);
		expect(data.data).toEqual([]);
		expect(fetchImpl).toHaveBeenCalledTimes(2);
	});

	it("does not retry 401", async () => {
		const fetchImpl = vi
			.fn()
			.mockResolvedValue(mockResponse("nope", 401));
		setBangumiFetchDeps({ fetchImpl, sleep: async () => {} });
		await expect(
			bangumiFetch("https://api.bgm.tv/v0/me", {}, { phase: "test" }),
		).rejects.toBeInstanceOf(BangumiHttpError);
		expect(fetchImpl).toHaveBeenCalledTimes(1);
	});

	it("throws after retries exhausted", async () => {
		const fetchImpl = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
		setBangumiFetchDeps({
			fetchImpl,
			sleep: async () => {},
			maxAttempts: 3,
		});
		await expect(
			bangumiFetch("https://api.bgm.tv/v0/me", {}, { phase: "test" }),
		).rejects.toThrow("fetch failed");
		expect(fetchImpl).toHaveBeenCalledTimes(3);
	});
});

describe("bangumiFetchRaw", () => {
	it("returns 302 with Location instead of throwing", async () => {
		const fetchImpl = vi.fn().mockResolvedValue(
			new Response(null, {
				status: 302,
				headers: { Location: "https://lain.bgm.tv/pic/cover/m/x.jpg" },
			}),
		);
		setBangumiFetchDeps({
			fetchImpl: fetchImpl as typeof fetch,
			sleep: async () => {},
			maxAttempts: 1,
		});
		const resp = await bangumiFetchRaw(
			"https://lain.bgm.tv/pic/cover/m/y.jpg",
			{ redirect: "manual", headers: { Accept: "image/*" } },
			{ phase: "image_download" },
		);
		expect(resp.status).toBe(302);
		expect(resp.headers.get("Location")).toContain("x.jpg");
		expect(fetchImpl).toHaveBeenCalledTimes(1);
		const init = fetchImpl.mock.calls[0]?.[1] as RequestInit;
		expect((init.headers as Record<string, string>).Accept).toBe("image/*");
	});
});

describe("isRetryableHttpStatus", () => {
	it("includes 408, 429, and 5xx only", () => {
		expect(isRetryableHttpStatus(408)).toBe(true);
		expect(isRetryableHttpStatus(429)).toBe(true);
		expect(isRetryableHttpStatus(500)).toBe(true);
		expect(isRetryableHttpStatus(400)).toBe(false);
	});
});