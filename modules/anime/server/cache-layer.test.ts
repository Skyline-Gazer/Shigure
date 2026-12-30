import { describe, expect, it, vi } from "vitest";
import { cachedImageResponse, cachedResponse } from "./cache-layer";

type StoredEntry = { status: number; headers: [string, string][]; body: ArrayBuffer };

function createMockCache() {
	const store = new Map<string, StoredEntry>();

	const cache: Cache = {
		async match(req: Request) {
			const hit = store.get(req.url);
			if (!hit) return undefined;
			return new Response(hit.body.slice(0), {
				status: hit.status,
				headers: new Headers(hit.headers),
			});
		},
		async put(req: Request, response: Response) {
			// Workers Cache API: reading the body exhausts it for the caller.
			const body = await response.arrayBuffer();
			store.set(req.url, {
				status: response.status,
				headers: [...response.headers.entries()],
				body,
			});
		},
		async delete() {
			return true;
		},
	} as unknown as Cache;

	return { cache, store };
}

describe("cachedResponse", () => {
	it("returns a readable body after cache.put consumes the store copy", async () => {
		const { cache } = createMockCache();
		vi.stubGlobal("caches", { default: cache });

		const req = new Request("https://site.test/img");
		let loaderCalls = 0;
		const res = await cachedResponse(req, "test-key", async () => {
			loaderCalls += 1;
			return new Response("pixel", {
				status: 200,
				headers: { "Content-Type": "text/plain" },
			});
		});

		expect(loaderCalls).toBe(1);
		expect(res.status).toBe(200);
		expect(res.headers.get("X-Cache-L1")).toBe("MISS");
		expect(await res.text()).toBe("pixel");

		const res2 = await cachedResponse(req, "test-key", async () => {
			loaderCalls += 1;
			return new Response("again", { status: 200 });
		});
		expect(loaderCalls).toBe(1);
		expect(res2.headers.get("X-Cache-L1")).toBe("HIT");
		expect(await res2.text()).toBe("pixel");

		vi.unstubAllGlobals();
	});

	it("still returns the image when cache.put throws", async () => {
		const { cache } = createMockCache();
		const failing: Cache = {
			...cache,
			put: async () => {
				throw new Error("cache.put failed");
			},
		};
		vi.stubGlobal("caches", { default: failing });

		const res = await cachedResponse(new Request("https://x"), "fail-key", async () => {
			return new Response(new Uint8Array([1, 2, 3]), {
				status: 200,
				headers: { "Content-Type": "image/jpeg" },
			});
		});

		expect(res.status).toBe(200);
		expect(res.headers.get("Content-Type")).toBe("image/jpeg");
		const buf = await res.arrayBuffer();
		expect(buf.byteLength).toBe(3);

		vi.unstubAllGlobals();
	});
});

describe("cachedImageResponse", () => {
	it("preserves loader Cache-Control and X-Cache on miss", async () => {
		const { cache } = createMockCache();
		vi.stubGlobal("caches", { default: cache });

		const res = await cachedImageResponse(
			new Request("https://site.test/a"),
			"bgm:abc",
			async () =>
				new Response("img", {
					status: 200,
					headers: {
						"Content-Type": "image/jpeg",
						"Cache-Control": "public, max-age=86400, s-maxage=604800",
						"X-Cache": "MISS-R2",
					},
				}),
			"preview",
		);

		expect(res.headers.get("X-Cache")).toBe("MISS-R2");
		expect(res.headers.get("X-Cache-L1")).toBe("MISS");
		expect(res.headers.get("Cache-Control")).toBe(
			"public, max-age=86400, s-maxage=604800",
		);

		vi.unstubAllGlobals();
	});
});