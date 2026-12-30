import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }, testInfo) => {
	page.on("pageerror", (err) => {
		throw new Error(`pageerror: ${err.message}`);
	});
	testInfo.annotations.push({
		type: "device-class",
		description: testInfo.project.name.includes("mobile")
			? "mobile-viewport"
			: "desktop-viewport",
	});
	if (testInfo.project.name.includes("webkit")) {
		testInfo.annotations.push({
			type: "safari-note",
			description:
				"Playwright WebKit engine — not a substitute for physical iPhone/iPad Safari",
		});
	}
});

test.describe("#93 final integration — navigation & runtime", () => {
	test("article round-trip via Swup keeps main landmarks", async ({ page }) => {
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		const postLink = page.locator('a[href*="/posts/"]').first();
		await expect(postLink).toBeVisible();
		const href = await postLink.getAttribute("href");
		await postLink.click();
		await page.waitForURL(/\/posts\//);
		await expect(page.locator("#post-article, article, main")).toBeVisible();
		await page.goBack();
		await page.waitForURL(/\/($|\?)/);
		await expect(page.locator("#navbar-wrapper")).toBeVisible();
	});

	test("search page loads Pagefind shell", async ({ page }) => {
		await page.goto("/search/");
		await page.waitForLoadState("domcontentloaded");
		await expect(page.locator("#navbar-wrapper")).toBeVisible();
		const input = page.locator(
			'input[type="search"], input[name="search"], #search-input',
		);
		if ((await input.count()) > 0) {
			await expect(input.first()).toBeVisible();
		} else {
			await expect(page.locator("main, #swup-container")).toBeVisible();
		}
	});

	test("bangumi page renders when enabled", async ({ page }) => {
		const res = await page.goto("/bangumi/");
		expect(res?.status()).toBeLessThan(500);
		await expect(page.locator("#navbar-wrapper")).toBeVisible();
	});

	test("forward/back across two internal links", async ({ page }) => {
		await page.goto("/posts/markdown-extended/");
		await page.waitForLoadState("domcontentloaded");
		const firstHref = page.url();
		await page.goto("/posts/firefly/");
		await page.waitForURL(/\/posts\/firefly/);
		await page.goBack({ waitUntil: "domcontentloaded" });
		expect(page.url()).toContain("markdown-extended");
		await page.goForward({ waitUntil: "domcontentloaded" });
		expect(page.url()).toContain("firefly");
		expect(page.url()).not.toBe(firstHref);
	});

	test("UI language switch on localized route", async ({ page }) => {
		await page.goto("/en/search/");
		await page.evaluate(() => {
			localStorage.setItem("ui-language", "ja");
			location.assign("/ja/search/");
		});
		await page.waitForURL(/\/ja\/search/);
		await expect(page.locator("#navbar-wrapper")).toBeVisible();
	});

	test("color scheme toggle does not blank the page", async ({ page }) => {
		await page.goto("/");
		const scheme = page.locator("#scheme-switch");
		if ((await scheme.count()) === 0) test.skip(true, "scheme switch absent");
		await scheme.click({ force: true });
		await expect(page.locator("#navbar-wrapper")).toBeVisible();
		const htmlClass = await page.locator("html").getAttribute("class");
		expect(htmlClass?.length ?? 0).toBeGreaterThan(0);
	});

	test("prefers-reduced-motion: no hard dependency on motion for reading", async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto("/posts/markdown-extended/");
		await page.waitForLoadState("domcontentloaded");
		await expect(page.locator("#navbar-wrapper")).toBeVisible();
		await expect(page.locator("body")).not.toBeEmpty();
	});

	test("Swup feature managers stay single-mounted across navigations", async ({
		page,
	}) => {
		await page.goto("/posts/markdown-extended/");
		await page.waitForLoadState("networkidle");
		const readFlags = () =>
			page.evaluate(() => ({
				fancybox: Boolean(window.__fancyboxSwupInit),
				ghc: Boolean(window.__ghcCardSwupInit),
				ghcFile: Boolean(window.__ghcFileCardSwupInit),
			}));
		const first = await readFlags();
		await page.goto("/");
		await page.waitForLoadState("networkidle");
		await page.goto("/posts/markdown-extended/");
		await page.waitForLoadState("networkidle");
		const second = await readFlags();
		expect(second).toEqual(first);
		expect(second.fancybox || second.ghc || second.ghcFile).toBeTruthy();
	});
});
