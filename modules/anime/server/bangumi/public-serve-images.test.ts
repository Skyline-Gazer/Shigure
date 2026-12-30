import { describe, expect, it, vi } from "vitest";
import { imageIdFromUrl } from "../image-core";
import type { BgmPublicFirstPage } from "../publish/bgm-public";

const LAIN = "https://lain.bgm.tv/pic/cover/m/x/y.jpg";

vi.mock("../manifest", () => ({
	loadAgwManifest: () => ({ bangumi: { userId: "821993" } }),
}));

vi.mock("../r2-store", () => ({
	r2GetJson: async () => {
		const body: BgmPublicFirstPage = {
			schemaVersion: 1,
			subjectType: 2,
			cards: [
				{
					subject_id: 1,
					subject_type: 2,
					type: 2,
					rate: 0,
					tags: [],
					ep_status: 0,
					vol_status: 0,
					updated_at: "",
					private: false,
					subject: {
						id: 1,
						type: 2,
						name: "n",
						name_cn: "",
						short_summary: "",
						date: "",
						images: { medium: LAIN, small: "", large: "", common: "", grid: "" },
						volumes: 0,
						eps: 0,
						collection_total: 0,
						score: 0,
						rank: 0,
						tags: [],
						nsfw: false,
					},
				},
			],
		};
		return body;
	},
}));

describe("serveBgmPublicFirstPage image rewrite", () => {
	it("returns AGW CDN paths for historical R2 firstpages", async () => {
		const { serveBgmPublicFirstPage } = await import("./public-serve");
		const req = new Request("https://site.test/agw/bgm/firstpages/" + "a".repeat(64) + ".json");
		const env = { ANIME_CACHE: {} } as never;
		const resp = await serveBgmPublicFirstPage(req, env, "a".repeat(64));
		expect(resp.status).toBe(200);
		const json = (await resp.json()) as BgmPublicFirstPage;
		const id = await imageIdFromUrl(LAIN);
		expect(json.cards[0]?.subject?.images.medium).toBe(`/agw/cdn/bgm/${id}`);
		expect(JSON.stringify(json)).not.toContain("lain.bgm.tv");
	});
});