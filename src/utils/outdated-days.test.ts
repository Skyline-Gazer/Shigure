import { describe, expect, it } from "vitest";
import {
	calendarDaysBetweenInTimeZone,
	isContentOutdated,
	resolveOutdatedThresholdDays,
	startOfCalendarDayInTimeZone,
} from "./outdated-days";

const TZ = "Asia/Shanghai";

describe("outdated-days", () => {
	it("uses calendar days across midnight in site timezone", () => {
		const last = new Date("2024-01-01T15:00:00.000Z");
		const now = new Date("2024-01-02T14:00:00.000Z");
		expect(calendarDaysBetweenInTimeZone(last, now, TZ)).toBe(1);
	});

	it("does not count same calendar day in site TZ as a full day", () => {
		const last = new Date("2024-01-01T16:00:00.000Z");
		const now = new Date("2024-01-02T15:59:00.000Z");
		expect(calendarDaysBetweenInTimeZone(last, now, TZ)).toBe(0);
	});

	it("respects threshold boundary", () => {
		const last = new Date("2024-01-01T00:00:00+08:00");
		const onEdge = new Date("2024-01-08T00:00:00+08:00");
		expect(isContentOutdated(last, onEdge, 7, TZ)).toBe(true);
		const before = new Date("2024-01-07T23:59:59+08:00");
		expect(isContentOutdated(last, before, 7, TZ)).toBe(false);
	});

	it("startOfCalendarDayInTimeZone is stable", () => {
		const d = new Date("2024-06-15T23:30:00+08:00");
		const start = startOfCalendarDayInTimeZone(d, TZ);
		expect(start.toISOString()).toBe("2024-06-15T00:00:00.000Z");
	});

	it("resolveOutdatedThresholdDays honors per-post false", () => {
		expect(resolveOutdatedThresholdDays(false, 30)).toBeUndefined();
	});

	it("resolveOutdatedThresholdDays falls back to global when post unset", () => {
		expect(resolveOutdatedThresholdDays(undefined, 30)).toBe(30);
		expect(resolveOutdatedThresholdDays(undefined, undefined)).toBeUndefined();
	});
});
