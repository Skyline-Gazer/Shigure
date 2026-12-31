import { defineConfig, devices } from "@playwright/test";

const port = 4338;
const baseURL = `http://127.0.0.1:${port}`;

/** Export / LLM / Markdown preview dist (#94) — build uses fixtures/export-preview only. */
export default defineConfig({
	testDir: "../../src/components/features",
	testMatch: ["**/ExportPreviewAcceptance.spec.ts"],
	timeout: 120000,
	expect: { timeout: 15000 },
	workers: 1,
	retries: 0,
	projects: [
		{ name: "export-chromium", use: { ...devices["Desktop Chrome"] } },
		{ name: "export-webkit", use: { ...devices["Desktop Safari"] } },
	],
	use: { baseURL, trace: "retain-on-failure" },
	webServer: {
		command:
			process.env.EXPORT_SKIP_BUILD === "1"
				? `pnpm preview --host 127.0.0.1 --port ${port}`
				: `pnpm build:export-preview && pnpm preview --host 127.0.0.1 --port ${port}`,
		url: baseURL,
		reuseExistingServer: !process.env.CI,
		timeout: 600000,
		env: { ASTRO_PREVIEW_BACKGROUND: "1" },
	},
});