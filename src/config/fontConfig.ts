/**
 * 字体配置（统一入口）
 *
 * Shigure 默认内置四语言 Noto Sans Variable 字体体系（src/styles/localized-typography.css），
 * 按 HTML lang / CSS :lang() 自动匹配：
 * - zh-CN: Noto Sans SC Variable
 * - zh-TW: Noto Sans TC Variable
 * - ja:    Noto Sans JP Variable
 * - en:    Noto Sans Variable (Latin 跨语言共享)
 *
 * 本文件保留等宽代码字体与可选自定义字体覆盖入口。
 */
import type { FontDefinition, FontSelectionConfig } from "@/types/fontConfig";

export const fontsList: FontDefinition[] = [
	{
		name: "JetBrains Mono",
		cssVariable: "--font-jetbrains-mono",
		provider: "fontsource",
		weights: ["400", "700"],
		styles: ["normal"],
		subsets: ["latin"],
		fallbacks: [
			"ui-monospace",
			"SFMono-Regular",
			"Menlo",
			"Monaco",
			"Consolas",
			"Liberation Mono",
			"Courier New",
			"monospace",
		],
	},
];

export const fontConfig: FontSelectionConfig = {
	enable: true,
	selected: ["system"],
	bannerTitleFont: "",
	bannerSubtitleFont: "",
	navbarTitleFont: "",
	codeFont: "--font-jetbrains-mono",
	cdn: {
		enable: false,
		baseUrl: "",
	},
	subsetFonts: {},
};
