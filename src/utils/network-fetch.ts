export function isRetriableHttpStatus(status: number): boolean {
	return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

export function isAbortError(err: unknown): boolean {
	return (
		(typeof DOMException !== "undefined" &&
			err instanceof DOMException &&
			err.name === "AbortError") ||
		(err instanceof Error && err.name === "AbortError")
	);
}

/**
 * At most one automatic retry for network errors, timeouts, and recoverable HTTP statuses.
 * Aborted requests are never retried.
 */
export async function fetchWithOneRetry(
	input: RequestInfo | URL,
	init?: RequestInit,
): Promise<Response> {
	const signal = init?.signal;
	const attempt = async (): Promise<Response> => {
		return fetch(input, init);
	};

	try {
		if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
		const response = await attempt();
		if (!isRetriableHttpStatus(response.status)) {
			return response;
		}
		if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
		return attempt();
	} catch (err) {
		if (isAbortError(err) || signal?.aborted) throw err;
		return attempt();
	}
}

export async function fetchJsonWithOneRetry<T>(
	url: string,
	init?: RequestInit,
): Promise<T> {
	const response = await fetchWithOneRetry(url, init);
	if (!response.ok) {
		const body = await response.text().catch(() => "");
		throw new Error(
			`HTTP ${response.status}${body ? `: ${body.slice(0, 120)}` : ""}`,
		);
	}
	return response.json() as Promise<T>;
}
