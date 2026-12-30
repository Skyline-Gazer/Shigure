import { describe, expect, it } from "vitest";
import { imageIdFromUrl } from "./image-core";
import { collectUniqueBgmImageIds, parseBgmCdnImageId } from "./bgm-image-ids";

describe("collectUniqueBgmImageIds", () => {
	it("collects ids from https upstream and /agw/cdn/bgm paths", async () => {
		const lain = "https://lain.bgm.tv/pic/cover/m/aa/b3/447349_27teE.jpg";
		const id = await imageIdFromUrl(lain);
		const otherId = "a".repeat(64);
		const ids = await collectUniqueBgmImageIds({
			a: lain,
			b: `/agw/cdn/bgm/${id}`,
			c: `/agw/cdn/bgm/${otherId}`,
		});
		expect(ids.size).toBe(2);
		expect(ids.has(id)).toBe(true);
		expect(ids.has(otherId)).toBe(true);
	});

	it("parseBgmCdnImageId matches gateway relative paths only", () => {
		expect(parseBgmCdnImageId(`/agw/cdn/bgm/${"f".repeat(64)}`)).toBe(
			"f".repeat(64),
		);
		expect(parseBgmCdnImageId("https://example.com/x")).toBeNull();
	});
});