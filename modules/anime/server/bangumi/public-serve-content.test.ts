import { describe, expect, it, vi } from "vitest";
import type { BgmPublicFirstPage } from "../publish/bgm-public";
import { BGM_PUBLIC_LAYER_DEFAULT_ROOT } from "../publish/bgm-public-layer";
import { sha256Hex, stableStringify } from "../publish/hash";
import { contentHashEtag } from "./public-etag";

const USER = "821993";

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
				images: {
					medium: `/agw/cdn/bgm/${"a".repeat(64)}`,
					small: "",
					large: "",
					common: "",
					grid: "",
				},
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

vi.mock("../manifest", () => ({
	loadAgwManifest: () => ({ bangumi: { userId: USER } }),
}));

vi.mock("../r2-store", () => ({
	r2GetJson: async () => body,
}));

describe("serveBgmPublicFirstPage content addressing", () => {
	it("serves R2 JSON verbatim with ETag from URL hash", async () => {
		const hash = await sha256Hex(stableStringify(body));
		const { serveBgmPublicFirstPage } = await import("./public-serve");
		const env = {
			ANIME_CACHE: {},
			BGM_PUBLIC_LAYER_ROOT: BGM_PUBLIC_LAYER_DEFAULT_ROOT,
		};
		const req = new Request(
			`https://site.test/agw/bgm/firstpages/${hash}.json`,
		);
		const resp = await serveBgmPublicFirstPage(req, env as never, hash);
		expect(resp.status).toBe(200);
		const text = await resp.text();
		const parsed = JSON.parse(text) as BgmPublicFirstPage;
		expect(await sha256Hex(stableStringify(parsed))).toBe(hash);
		expect(resp.headers.get("ETag")).toBe(contentHashEtag(hash));
		expect(text).not.toContain("lain.bgm.tv");
	});
});
