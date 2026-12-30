import { afterEach, expect, it, vi } from "vitest";
import {
	imageIdFromUrl,
	imageIndexKey,
	imageObjectKey,
	mergeBgmImageSourcesMap,
	previewImageSourcesKey,
	serveCdnImage,
} from "./images";
import { setIntegrationPreviewActive } from "./preview-guard";
import { measureImageIdsAgainstListedKeys } from "./publish/bgm-public-plan";
import { bgmImageSourcesKey } from "./r2-store";

const url = "https://lain.bgm.tv/pic/cover/m/test.jpg";

afterEach(() => {
	setIntegrationPreviewActive(false);
	vi.unstubAllGlobals();
});

async function fixture() {
	const id = await imageIdFromUrl(url);
	const index = imageIndexKey("bgm", id);
	const key = imageObjectKey("bgm", id, "webp");
	const data = new Map<string, string | ArrayBuffer>();
	const put = vi.fn(async (k: string, v: string | ArrayBuffer) =>
		data.set(k, v),
	);
	const bucket = {
		get: async (k: string) => (data.has(k) ? new Response(data.get(k)) : null),
		head: async (k: string) => (data.has(k) ? {} : null),
		put,
	} as unknown as R2Bucket;
	vi.stubGlobal("caches", {
		default: { match: async () => undefined, put: async () => {} },
	});
	const upstream = vi.fn(async (_url: string) =>
		Object.defineProperty(
			new Response("cover", { headers: { "Content-Type": "image/webp" } }),
			"url",
			{ value: url },
		),
	);
	vi.stubGlobal("fetch", upstream);
	const read = () =>
		serveCdnImage(new Request("https://example.org/"), bucket, "bgm", id);
	return { id, index, key, data, put, bucket, upstream, read };
}

it("fills once from a valid map even with a mismatched stub, then serves R2 without L1", async () => {
	const f = await fixture();
	f.data.set(
		f.index,
		JSON.stringify({ sourceUrl: url + "bad", objectKey: "" }),
	);
	await mergeBgmImageSourcesMap(f.bucket, [url]);
	await mergeBgmImageSourcesMap(f.bucket, [url]);
	expect(f.put).toHaveBeenCalledTimes(1);
	const first = await f.read();
	expect(first.headers.get("X-Cache")).toBe("MISS-UPSTREAM");
	expect(await first.text()).toBe("cover");
	expect(f.put).toHaveBeenCalledTimes(3);
	const second = await f.read();
	expect(second.headers.get("X-Cache")).toBe("MISS-R2");
	expect(await second.text()).toBe("cover");
	expect(f.upstream).toHaveBeenCalledTimes(1);
	expect(f.upstream.mock.calls[0]?.[0]).toBe(url);
});

it("counts and serves a WebP object even when its index is missing", async () => {
	const f = await fixture();
	f.data.set(f.key, "cover");
	expect(
		measureImageIdsAgainstListedKeys(new Set([f.id]), new Set(f.data.keys())),
	).toMatchObject({
		imageEntityExistsCount: 1,
		imageEntityOnlyMissingIndexCount: 1,
		imageMissingBothCount: 0,
	});
	expect(await (await f.read()).text()).toBe("cover");
	expect(f.upstream).not.toHaveBeenCalled();
	expect(f.put).not.toHaveBeenCalled();
});

it("serves an isolated preview source without any runtime writes", async () => {
	const f = await fixture();
	await mergeBgmImageSourcesMap(f.bucket, [url], previewImageSourcesKey);
	expect([...f.data.keys()]).toEqual([previewImageSourcesKey]);
	setIntegrationPreviewActive(true);
	expect((await f.read()).headers.get("X-Cache")).toBe("MISS-MAP-READONLY");
	expect(f.put).toHaveBeenCalledTimes(1);
});

it("refuses unrelated keys and preserves a damaged source map", async () => {
	const f = await fixture();
	f.data.set(
		f.index,
		JSON.stringify({ objectKey: "meta/private", sourceUrl: url + "bad" }),
	);
	f.data.set("meta/private", "unrelated");
	expect((await f.read()).status).toBe(404);
	f.data.set(bgmImageSourcesKey(), "{");
	await expect(mergeBgmImageSourcesMap(f.bucket, [url])).rejects.toThrow();
	expect(f.put).not.toHaveBeenCalled();
	expect(f.upstream).not.toHaveBeenCalled();
});
