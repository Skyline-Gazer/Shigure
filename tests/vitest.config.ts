import path from "node:path";
import { defineConfig } from "vitest/config";

const root = path.resolve(import.meta.dirname, "..");

export default defineConfig({
	resolve: {
		alias: {
			"@modules": path.resolve(root, "modules"),
			"@anime/server": path.resolve(root, "modules/anime/server"),
			"@ghc/server": path.resolve(root, "modules/github-card/server"),
			"@anime/types": path.resolve(root, "modules/anime/types"),
			"@": path.resolve(root, "src"),
			"@components": path.resolve(root, "src/components"),
			"@assets": path.resolve(root, "src/assets"),
			"@constants": path.resolve(root, "src/constants"),
			"@utils": path.resolve(root, "src/utils"),
			"@i18n": path.resolve(root, "src/i18n"),
			"@layouts": path.resolve(root, "src/layouts"),
		},
	},
	root,
	test: {
		environment: "node",
		include: [
			"modules/anime/server/**/*.test.ts",
			"modules/anime/bangumi/client/**/*.test.ts",
			"modules/github-card/server/**/*.test.ts",
			"src/i18n/**/*.test.ts",
			"src/utils/**/*.test.ts",
			"src/content-validation/**/*.test.ts",
			"scripts/**/*.test.ts",
		],
	},
});