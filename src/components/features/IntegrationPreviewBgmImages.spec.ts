import { expect, test } from "@playwright/test";

const LAIN_RE = /lain\.bgm\.tv/i;
const AGW_CDN_RE = /\/agw\/cdn\/bgm\/[a-f0-9]{64}/;

test.describe("integration preview — Bangumi image proxy", () => {
	test.beforeEach(async ({ page, baseURL }) => {
		test.skip(!baseURL, "Playwright baseURL required");
		page.on("pageerror", (err) => {
			throw new Error(`pageerror: ${err.message}`);
		});
	});

	test("first-screen covers use AGW CDN only (no lain.bgm.tv)", async ({
		page,
		baseURL,
	}) => {
		const lainRequests: string[] = [];
		const cdnRequests: string[] = [];
		page.on("request", (req) => {
			const u = req.url();
			if (LAIN_RE.test(u)) lainRequests.push(u);
			if (AGW_CDN_RE.test(u)) cdnRequests.push(u);
		});

		await page.goto(`${baseURL}/bangumi/`, {
			waitUntil: "domcontentloaded",
			timeout: 90000,
		});

		const cards = page.locator(".media-grid img[alt]");
		await expect(cards.first()).toBeVisible({ timeout: 60000 });

		const imgCount = await cards.count();
		expect(imgCount).toBeGreaterThan(0);

		await expect
			.poll(
				async () => {
					let loaded = 0;
					const n = Math.min(await cards.count(), 30);
					for (let i = 0; i < n; i++) {
						const ok = await cards.nth(i).evaluate((img: HTMLImageElement) => {
							return img.complete && img.naturalWidth > 0;
						});
						if (ok) loaded += 1;
					}
					return loaded;
				},
				{ timeout: 60000 },
			)
			.toBeGreaterThanOrEqual(Math.min(imgCount, 10));

		expect(lainRequests, "must not request lain.bgm.tv").toEqual([]);
		expect(cdnRequests.length).toBeGreaterThan(0);
	});
});
