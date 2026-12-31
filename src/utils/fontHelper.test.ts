import { describe, expect, it } from "vitest";
import type { FontSelectionConfig } from "@/types/fontConfig";
import { resolveFontCdnBaseUrl } from "./fontHelper";

const baseConfig: FontSelectionConfig = {
	enable: true,
	selected: ["system"],
	codeFont: "--font-jetbrains-mono",
	cdn: { enable: false, baseUrl: "" },
};

describe("resolveFontCdnBaseUrl", () => {
	it("returns empty string in default self-hosted mode", () => {
		expect(resolveFontCdnBaseUrl(baseConfig, {})).toBe("");
	});

	it("returns empty string when cdn.enable is false even if baseUrl is set", () => {
		expect(
			resolveFontCdnBaseUrl(
				{
					...baseConfig,
					cdn: { enable: false, baseUrl: "https://cdn.example.com/" },
				},
				{},
			),
		).toBe("");
	});

	it("normalizes trailing slashes when cdn.enable is true", () => {
		expect(
			resolveFontCdnBaseUrl(
				{
					...baseConfig,
					cdn: { enable: true, baseUrl: "https://cdn.example.com/fonts///" },
				},
				{},
			),
		).toBe("https://cdn.example.com/fonts");
	});

	it("allows PUBLIC_FONTS_CDN_URL env override", () => {
		expect(
			resolveFontCdnBaseUrl(baseConfig, {
				PUBLIC_FONTS_CDN_URL: "https://static.example.com/",
			}),
		).toBe("https://static.example.com");
	});

	it("rejects non-http(s) URLs", () => {
		expect(
			resolveFontCdnBaseUrl(
				{
					...baseConfig,
					cdn: { enable: true, baseUrl: "javascript:alert(1)" },
				},
				{},
			),
		).toBe("");
	});
});
