import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWithDedup } from "./fetch-dedup";

describe("fetchWithDedup", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it("dedupes concurrent requests to the same URL", async () => {
		const fetchMock = vi.fn().mockResolvedValue({
			ok: true,
			json: () => Promise.resolve({ ok: true }),
		});
		vi.stubGlobal("fetch", fetchMock);

		const [a, b] = await Promise.all([
			fetchWithDedup<{ ok: boolean }>("/api/test.json"),
			fetchWithDedup<{ ok: boolean }>("/api/test.json"),
		]);

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(a).toEqual({ ok: true });
		expect(b).toEqual({ ok: true });
	});

	it("does not emit unhandledrejection when the fetch fails", async () => {
		const rejections: unknown[] = [];
		const onRejection = (reason: unknown) => {
			rejections.push(reason);
		};
		process.on("unhandledRejection", onRejection);

		vi.stubGlobal(
			"fetch",
			vi.fn().mockResolvedValue({
				ok: false,
			}),
		);

		await expect(fetchWithDedup("/api/bad.json")).rejects.toThrow(
			"Failed to fetch",
		);
		await new Promise((r) => setTimeout(r, 0));
		expect(rejections).toHaveLength(0);

		process.off("unhandledRejection", onRejection);
	});
});
