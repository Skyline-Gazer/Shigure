import { describe, expect, it } from "vitest";
import {
	contentHashEtag,
	ifNoneMatchSatisfied,
	manifestEtag,
	parseEntityTag,
	splitIfNoneMatch,
	strongEtagFromOpaque,
} from "./public-etag";

const REV = "a1b2c3d4e5f6789012345678901234567890abcdef1234567890abcdef123456";
const HASH = "3a3dca2570ca12b5e5b481196708c41a54d869d0e80de97c6d5b737beab8f45c";

describe("public-etag", () => {
	it("builds manifest etag from revision", () => {
		expect(manifestEtag(REV)).toBe(`"${REV}"`);
	});

	it("builds index/chunk etag from content hash", () => {
		expect(contentHashEtag(HASH)).toBe(`"${HASH}"`);
		expect(contentHashEtag("not-hex")).toBeNull();
	});

	it("parses weak and strong entity-tags", () => {
		expect(parseEntityTag(`"${HASH}"`)).toEqual({
			weak: false,
			opaque: HASH,
		});
		expect(parseEntityTag(`W/"${HASH}"`)).toEqual({
			weak: true,
			opaque: HASH,
		});
	});

	it("splits comma-separated If-None-Match lists", () => {
		expect(splitIfNoneMatch(`W/"${HASH}", "${REV}", "other"`)).toEqual([
			`W/"${HASH}"`,
			`"${REV}"`,
			`"other"`,
		]);
	});

	it("matches strong If-None-Match to resource etag", () => {
		const etag = contentHashEtag(HASH);
		expect(etag).not.toBeNull();
		if (!etag) return;
		expect(ifNoneMatchSatisfied(`"${HASH}"`, etag)).toBe(true);
		expect(ifNoneMatchSatisfied(`W/"${HASH}"`, etag)).toBe(true);
		expect(ifNoneMatchSatisfied(`"${REV}"`, etag)).toBe(false);
	});

	it("matches wildcard and multiple tags", () => {
		const etag = manifestEtag(REV);
		expect(etag).not.toBeNull();
		if (!etag) return;
		expect(ifNoneMatchSatisfied("*", etag)).toBe(true);
		expect(ifNoneMatchSatisfied(`"x", "${REV}"`, etag)).toBe(true);
	});

	it("rejects broken legacy body-slice etags with embedded quotes", () => {
		expect(parseEntityTag('159-{"schema1fdb5f"}"')).toBeNull();
		const good = manifestEtag(REV);
		expect(good).not.toBeNull();
		if (!good) return;
		expect(ifNoneMatchSatisfied('159-{"schema1fdb5f"}"', good)).toBe(false);
	});
});
