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
		await page.waitForFunction(
			async () => {
				if (window.pagefind?.search) return true;
				await window.__loadPagefind?.();
				return Boolean(window.pagefind?.search);
			},
			undefined,
			{ timeout: 90000 },
		);
		await input.click();
		await input.fill("katex");
		await page.waitForFunction(
			() =>
				Boolean(
					document.querySelector("#search-panel a[href*='/posts/']"),
				),
			undefined,
			{ timeout: 60000 },
		);
		const hits = page.locator("#search-panel a[href*='/posts/']");
		await expect(hits.first()).toBeVisible({ timeout: 15000 });
	});

	test("theme toggle and sort control respond", async ({ page, baseURL }) => {
		await page.goto(baseURL!, {
			waitUntil: "domcontentloaded",
			timeout: 90000,
		});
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
		await page.goto(baseURL!, {
			waitUntil: "domcontentloaded",
			timeout: 90000,
		});
		const trigger = page.locator("#display-settings-switch");
		await expect(trigger).toBeVisible();
		await trigger.click();
		const panel = page.locator("#display-setting");
		await expect(panel).not.toHaveClass(/float-panel-closed/);
	});

	test("share poster initializes on KaTeX post", async ({ page, baseURL }) => {
		await page.goto(`${baseURL}/posts/katex-math-example/`, {
			waitUntil: "domcontentloaded",
			timeout: 90000,
		});
		const share = page.getByRole("button", {
			name: /分享|share/i,
		});
		await expect(share).toBeVisible({ timeout: 15000 });
		await share.click();
		await expect(
			page.locator(".fixed.inset-0").filter({ hasText: /海报|poster|生成/i }),
		).toBeVisible({ timeout: 20000 });
	});

	test("Swup navigation keeps islands mounted", async ({ page, baseURL }) => {
		await page.goto(baseURL!, {
			waitUntil: "domcontentloaded",
			timeout: 90000,
		});
		await page.waitForFunction(() => Boolean(Reflect.get(window, "swup")));
		const firstPost = page
			.locator("#post-list-container a[href*='/posts/']")
			.first();
		await expect(firstPost).toBeVisible({ timeout: 15000 });
		const href = await firstPost.getAttribute("href");
		expect(href).toBeTruthy();
		await firstPost.click();
		await page.waitForFunction(
			(path) => window.location.pathname.includes(path),
			href!,
			{ timeout: 30000 },
		);
		await expect(page.locator("#scheme-switch")).toBeVisible();
		await page.locator("#scheme-switch").click({ force: true });
		await expect(page.locator("#theme-mode-panel")).toBeVisible();
	});

	test("Bangumi totals and footer commit", async ({ page, baseURL }) => {
		await page.goto(`${baseURL}/bangumi/`, {
			waitUntil: "domcontentloaded",
			timeout: 90000,
		});
		const animeTab = page.getByRole("tab", { name: /动画|anime/i });
		if ((await animeTab.count()) > 0) {
			const label = await animeTab.first().textContent();
			const m = label?.match(/(\d+)/);
			expect(m?.[1] ? Number(m[1]) : 0).toBeGreaterThan(100);
		}
		const watchedTab = page.getByRole("tab", { name: /看过|watched|看过/i });
		if ((await watchedTab.count()) > 0) {
			await watchedTab.first().click();
			await expect(
				page.locator("[data-bangumi-grid], .bangumi-section, article"),
			).toBeVisible({ timeout: 15000 });
		}
		const footer = page.locator("footer");
		await expect(footer).toContainText("@", { timeout: 10000 });
		const build = await footer.textContent();
		const expectedSha =
			process.env.INTEGRATION_PREVIEW_EXPECT_SHA ||
			process.env.PUBLIC_SHIGURE_COMMIT?.slice(0, 7);
		if (expectedSha) {
			expect(build).toContain(`@ ${expectedSha}`);
		} else {
			expect(build).toMatch(/@\s+[0-9a-f]{7}/i);
		}
		expect(build).toContain("Integration Preview");
	});
});