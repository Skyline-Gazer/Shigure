import { expect, test } from "@playwright/test";

test.describe("#95 optional features & fault isolation", () => {
	test("disabled MAL route is not published", async ({ request }) => {
		const res = await request.get("/myanimelist/");
		// Staged-out optional pages should 404 in production `dist/` (see stage-optional-pages).
		expect(res.status(), "run `pnpm build` before test:browser").toBe(404);
	});

	test("disabled MAL localized route is not published", async ({ request }) => {
		const res = await request.get("/en/myanimelist/");
		expect(res.status(), "run `pnpm build` before test:browser").toBe(404);
	});

	test("bangumi route remains available with default config", async ({
		request,
	}) => {
		const res = await request.get("/bangumi/");
		expect(res.status()).toBeLessThan(500);
		expect(res.status()).not.toBe(404);
		expect(await res.text()).not.toContain('id="source-mal"');
		expect((await request.get("/anime/mal.json")).status()).toBe(404);
	});

	test("comment provider off — no Waline/Twikoo script hosts", async ({
		page,
	}) => {
		const hosts: string[] = [];
		page.on("request", (req) => {
			const url = req.url();
			if (/waline|twikoo|giscus|utteranc/i.test(url)) hosts.push(url);
		});
		await page.goto("/posts/markdown-extended/");
		await page.waitForLoadState("networkidle");
		expect(hosts).toEqual([]);
	});

	test("GHC fetch retries once per resource without breaking the page", async ({
		page,
	}) => {
		const hitsByUrl = new Map<string, number>();
		await page.route(/\/ghc\//, async (route) => {
			const url = route.request().url();
			const n = (hitsByUrl.get(url) ?? 0) + 1;
			hitsByUrl.set(url, n);
			if (n === 1) {
				await route.fulfill({ status: 503, body: "upstream" });
				return;
			}
			await route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({
					stargazers_count: 1,
					forks: 0,
					description: "mock",
					language: "TypeScript",
				}),
			});
		});
		await page.goto("/posts/markdown-extended/");
		const card = page.locator(".card-github").first();
		await card.scrollIntoViewIfNeeded();
		await page
			.waitForResponse((res) => res.url().includes("/ghc/"), {
				timeout: 15000,
			})
			.catch(() => undefined);
		await page.waitForLoadState("networkidle");
		await expect(page.locator("#navbar-wrapper")).toBeVisible();
		expect(hitsByUrl.size).toBeGreaterThan(0);
		for (const count of hitsByUrl.values()) {
			expect(count).toBeLessThanOrEqual(2);
		}
	});

	test("persistent GHC failure after retry leaves page usable", async ({
		page,
	}) => {
		const hitsByUrl = new Map<string, number>();
		await page.route(/\/ghc\//, async (route) => {
			const url = route.request().url();
			hitsByUrl.set(url, (hitsByUrl.get(url) ?? 0) + 1);
			await route.fulfill({ status: 502, body: "bad gateway" });
		});
		await page.goto("/posts/markdown-extended/");
		const card = page.locator(".card-github").first();
		await card.scrollIntoViewIfNeeded();
		await page
			.waitForResponse((res) => res.url().includes("/ghc/"), {
				timeout: 15000,
			})
			.catch(() => undefined);
		await page.waitForLoadState("networkidle");
		await expect(page.locator("#navbar-wrapper")).toBeVisible();
		for (const count of hitsByUrl.values()) {
			expect(count).toBeLessThanOrEqual(2);
		}
	});
});
