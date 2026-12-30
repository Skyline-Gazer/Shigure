import { expect, test } from "@playwright/test";

/** Mirrors `resolveUiLanguageNavigation` taxonomy branch (full navigation, not Swup). */
async function navigateUiLanguage(
	page: import("@playwright/test").Page,
	langKey: string,
) {
	const href = await page.evaluate((key) => {
		const container = document.getElementById("swup-container");
		const raw = container?.dataset.taxonomyLocaleMaxPages;
		const localeMaxPages = raw
			? (JSON.parse(raw) as Record<string, number>)
			: null;
		const match = location.pathname.match(
			/(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/categories\/([^/]+)(?:\/(\d+))?\/?$/i,
		);
		if (!match || !localeMaxPages) return null;
		const slug = match[1];
		const pageNum = Number(match[2] || "1");
		const standard = "zh-cn";
		const prefix = key === standard ? "" : `/${key}`;
		const maxPage = localeMaxPages[key] ?? 0;
		if (maxPage <= 0)
			return `${prefix}/categories/${location.search}${location.hash}`;
		const targetPage = Math.min(Math.max(1, pageNum), maxPage);
		const pageSuffix = targetPage > 1 ? `/${targetPage}` : "";
		return `${prefix}/categories/${slug}${pageSuffix}/${location.search}${location.hash}`;
	}, langKey);
	expect(href).toBeTruthy();
	await page.goto(href!);
}

test.describe("#92 joint preview — taxonomy pagination & Swup locale", () => {
	test("ja category page 2 lists joint fixtures with canonical metadata", async ({
		page,
	}) => {
		await page.goto("/ja/categories/network/2/");
		await page.waitForLoadState("networkidle");
		await expect(page.locator("body")).toContainText("Joint C (ja)");
		const canonical = page.locator('link[rel="canonical"]');
		await expect(canonical).toHaveAttribute(
			"href",
			/\/ja\/categories\/network\/2/,
		);
		await expect(page.locator('link[hreflang="ja"]')).toHaveCount(1);
	});

	test("UI locale navigation falls back when target locale has fewer pages", async ({
		page,
		browserName,
	}) => {
		await page.goto("/ja/categories/network/2/");
		await page.waitForLoadState("domcontentloaded");
		const maxPagesRaw = await page
			.locator("#swup-container")
			.getAttribute("data-taxonomy-locale-max-pages");
		expect(maxPagesRaw).toBeTruthy();
		const map = JSON.parse(maxPagesRaw!) as Record<string, number>;
		expect(map.ja).toBeGreaterThanOrEqual(2);
		expect(map.en).toBe(1);

		await navigateUiLanguage(page, "en");
		await page.waitForURL(/\/en\/categories\/network\/?$/);
		await expect(page).not.toHaveURL(/\/2\//);
		await page.waitForLoadState("networkidle");

		// WebKit simulated — not a substitute for physical iPhone Safari (Owner optional).
		test.info().annotations.push({
			type: "browser-engine",
			description: `${browserName}: Playwright WebKit/Chromium simulated viewport`,
		});
	});

	test("locale with no term posts routes to taxonomy overview", async ({
		page,
	}) => {
		await page.goto("/ja/categories/network/2/");
		const maxPagesRaw = await page
			.locator("#swup-container")
			.getAttribute("data-taxonomy-locale-max-pages");
		const map = JSON.parse(maxPagesRaw ?? "{}") as Record<string, number>;
		if ((map.es ?? 0) > 0) {
			test.skip(true, "es has term pages in this fixture set");
		}
		await navigateUiLanguage(page, "es");
		await expect(page).toHaveURL(/\/es\/categories\/?$/);
	});
});
