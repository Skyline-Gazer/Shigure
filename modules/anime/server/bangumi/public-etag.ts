const ETAG_OPAQUE_RE = /^[\x21\x23-\x7E]+$/;

export function strongEtagFromOpaque(opaque: string): string | null {
	const tag = opaque.trim();
	if (!tag || !ETAG_OPAQUE_RE.test(tag)) return null;
	return `"${tag}"`;
}

export function manifestEtag(revision: string): string | null {
	return strongEtagFromOpaque(revision);
}

export function contentHashEtag(hash: string): string | null {
	if (!/^[a-f0-9]{64}$/.test(hash)) return null;
	return strongEtagFromOpaque(hash);
}

type ParsedEtag = { weak: boolean; opaque: string };

/** Parse one `entity-tag` production (strong or weak). */
export function parseEntityTag(value: string): ParsedEtag | null {
	const trimmed = value.trim();
	if (!trimmed || trimmed === "*") return null;
	const weak = trimmed.startsWith("W/");
	const quoted = weak ? trimmed.slice(2).trim() : trimmed;
	if (!quoted.startsWith('"') || !quoted.endsWith('"') || quoted.length < 2) {
		return null;
	}
	const opaque = quoted.slice(1, -1);
	if (!opaque || !ETAG_OPAQUE_RE.test(opaque)) return null;
	return { weak, opaque };
}

/** Split `If-None-Match` list (comma-separated entity-tags). */
export function splitIfNoneMatch(header: string): string[] {
	const parts: string[] = [];
	let current = "";
	let inQuotes = false;
	for (let i = 0; i < header.length; i++) {
		const ch = header[i];
		if (ch === undefined) break;
		if (ch === '"') inQuotes = !inQuotes;
		if (ch === "," && !inQuotes) {
			if (current.trim()) parts.push(current.trim());
			current = "";
			continue;
		}
		current += ch;
	}
	if (current.trim()) parts.push(current.trim());
	return parts;
}

/** Weak comparison (RFC 9110) for `If-None-Match`. */
export function ifNoneMatchSatisfied(
	ifNoneMatch: string | null,
	resourceEtag: string,
): boolean {
	if (!ifNoneMatch) return false;
	const trimmed = ifNoneMatch.trim();
	if (trimmed === "*") return true;

	const resource = parseEntityTag(resourceEtag);
	if (!resource) return false;

	for (const part of splitIfNoneMatch(trimmed)) {
		if (part === "*") return true;
		const candidate = parseEntityTag(part);
		if (!candidate) continue;
		if (candidate.opaque === resource.opaque) return true;
	}
	return false;
}

export function notModifiedResponse(etag: string): Response {
	return new Response(null, {
		status: 304,
		headers: { ETag: etag },
	});
}
