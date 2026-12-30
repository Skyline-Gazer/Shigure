import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWithOneRetry, isRetriableHttpStatus } from "./network-fetch";

describe("network-fetch", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("classifies retriable HTTP statuses", () => {
		expect(isRetriableHttpStatus(500)).toBe(true);
		expect(isRetriableHttpStatus(429)).toBe(true);
		expect(isRetriableHttpStatus(404)).toBe(false);
	});

	it("retries once after a network error", async () => {
		const fetchMock = vi
			.fn()
			.mockRejectedValueOnce(new TypeError("network"))
			.mockResolvedValueOnce(new Response("ok", { status: 200 }));
		vi.stubGlobal("fetch", fetchMock);

		const response = await fetchWithOneRetry("/x");
		expect(response.status).toBe(200);
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it("retries once after retriable HTTP status", async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(new Response("err", { status: 502 }))
			.mockResolvedValueOnce(new Response("ok", { status: 200 }));
		vi.stubGlobal("fetch", fetchMock);

		const response = await fetchWithOneRetry("/x");
		expect(response.status).toBe(200);
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it("does not retry after abort", async () => {
		const controller = new AbortController();
		controller.abort();
		const fetchMock = vi
			.fn()
			.mockRejectedValue(new DOMException("Aborted", "AbortError"));
		vi.stubGlobal("fetch", fetchMock);

		await expect(
			fetchWithOneRetry("/x", { signal: controller.signal }),
		).rejects.toMatchObject({ name: "AbortError" });
		expect(fetchMock).not.toHaveBeenCalled();
	});
});
