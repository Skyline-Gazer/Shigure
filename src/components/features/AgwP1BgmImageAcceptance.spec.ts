import { expect, test } from "@playwright/test";

const LAIN_RE = /lain\.bgm\.tv/i;
const AGW_IMG_RE = /\/agw\/cdn\/bgm\/[a-f0-9]{64}/;

type ImageProbe = {
	url: string;
	status: number;
	contentType: string;
	cacheL1: string | null;
	cacheOrigin: string | null;
	naturalWidth: number;
	redirected: boolean;
};

async function probeMediumUrls(
	page: import("@playwright/test").Page,
	urls: string[],
): Promise<ImageProbe[]> {
	const results: ImageProbe[] = [];
	for (const url of urls) {
		const absolute = new URL(url, page.url()).toString();
		const resp = await page.request.get(absolute, {
			maxRedirects: 0,
			failOnStatusCode: false,
			headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
		});
		const status = resp.status();
		const contentType = resp.headers()["content-type"] ?? "";
		const cacheL1 = resp.headers()["x-cache-l1"] ?? null;
		const cacheOrigin = resp.headers()["x-cache"] ?? null;
		let naturalWidth = 0;
		if (status >= 200 && status < 300 && contentType.includes("image")) {
			const buf = await resp.body();
			naturalWidth = await page.evaluate(
				async (bytes: number[]) => {
					const blob = new Blob([new Uint8Array(bytes)]);
					const bmp = await createImageBitmap(blob);
					const w = bmp.width;
					bmp.close();
					return w;
				},
				[...buf],
			);
		}
		results.push({
			url: absolute,
			status,
			contentType,
			cacheL1,
			cacheOrigin,
			naturalWidth,
			redirected: status >= 300 && status < 400,
		});
	}
	return results;
}

test.describe("AGW P1 Bangumi image acceptance", () => {
	test.describe.configure({ retries: 0 });

	test.beforeEach(async ({ page, baseURL }) => {
		test.skip(!baseURL, "baseURL required");
		page.on("pageerror", (err) => {
			throw new Error(`pageerror: ${err.message}`);
		});
	});

	test("cold firstpage medium URLs — 30/30 decode, no lain, no 5xx", async ({
		page,
		baseURL,
	}) => {
		const lainHits: string[] = [];
		page.on("request", (req) => {
			if (LAIN_RE.test(req.url())) lainHits.push(req.url());
		});

		const manifestWait = page.waitForResponse(
			(r) => r.url().includes("/agw/bgm/manifest.json") && r.status() === 200,
			{ timeout: 120000 },
		);
		const firstWait = page.waitForResponse(
			(r) => r.url().includes("/agw/bgm/firstpages/") && r.status() === 200,
			{ timeout: 120000 },
		);
		await page.goto(`${baseURL}/bangumi/?_cold=${Date.now()}`, {
			waitUntil: "domcontentloaded",
			timeout: 120000,
		});
		const fpRes = await firstWait;
		await manifestWait;
		const fp = (await fpRes.json()) as {
			cards: { subject?: { images?: { medium?: string } } }[];
		};
		const mediums = fp.cards
			.map((c) => c.subject?.images?.medium)
			.filter((u): u is string => Boolean(u));
		expect(mediums.length).toBe(30);

		const cold = await probeMediumUrls(page, mediums);
		for (const p of cold) {
			expect(p.redirected, `${p.url} must not redirect`).toBe(false);
			expect(p.status, p.url).toBeGreaterThanOrEqual(200);
			expect(p.status, p.url).toBeLessThan(400);
			expect(p.status).not.toBe(500);
			expect(p.contentType).toMatch(/image\//);
			expect(p.naturalWidth).toBeGreaterThan(0);
		}

		const warm = await probeMediumUrls(page, mediums);
		for (let i = 0; i < warm.length; i++) {
			const p = warm[i]!;
			expect(p.status).toBe(200);
			expect(p.naturalWidth).toBeGreaterThan(0);
			const coldP = cold[i]!;
			if (coldP.cacheOrigin?.startsWith("MISS-R2") || coldP.cacheL1 === "HIT") {
				expect(
					p.cacheL1 === "HIT" || p.cacheOrigin?.includes("HIT"),
				).toBeTruthy();
			}
		}

		expect(lainHits).toEqual([]);

		const grid = page.locator(".media-grid img[alt]");
		const count = await grid.count();
		await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
		for (let i = 0; i < count; i++) {
			await grid.nth(i).scrollIntoViewIfNeeded();
			await expect
				.poll(async () =>
					grid.nth(i).evaluate((img: HTMLImageElement) => img.naturalWidth),
				)
				.toBeGreaterThan(0);
		}
	});

	test("grid images stay on AGW CDN after filter tab", async ({
		page,
		baseURL,
	}) => {
		const lain: string[] = [];
		page.on("request", (r) => {
			if (LAIN_RE.test(r.url())) lain.push(r.url());
		});
		await page.goto(`${baseURL}/bangumi/`, { waitUntil: "domcontentloaded" });
		const filterBtn = page
			.locator(".media-section button")
			.filter({ hasText: /在看|观看中|Watching/i })
			.first();
		await filterBtn.click({ timeout: 30000 });
		await page.waitForTimeout(1500);
		const imgs = page.locator(".media-grid img[alt]");
		const total = await imgs.count();
		expect(total, "filtered tab must show at least one card").toBeGreaterThan(
			0,
		);
		const n = Math.min(total, 20);
		const srcs: string[] = [];
		for (let i = 0; i < n; i++) {
			const src = await imgs.nth(i).getAttribute("src");
			expect(src, `card ${i} missing src`).toBeTruthy();
			srcs.push(src!);
			expect(AGW_IMG_RE.test(src!) || src!.startsWith("/agw/cdn/bgm/")).toBe(
				true,
			);
		}
		const decoded = await probeMediumUrls(page, srcs);
		for (const p of decoded) {
			expect(p.status, p.url).toBeGreaterThanOrEqual(200);
			expect(p.status, p.url).toBeLessThan(400);
			expect(p.contentType).toMatch(/image\//);
			expect(p.naturalWidth, p.url).toBeGreaterThan(0);
		}
		expect(lain).toEqual([]);
	});
});
