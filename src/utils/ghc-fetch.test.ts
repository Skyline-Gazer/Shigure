import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchGhcResource } from "./ghc-fetch";

describe("fetchGhcResource", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("classifies JSON 404 as denied", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(
				async () =>
					new Response(JSON.stringify({ error: true }), {
						status: 404,
						headers: { "Content-Type": "application/json" },
					}),
			),
		);
		const result = await fetchGhcResource("/ghc/i/x");
		expect(result).toEqual({ outcome: "denied", status: 404 });
	});

	it("retries once on transient upstream status", async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(
				new Response("<html></html>", {
					status: 503,
					headers: { "Content-Type": "text/html" },
				}),
			)
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ ok: true }), {
					status: 200,
					headers: { "Content-Type": "application/json" },
				}),
			);
		vi.stubGlobal("fetch", fetchMock);
		const result = await fetchGhcResource<{ ok: boolean }>("/ghc/i/x");
		expect(result).toEqual({ outcome: "ok", data: { ok: true } });
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it("classifies HTML 404 as missing runtime", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(
				async () =>
					new Response("<html></html>", {
						status: 404,
						headers: { "Content-Type": "text/html" },
					}),
			),
		);
		const result = await fetchGhcResource("/ghc/i/x");
		expect(result).toEqual({ outcome: "no-runtime" });
	});
});
