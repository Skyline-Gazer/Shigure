import {
	calendarDaysBetweenInTimeZone,
	isContentOutdated,
} from "@/utils/outdated-days";

export function initOutdatedCard(timeZone: string): void {
	const card = document.getElementById("outdated-card");
	if (!card) return;

	card.classList.add("hidden");
	const textEl = document.getElementById("days-ago-text");
	if (textEl) textEl.textContent = "";
	document.getElementById("outdated-warning")?.classList.add("hidden");

	const dateStr = card.dataset.date;
	const thresholdRaw = card.dataset.threshold;
	if (!dateStr || !thresholdRaw) return;

	const threshold = Number(thresholdRaw);
	if (!Number.isFinite(threshold) || threshold <= 0) return;

	const lastModified = new Date(dateStr);
	if (Number.isNaN(lastModified.getTime())) return;

	const now = new Date();
	if (!isContentOutdated(lastModified, now, threshold, timeZone)) {
		return;
	}

	card.classList.remove("hidden");

	const daysDiff = calendarDaysBetweenInTimeZone(lastModified, now, timeZone);

	if (daysDiff >= 1 && textEl?.dataset.template) {
		textEl.textContent = `，${textEl.dataset.template.replace("{days}", String(daysDiff))}`;
		document.getElementById("outdated-warning")?.classList.remove("hidden");
	}
}

export function registerOutdatedCardLifecycle(timeZone: string): void {
	const run = () => initOutdatedCard(timeZone);
	if (!window.__outdatedCardLifecycle) {
		window.__outdatedCardLifecycle = true;
		document.addEventListener("astro:page-load", run);
		document.addEventListener("swup:contentReplaced", run);
	}
	run();
}
