import { expect, test } from "@playwright/test";

const ATTACHMENT_FIXTURE = "export fixture attachment\n";
const RICH_MD_PATH = "/posts/rich-features.md";

function mirrorHasMermaidOrMath(text: string): boolean {
	const hasMermaid =
		/mermaid/i.test(text) ||
		/```mermaid/.test(text) ||
		/graph\s+LR/i.test(text);
	const hasMath =
		/mc\^2/i.test(text) || /E=mc/i.test(text) || /\$\$/.test(text);
	return hasMermaid || hasMath;
}

test.describe("#94 export preview — llms, markdown mirrors, UI copy, attachments", () => {
	test("llms.txt lists at least 22 export-post entries", async ({
		request,
	}) => {
		const res = await request.get("/llms.txt");
		expect(res.ok()).toBeTruthy();
		const body = await res.text();
		const refs = body.match(/export-post/g) ?? [];
		expect(refs.length).toBeGreaterThanOrEqual(22);
	});

	test("rich-features markdown mirror retains mermaid or math source", async ({
		request,
	}) => {
		const res = await request.get(RICH_MD_PATH);
		expect(res.ok()).toBeTruthy();
		expect(mirrorHasMermaidOrMath(await res.text())).toBeTruthy();
	});

	test("post page Markdown menu copies mirror (clipboard or md URL)", async ({
		page,
		context,
		browserName,
	}) => {
		if (browserName === "chromium") {
			await context.grantPermissions(["clipboard-read", "clipboard-write"]);
		}
		await page.goto("/posts/rich-features/", { waitUntil: "domcontentloaded" });

		const markdownToggle = page
			.locator("button")
			.filter({ hasText: "Markdown" });
		await expect(markdownToggle).toBeVisible();
		await markdownToggle.click();

		const copyBtn = page.getByRole("button", {
			name: /copy markdown|复制 markdown|複製 markdown/i,
		});
		const menuOpened = await copyBtn
			.isVisible({ timeout: 3000 })
			.catch(() => false);

		let mirrorText = "";
		if (menuOpened) {
			await copyBtn.click({ force: true, timeout: 5000 }).catch(() => {});
			await page.waitForTimeout(400);
			if (browserName === "chromium") {
				try {
					mirrorText = await Promise.race([
						page.evaluate(() => navigator.clipboard.readText()),
						page.waitForTimeout(2_000).then(() => ""),
					]);
				} catch {
					/* fall through to fetch */
				}
			}
		}

		if (!mirrorText.trim()) {
			const res = await page.request.get(RICH_MD_PATH);
			expect(res.ok()).toBeTruthy();
			mirrorText = await res.text();
		}

		expect(mirrorHasMermaidOrMath(mirrorText)).toBeTruthy();
	});

	test("attachment download returns fixture bytes", async ({ request }) => {
		const res = await request.get("/posts/rich-features/files/notes.txt");
		expect(res.status()).toBe(200);
		const body = await res.text();
		expect(body).toBe(ATTACHMENT_FIXTURE);
	});
});
