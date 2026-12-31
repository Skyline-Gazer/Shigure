import { defineConfig, devices } from "@playwright/test";

const port = 4336;
const baseURL = `http://127.0.0.1:${port}`;

const previewBuild =
	"SITE_URL=https://example.com pnpm build && SITE_URL=https://example.com pnpm preview --host 127.0.0.1 --port " +
	port;

export default defineConfig({
	testDir: "../../src/components/features",
	testMatch: ["**/*.spec.ts"],
	testIgnore: [
		"**/JointTaxonomySwup.spec.ts",
		"**/ExportPreviewAcceptance.spec.ts",
		"**/AgwP1BgmImageAcceptance.spec.ts",
		"**/IntegrationPreviewBgmImages.spec.ts",
	],
	timeout: 90000,
	expect: { timeout: 10000 },
	workers: 1,
	retries: process.env.CI ? 1 : 0,
	projects: [
		{ name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
		{ name: "desktop-webkit", use: { ...devices["Desktop Safari"] } },
		{ name: "mobile-chrome", use: { ...devices["Pixel 7"] } },
		{ name: "mobile-webkit", use: { ...devices["iPhone 13"] } },
	],
	use: { baseURL, trace: "retain-on-failure" },
	webServer: {
		command:
			process.env.BROWSER_SKIP_BUILD === "1"
				? `pnpm preview --host 127.0.0.1 --port ${port}`
				: previewBuild,
		url: baseURL,
		reuseExistingServer: !process.env.CI,
		timeout: 600000,
		// Run Astro in this process when an agent environment is detected.
		env: { ASTRO_PREVIEW_BACKGROUND: "1" },
	},
});
