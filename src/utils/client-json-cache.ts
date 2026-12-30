export type ClientCacheEnvelope<T> = {
	data: T;
	fetchedAt: number;
};

export function readClientJsonCache<T>(
	prefix: string,
	key: string,
	ttlMs: number,
): { fresh: T | null; stale: ClientCacheEnvelope<T> | null } {
	try {
		const raw = localStorage.getItem(prefix + key);
		if (!raw) return { fresh: null, stale: null };
		const entry = JSON.parse(raw) as ClientCacheEnvelope<T>;
		if (!entry.data || typeof entry.fetchedAt !== "number") {
			return { fresh: null, stale: null };
		}
		const age = Date.now() - entry.fetchedAt;
		if (age < ttlMs) return { fresh: entry.data, stale: entry };
		return { fresh: null, stale: entry };
	} catch {
		return { fresh: null, stale: null };
	}
}

export function writeClientJsonCache<T>(
	prefix: string,
	key: string,
	data: T,
): void {
	try {
		localStorage.setItem(
			prefix + key,
			JSON.stringify({
				data,
				fetchedAt: Date.now(),
			} satisfies ClientCacheEnvelope<T>),
		);
	} catch {
		/* quota */
	}
}

export function removeClientJsonCache(prefix: string, key: string): void {
	try {
		localStorage.removeItem(prefix + key);
	} catch {
		/* ignore */
	}
}

export function formatCacheTimestamp(fetchedAt: number): string {
	const date = new Date(fetchedAt);
	const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
