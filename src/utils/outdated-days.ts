/**
 * Calendar-day difference in a site IANA timezone (not raw ms / 86400000).
 */
export function startOfCalendarDayInTimeZone(
	date: Date,
	timeZone: string,
): Date {
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).formatToParts(date);
	const year = Number(parts.find((p) => p.type === "year")?.value);
	const month = Number(parts.find((p) => p.type === "month")?.value);
	const day = Number(parts.find((p) => p.type === "day")?.value);
	// UTC midnight of the local calendar date — stable anchor for day arithmetic
	return new Date(Date.UTC(year, month - 1, day));
}

export function calendarDaysBetweenInTimeZone(
	from: Date,
	to: Date,
	timeZone: string,
): number {
	const startFrom = startOfCalendarDayInTimeZone(from, timeZone).getTime();
	const startTo = startOfCalendarDayInTimeZone(to, timeZone).getTime();
	return Math.floor((startTo - startFrom) / 86_400_000);
}

export function isContentOutdated(
	lastModified: Date,
	now: Date,
	thresholdDays: number,
	timeZone: string,
): boolean {
	if (thresholdDays <= 0) return false;
	const age = calendarDaysBetweenInTimeZone(lastModified, now, timeZone);
	return age >= thresholdDays;
}

export function resolveOutdatedThresholdDays(
	postOutdated: number | false | undefined,
	globalThreshold: number | undefined,
): number | undefined {
	if (postOutdated === false) return undefined;
	if (typeof postOutdated === "number" && postOutdated > 0) {
		return postOutdated;
	}
	if (typeof globalThreshold === "number" && globalThreshold > 0) {
		return globalThreshold;
	}
	return undefined;
}
