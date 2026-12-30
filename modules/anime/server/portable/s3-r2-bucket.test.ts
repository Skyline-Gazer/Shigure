import { describe, expect, it } from "vitest";
import { readS3R2ConfigFromEnv } from "./s3-r2-bucket";

describe("readS3R2ConfigFromEnv", () => {
	it("builds endpoint from account id when omitted", () => {
		const cfg = readS3R2ConfigFromEnv({
			AGW_R2_ACCESS_KEY_ID: "a",
			AGW_R2_SECRET_ACCESS_KEY: "b",
			AGW_R2_BUCKET: "site-223-anime",
			CLOUDFLARE_ACCOUNT_ID: "a".repeat(32),
		});
		expect(cfg?.endpoint).toBe(
			`https://${"a".repeat(32)}.r2.cloudflarestorage.com`,
		);
		expect(cfg?.bucket).toBe("site-223-anime");
	});

	it("returns null when credentials incomplete", () => {
		expect(
			readS3R2ConfigFromEnv({
				AGW_R2_BUCKET: "x",
			}),
		).toBeNull();
	});
});