import { expect, test } from "@playwright/test";

// Run against a build with PUBLIC_PAGES_MAL=true. The browser never contacts MAL.
test("anime sources load independently and retain filters and pages", async ({
	page,
}) => {
	test.skip(
		process.env.PUBLIC_PAGES_MAL !== "true",
		"Dual-source preview only",
	);
	let calls = 0;
	const items = Array.from({ length: 30 }, (_, i) => ({
		node: { id: i + 1, title: `Fixture ${i + 1}`, num_episodes: 12 },
		list_status: {
			status: i === 29 ? "completed" : "watching",
			num_episodes_watched: 4,
		},
	}));
	await page.route("**/anime/mal.json", (route) => {
		calls++;
		return route.fulfill({
			json: { configured: true, fetchFailed: false, anime: items, manga: [] },
		});
	});
	await page.route("**/agw/bgm/**", (route) => route.fulfill({ status: 503 }));
	await page.goto("/bangumi/");
	const mal = page.locator("#panel-mal");
	await expect(mal).toBeHidden();
	expect(calls).toBe(0);
	await page.locator("#source-mal").click();
	await expect(page).toHaveURL(/source=mal/);
	await mal.getByRole("button", { name: /在看|Watching/i }).click();
	await mal.getByRole("button", { name: "2", exact: true }).click();
	await expect(mal.getByText("Fixture 25", { exact: true })).toBeVisible();
	await page.locator("#source-bangumi").click();
	await expect(mal).toBeHidden();
	await page.locator("#source-mal").click();
	await expect(mal.getByText("Fixture 25", { exact: true })).toBeVisible();
	await expect(mal.getByText("Fixture 30", { exact: true })).toHaveCount(0);
	expect(calls).toBe(1);
	await page.goto("/en/myanimelist/");
	await expect(page).toHaveURL(/\/en\/bangumi\/\?source=mal/);
	await expect(mal.getByText("Fixture 1", { exact: true })).toBeVisible();
});
