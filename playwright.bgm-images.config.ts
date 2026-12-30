import { defineConfig, devices } from "@playwright/test";

const baseURL =
	process.env.INTEGRATION_PREVIEW_BASE_URL ??
	"https://shigure-integration-preview.r7a.workers.dev";

export default defineConfig({
	testDir: "src/components/features",
	testMatch: ["IntegrationPreviewBgmImages.spec.ts"],
	timeout: 180000,
	retries: 2,
	expect: { timeout: 15000 },
	workers: 1,
	use: {
		baseURL,
		trace: "retain-on-failure",
	},
	projects: [
		{ name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
		{ name: "mobile-chrome", use: { ...devices["Pixel 5"] } },
	],
});