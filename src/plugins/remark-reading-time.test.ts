import { describe, expect, it } from "vitest";
import { estimateReadingTime } from "./remark-reading-time.mjs";

describe("estimateReadingTime", () => {
	it("counts CJK characters instead of collapsing space-free Chinese/Japanese text", () => {
		const zh = "这是一段用于测试中文阅读时间估算的示例文本。".repeat(30);
		const result = estimateReadingTime(zh);
		expect(result.cjkCount).toBe(600);
		expect(result.words).toBe(600);
		expect(result.minutes).toBe(2);
	});

	it("counts Japanese kana and kanji properly", () => {
		const ja = "日本語の文章でも正しく文字数と読了時間を計算します。".repeat(
			25,
		);
		const result = estimateReadingTime(ja);
		expect(result.cjkCount).toBeGreaterThan(500);
		expect(result.minutes).toBeGreaterThanOrEqual(2);
	});

	it("counts English words at ~200 wpm", () => {
		const en = "hello world astro blog theme ".repeat(80);
		const result = estimateReadingTime(en);
		expect(result.latinWordCount).toBe(400);
		expect(result.words).toBe(400);
		expect(result.minutes).toBe(2);
	});

	it("handles mixed CJK and Latin text cleanly", () => {
		const mixed = "Astro 7 支持 Noto Sans SC 与 TypeScript 混合排版。";
		const result = estimateReadingTime(mixed);
		expect(result.cjkCount).toBeGreaterThan(10);
		expect(result.latinWordCount).toBeGreaterThanOrEqual(6);
		expect(result.minutes).toBe(1);
	});
});
