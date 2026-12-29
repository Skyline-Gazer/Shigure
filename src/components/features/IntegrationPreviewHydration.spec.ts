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

	test("Bangumi cold-start counts and first filter apply", async ({
		page,
		baseURL,
	}) => {
		const jsonKinds: string[] = [];
		let trackColdStartRequests = true;
		page.on("request", (req) => {
			if (!trackColdStartRequests) return;
			const url = req.url();
			if (!url.includes("/agw/bgm/")) return;
			if (url.endsWith("/manifest.json")) jsonKinds.push("manifest");
			if (url.includes("/firstpages/")) jsonKinds.push("firstpage");
		});

		await page.goto(`${baseURL}/bangumi/`, {
			waitUntil: "domcontentloaded",
			timeout: 90000,
		});
		await expect(page.locator("[data-section=anime]")).toBeVisible({
			timeout: 30000,
		});

		const animeTab = page
			.locator("nav[aria-label] button")
			.filter({ hasText: /动画|anime/i })
			.first();
		await expect(animeTab).toBeVisible({ timeout: 30000 });
		const animeLabel = await animeTab.textContent();
		const animeTotal = Number(animeLabel?.match(/(\d+)/)?.[1] ?? 0);
		expect(animeTotal).toBeGreaterThan(100);

		const allFilter = page
			.locator("[data-section=anime] button")
			.filter({ hasText: /全部|all/i })
			.first();
		await expect(allFilter).toBeVisible();
		const allLabel = await allFilter.textContent();
		const allCount = Number(allLabel?.match(/\((\d+)\)/)?.[1] ?? 0);
		expect(allCount).toBe(animeTotal);

		expect(jsonKinds.filter((k) => k === "manifest").length).toBe(1);
		expect(jsonKinds.filter((k) => k === "firstpage").length).toBe(1);
		trackColdStartRequests = false;

		const doingFilter = page
			.locator("[data-section=anime] button")
			.filter({ hasText: /在看|watching/i })
			.first();
		await expect(doingFilter).toBeVisible();
		await doingFilter.click();

		await expect
			.poll(
				async () => {
					const items = page.locator(
						"[data-section=anime] .media-item[data-item-status]",
					);
					const n = await items.count();
					if (n === 0) return 0;
					const statuses = await items.evaluateAll((nodes) =>
						nodes.map((el) => el.getAttribute("data-item-status")),
					);
					return statuses.every((s) => s === "doing") ? n : -1;
				},
				{ timeout: 120000 },
			)
			.toBeGreaterThan(0);
	});

	test("Bangumi footer commit on preview", async ({ page, baseURL }) => {
		await page.goto(`${baseURL}/bangumi/`, {
			waitUntil: "domcontentloaded",
			timeout: 90000,
		});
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