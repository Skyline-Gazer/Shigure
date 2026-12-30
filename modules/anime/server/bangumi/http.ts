const DEFAULT_TIMEOUT_MS = 20_000;
export const BANGUMI_MAX_ATTEMPTS = 4;
/** Enough for Bangumi JSON error bodies (description after title/status). */
export const BANGUMI_ERROR_BODY_SNIPPET_MAX = 500;
const MAX_RETRY_AFTER_MS = 60_000;
const BASE_BACKOFF_MS = 500;

export type BangumiFetchLogContext = {
	provider?: string;
	phase?: string;
	offset?: number;
	subjectId?: number;
};

export type BangumiFetchDeps = {
	fetchImpl?: typeof fetch;
	sleep?: (ms: number) => Promise<void>;
	timeoutMs?: number;
	maxAttempts?: number;
};

let defaultDeps: BangumiFetchDeps = {};

/** Test hook: inject fetch/sleep without patching global fetch. */
export function setBangumiFetchDeps(deps: BangumiFetchDeps): void {
	defaultDeps = deps;
}

export function resetBangumiFetchDeps(): void {
	defaultDeps = {};
}

function resolveDeps(deps?: BangumiFetchDeps): Required<
	Pick<BangumiFetchDeps, "fetchImpl" | "sleep" | "timeoutMs" | "maxAttempts">
> {
	const merged = { ...defaultDeps, ...deps };
	return {
		fetchImpl: merged.fetchImpl ?? fetch,
		sleep: merged.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms))),
		timeoutMs: merged.timeoutMs ?? DEFAULT_TIMEOUT_MS,
		maxAttempts: merged.maxAttempts ?? BANGUMI_MAX_ATTEMPTS,
	};
}

export function redactBangumiUrlForLog(url: string): string {
	try {
		const u = new URL(url);
		return `${u.pathname}${u.search}`;
	} catch {
		return "/<invalid-url>";
	}
}

function errorCauseCode(err: unknown): string | undefined {
	if (!err || typeof err !== "object") return undefined;
	const cause = (err as { cause?: unknown }).cause;
	if (cause && typeof cause === "object" && "code" in cause) {
		const code = (cause as { code?: unknown }).code;
		return typeof code === "string" ? code : undefined;
	}
	return undefined;
}

export function isRetryableNetworkError(err: unknown): boolean {
	if (!(err instanceof Error)) return false;
	if (err.name === "AbortError" || err.name === "TimeoutError") return true;
	const msg = err.message.toLowerCase();
	if (
		msg.includes("aborted due to timeout") ||
		msg.includes("timeouterror")
	) {
		return true;
	}
	const code = errorCauseCode(err);
	if (!code) {
		return msg.includes("fetch failed") || msg.includes("network");
	}
	if (
		code === "ECONNRESET" ||
		code === "ETIMEDOUT" ||
		code === "ENOTFOUND" ||
		code === "EAI_AGAIN" ||
		code === "ECONNREFUSED"
	) {
		return true;
	}
	if (code.startsWith("UND_ERR_")) return true;
	return false;
}

export function isRetryableHttpStatus(status: number): boolean {
	if (status === 408 || status === 429) return true;
	return status >= 500 && status <= 599;
}

export function isNonRetryableHttpStatus(status: number): boolean {
	return status === 400 || status === 401 || status === 403 || status === 404;
}

function parseRetryAfterMs(header: string | null): number | null {
	if (!header) return null;
	const secs = Number(header.trim());
	if (!Number.isNaN(secs) && secs >= 0) {
		return Math.min(secs * 1000, MAX_RETRY_AFTER_MS);
	}
	const when = Date.parse(header);
	if (!Number.isNaN(when)) {
		return Math.min(Math.max(0, when - Date.now()), MAX_RETRY_AFTER_MS);
	}
	return null;
}

function backoffWithJitter(attempt: number): number {
	const exp = BASE_BACKOFF_MS * 2 ** attempt;
	const jitter = Math.floor(Math.random() * BASE_BACKOFF_MS);
	return Math.min(exp + jitter, MAX_RETRY_AFTER_MS);
}

export class BangumiHttpError extends Error {
	readonly status: number;
	readonly bodySnippet: string;
	readonly endpoint: string;

