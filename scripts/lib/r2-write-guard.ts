export class R2WriteScopeError extends Error {
	constructor(
		readonly key: string,
		readonly allowedPrefixes: readonly string[],
	) {
		super(
			`R2 write denied for key "${key}" (allowed: ${allowedPrefixes.join(", ")})`,
		);
		this.name = "R2WriteScopeError";
	}
}

export function isKeyAllowedForWrite(
	key: string,
	allowedPrefixes: readonly string[],
): boolean {
	return allowedPrefixes.some(
		(prefix) => key === prefix || key.startsWith(prefix),
	);
}

/** Wrap an R2 bucket so put/delete only succeed under allowed key prefixes. */
export function createWriteGuardedBucket(
	inner: R2Bucket,
	allowedPrefixes: readonly string[],
): R2Bucket {
	const guarded = {
		head: (key: string) => inner.head(key),
		get: (key: string) => inner.get(key),
		put: async (
			key: string,
			value: string | ReadableStream | ArrayBuffer | null,
			options?: R2PutOptions,
		) => {
			if (!isKeyAllowedForWrite(key, allowedPrefixes)) {
				throw new R2WriteScopeError(key, allowedPrefixes);
			}
			return inner.put(key, value, options);
		},
		delete: async (keys: string | string[]) => {
			const list = Array.isArray(keys) ? keys : [keys];
			for (const key of list) {
				if (!isKeyAllowedForWrite(key, allowedPrefixes)) {
					throw new R2WriteScopeError(key, allowedPrefixes);
				}
			}
			if (Array.isArray(keys)) {
				for (const key of keys) await inner.delete(key);
				return;
			}
			return inner.delete(keys);
		},
		list: (options?: R2ListOptions) => inner.list(options),
	};
	return guarded as R2Bucket;
}
