import { describe, expect, it } from "vitest";
import { runPortableAgwWriter } from "./writer";

describe("runPortableAgwWriter", () => {
	it("skips when gateway disabled in manifest", async () => {
		const result = await runPortableAgwWriter(
			{
				AGW_R2_ACCESS_KEY_ID: "x",
				AGW_R2_SECRET_ACCESS_KEY: "y",
				AGW_R2_BUCKET: "b",
				CLOUDFLARE_ACCOUNT_ID: "a".repeat(32),
			},
			{
				version: 1,
				gatewayEnabled: false,
				syncIntervalHours: 24,
			},
		);
		expect(result.status).toBe("skipped");
	});
});