	constructor(status: number, bodySnippet: string, endpoint: string) {
		super(
			`Bangumi upstream ${status}${bodySnippet ? `: ${bodySnippet}` : ""}`,
		);
		this.name = "BangumiHttpError";
		this.status = status;
		this.bodySnippet = bodySnippet;
		this.endpoint = endpoint;
	}
}

function logBangumiFetchEvent(
	event: "retry" | "fail",
	ctx: BangumiFetchLogContext,
	fields: Record<string, unknown>,
): void {
	console.log(
		JSON.stringify({
			event: `bangumi_fetch_${event}`,
			provider: ctx.provider ?? "bgm",
			phase: ctx.phase,
			offset: ctx.offset,
			subjectId: ctx.subjectId,
			...fields,
		}),
	);
}

export type BangumiFetchResult = {
	response: Response;
	bodyText: string;
};

/**
 * Like bangumiFetch but leaves the response body unread on success (for images/binary).
 */
export async function bangumiFetchRaw(
	url: string,
	init: RequestInit & { token?: string },
	logCtx: BangumiFetchLogContext = {},
	deps?: BangumiFetchDeps,
): Promise<Response> {
	const { fetchImpl, sleep, timeoutMs, maxAttempts } = resolveDeps(deps);
	const endpoint = redactBangumiUrlForLog(url);
	const headers: Record<string, string> = {
		Accept: "application/json",
		"User-Agent": "Shigure-AnimeGateway/1.0",
		...(init.headers as Record<string, string> | undefined),
	};
	if (init.token) headers.Authorization = `Bearer ${init.token}`;
	const { token: _token, ...fetchInit } = init;

	const started = Date.now();
	let lastErr: unknown;

	for (let attempt = 0; attempt < maxAttempts; attempt++) {
		const attemptStarted = Date.now();
		try {
			const resp = await fetchImpl(url, {
				...fetchInit,
				headers,
				signal: AbortSignal.timeout(timeoutMs),
			});

			if (resp.ok || (resp.status >= 300 && resp.status < 400)) {
				return resp;
			}

			let bodyText = "";
			try {
				bodyText = await resp.text();
			} catch (readErr) {
				lastErr = readErr;
				if (attempt < maxAttempts - 1 && isRetryableNetworkError(readErr)) {
					await sleep(backoffWithJitter(attempt));
					continue;
				}
				throw readErr;
			}

			if (
				isNonRetryableHttpStatus(resp.status) ||
				!isRetryableHttpStatus(resp.status) ||
				attempt === maxAttempts - 1
			) {
				logBangumiFetchEvent("fail", logCtx, {
					endpoint,
					httpStatus: resp.status,
					attempt: attempt + 1,
					elapsedMs: Date.now() - started,
				});
				throw new BangumiHttpError(
					resp.status,
					bodyText.slice(0, BANGUMI_ERROR_BODY_SNIPPET_MAX),
					endpoint,
				);
			}

			const retryAfter =
				parseRetryAfterMs(resp.headers.get("Retry-After")) ??
				backoffWithJitter(attempt);
			logBangumiFetchEvent("retry", logCtx, {
				endpoint,
				httpStatus: resp.status,
				attempt: attempt + 1,
				elapsedMs: Date.now() - attemptStarted,
				waitMs: retryAfter,
			});
			await sleep(retryAfter);
		} catch (err) {
			if (err instanceof BangumiHttpError) throw err;
			lastErr = err;
			if (!isRetryableNetworkError(err) || attempt === maxAttempts - 1) {
				logBangumiFetchEvent("fail", logCtx, {
					endpoint,
					errorName: err instanceof Error ? err.name : "Error",
					errorCode: errorCauseCode(err),
					attempt: attempt + 1,
					elapsedMs: Date.now() - started,
				});
				throw err;
			}
			logBangumiFetchEvent("retry", logCtx, {
				endpoint,
				errorName: err instanceof Error ? err.name : "Error",
				errorCode: errorCauseCode(err),
				attempt: attempt + 1,
				elapsedMs: Date.now() - attemptStarted,
			});
			await sleep(backoffWithJitter(attempt));
		}
	}

	throw lastErr ?? new Error("Bangumi fetch failed");
}

/**
 * Fetch with timeout, retries on transient network/HTTP errors, and safe logging.
 */
