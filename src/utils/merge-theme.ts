type Patch<T> = T extends readonly unknown[]
	? T
	: T extends object
		? { [K in keyof T]?: Patch<T[K]> }
		: T;

function record(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function overlay(base: unknown, value: unknown): unknown {
	if (!record(base) || !record(value)) return value;
	const result = { ...base };
	for (const [key, item] of Object.entries(value)) {
		result[key] = overlay(base[key], item);
	}
	return result;
}

export function mergeTheme<T>(base: T, patch: Patch<NoInfer<T>>): T {
	return overlay(base, patch) as T;
}
