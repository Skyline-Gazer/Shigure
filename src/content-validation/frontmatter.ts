import type { ZodType } from "astro/zod";

const DATE_FIELD_NAMES = new Set(["published", "updated"]);

/**
 * Coerce frontmatter date fields the way Astro content layer does (Date objects for Zod).
 */
export function coerceFrontmatterDates(data: Record<string, unknown>): {
	data: Record<string, unknown>;
	invalidDateFields: string[];
} {
	const out = { ...data };
	const invalid: string[] = [];
	for (const [key, value] of Object.entries(out)) {
		if (!DATE_FIELD_NAMES.has(key) || value === undefined || value === null) {
			continue;
		}
		if (value instanceof Date) {
			if (Number.isNaN(value.getTime())) invalid.push(key);
			continue;
		}
		const parsed = new Date(value as string | number);
		if (Number.isNaN(parsed.getTime())) {
			invalid.push(key);
		} else {
			out[key] = parsed;
		}
	}
	return { data: out, invalidDateFields: invalid };
}

export function validateFrontmatter<T>(
	schema: ZodType<T>,
	data: Record<string, unknown>,
): { ok: true; data: T } | { ok: false; zodMessage: string } {
	const result = schema.safeParse(data);
	if (!result.success) {
		return { ok: false, zodMessage: result.error.message };
	}
	return { ok: true, data: result.data };
}

export function findUnknownFrontmatterKeys(
	raw: Record<string, unknown>,
	knownKeys: ReadonlySet<string>,
): string[] {
	return Object.keys(raw).filter((key) => !knownKeys.has(key));
}

/** Suggest the closest known key name (simple edit distance). */
export function suggestKnownKey(
	unknown: string,
	knownKeys: Iterable<string>,
): string | undefined {
	let best: string | undefined;
	let bestDist = Number.POSITIVE_INFINITY;
	for (const candidate of knownKeys) {
		const d = levenshtein(unknown.toLowerCase(), candidate.toLowerCase());
		if (d < bestDist && d <= 3) {
			bestDist = d;
			best = candidate;
		}
	}
	return best;
}

function levenshtein(a: string, b: string): number {
	if (a === b) return 0;
	const m = a.length;
	const n = b.length;
	if (m === 0) return n;
	if (n === 0) return m;
	const row = new Array<number>(n + 1);
	for (let j = 0; j <= n; j++) row[j] = j;
	for (let i = 1; i <= m; i++) {
		let prev = row[0];
		row[0] = i;
		for (let j = 1; j <= n; j++) {
			const tmp = row[j];
			const cost = a[i - 1] === b[j - 1] ? 0 : 1;
			row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + cost);
			prev = tmp;
		}
	}
	return row[n];
}