export async function bangumiFetch(
	url: string,
	init: RequestInit & { token?: string },
	logCtx: BangumiFetchLogContext = {},
	deps?: BangumiFetchDeps,
): Promise<BangumiFetchResult> {
	const { fetchImpl, sleep, timeoutMs, maxAttempts } = resolveDeps(deps);
	const endpoint = redactBangumiUrlForLog(url);
	const headers: Record<string, string> = {
		Accept: "application/json",
		"User-Agent": "Shigure-AnimeGateway/1.0",
		...(init.headers as Record<string, string> | undefined),
	};
	if (init.token) {
		headers.Authorization = `Bearer ${init.token}`;
	}
	const { token: _token, ...fetchInit } = init;

	const started = Date.now();
	let lastErr: unknown;

	for (let attempt = 0; attempt < maxAttempts; attempt++) {
		const attemptStarted = Date.now();
		try {
			const resp = await fetchImpl(url, {
				...fetchInit,
				headers,
				signal: AbortSignal.timeout(timeoutMs),
			});

			let bodyText = "";
			try {
				bodyText = await resp.text();
			} catch (readErr) {
				lastErr = readErr;
				if (attempt < maxAttempts - 1 && isRetryableNetworkError(readErr)) {
					logBangumiFetchEvent("retry", logCtx, {
						endpoint,
						attempt: attempt + 1,
						errorName: readErr instanceof Error ? readErr.name : "Error",
						errorCode: errorCauseCode(readErr),
						elapsedMs: Date.now() - attemptStarted,
						reason: "body_read",
					});
					await sleep(backoffWithJitter(attempt));
					continue;
				}
				throw readErr;
			}

			if (resp.ok) {
				return {
					response: new Response(bodyText, {
						status: resp.status,
						statusText: resp.statusText,
						headers: resp.headers,
					}),
					bodyText,
				};
			}

			if (
				isNonRetryableHttpStatus(resp.status) ||
				!isRetryableHttpStatus(resp.status) ||
				attempt === maxAttempts - 1
			) {
				logBangumiFetchEvent("fail", logCtx, {
					endpoint,
					httpStatus: resp.status,
					attempt: attempt + 1,
					elapsedMs: Date.now() - started,
				});
				throw new BangumiHttpError(
					resp.status,
					bodyText.slice(0, BANGUMI_ERROR_BODY_SNIPPET_MAX),
					endpoint,
				);
			}

			const retryAfter =
				parseRetryAfterMs(resp.headers.get("Retry-After")) ??
				backoffWithJitter(attempt);
			logBangumiFetchEvent("retry", logCtx, {
				endpoint,
				httpStatus: resp.status,
				attempt: attempt + 1,
				elapsedMs: Date.now() - attemptStarted,
				waitMs: retryAfter,
			});
			await sleep(retryAfter);
		} catch (err) {
			if (err instanceof BangumiHttpError) throw err;
			lastErr = err;
			const retryable = isRetryableNetworkError(err);
			if (!retryable || attempt === maxAttempts - 1) {
				logBangumiFetchEvent("fail", logCtx, {
					endpoint,
					errorName: err instanceof Error ? err.name : "Error",
					errorCode: errorCauseCode(err),
					attempt: attempt + 1,
					elapsedMs: Date.now() - started,
				});
				throw err;
			}
			logBangumiFetchEvent("retry", logCtx, {
				endpoint,
				errorName: err instanceof Error ? err.name : "Error",
				errorCode: errorCauseCode(err),
				attempt: attempt + 1,
				elapsedMs: Date.now() - attemptStarted,
			});
			await sleep(backoffWithJitter(attempt));
		}
	}

	logBangumiFetchEvent("fail", logCtx, {
		endpoint,
		errorName: lastErr instanceof Error ? lastErr.name : "Error",
		errorCode: errorCauseCode(lastErr),
		attempt: maxAttempts,
		elapsedMs: Date.now() - started,
	});
	throw lastErr ?? new Error("Bangumi fetch failed");
}

export async function bangumiFetchJson<T>(
	url: string,
	init: RequestInit & { token?: string },
	logCtx: BangumiFetchLogContext = {},
	deps?: BangumiFetchDeps,
): Promise<T> {
	const { bodyText } = await bangumiFetch(url, init, logCtx, deps);
	try {
		return JSON.parse(bodyText) as T;
	} catch {
		throw new BangumiHttpError(0, "invalid JSON body", logCtx.phase ?? "/");
	}
}