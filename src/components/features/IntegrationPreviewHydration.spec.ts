import { expect, test } from "@playwright/test";

test.describe("integration preview — hydration & interactions", () => {
	test.beforeEach(async ({ page, baseURL }) => {
		test.skip(!baseURL, "Playwright baseURL required");
		page.on("pageerror", (err) => {
			// Playwright fails the test when an uncaught error surfaces.
			throw new Error(`pageerror: ${err.message}`);
		});
	});

	test("home islands hydrate without pageerror", async ({ page, baseURL }) => {
		await page.goto(baseURL!, { waitUntil: "domcontentloaded" });
		await expect(page.locator("#navbar-wrapper")).toBeVisible();
		await expect(page.locator("#scheme-switch")).toBeVisible();
	});

	test("KaTeX article search returns results", async ({ page, baseURL }) => {
		await page.goto(baseURL!, { waitUntil: "domcontentloaded" });
		await page.setViewportSize({ width: 1280, height: 800 });
		const input = page.locator("#search-input-desktop");
		await expect(input).toBeVisible({ timeout: 15000 });
		await input.click();
		await input.fill("katex");
		await page.waitForFunction(
			() =>
				Boolean(
					document.querySelector("#search-panel a[href*='/posts/']"),
				),
			undefined,
			{ timeout: 30000 },
		);
		const hits = page.locator("#search-panel a[href*='/posts/']");
		await expect(hits.first()).toBeVisible({ timeout: 15000 });
	});

	test("theme toggle and sort control respond", async ({ page, baseURL }) => {
		await page.goto(baseURL!, { waitUntil: "domcontentloaded" });
		await page.locator("#scheme-switch").click({ force: true });
		await page
			.locator("#theme-mode-panel [role=menuitem]")
			.nth(1)
			.click({ force: true });
		await expect
			.poll(async () =>
				page.evaluate(() =>
					document.documentElement.classList.contains("dark"),
				),
			)
			.toBe(true);
		await page.locator("#scheme-switch").click({ force: true });
		await page
			.locator("#theme-mode-panel [role=menuitem]")
			.first()
			.click({ force: true });
		const sort = page.locator(".post-list-sort button");
		if ((await sort.count()) > 0) {
			await sort.first().click();
		}
	});

	test("display settings panel opens", async ({ page, baseURL }) => {
		await page.goto(baseURL!, { waitUntil: "domcontentloaded" });
		const trigger = page.locator("#display-settings-switch");
		await expect(trigger).toBeVisible();
		await trigger.click();
		await expect(page.locator("#display-setting")).toBeVisible({
			timeout: 10000,
		});
	});

	test("Bangumi totals and footer commit", async ({ page, baseURL }) => {
		await page.goto(`${baseURL}/bangumi/`, { waitUntil: "domcontentloaded" });
		const animeTab = page.getByRole("tab", { name: /动画|anime/i });
		if ((await animeTab.count()) > 0) {
			const label = await animeTab.first().textContent();
			const m = label?.match(/(\d+)/);
			expect(m?.[1] ? Number(m[1]) : 0).toBeGreaterThan(100);
		}
		await page.goto(baseURL!, { waitUntil: "domcontentloaded" });
		const footer = page.locator("footer");
		await expect(footer).toContainText("@", { timeout: 10000 });
		const build = await footer.textContent();
		expect(build).not.toContain("@ 7c91fd6");
		expect(build?.toLowerCase()).not.toContain("local");
	});
});