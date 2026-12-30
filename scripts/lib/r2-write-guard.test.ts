import { describe, expect, it } from "vitest";
import {
	createWriteGuardedBucket,
	isKeyAllowedForWrite,
	R2WriteScopeError,
} from "./r2-write-guard";

function mockInner(): R2Bucket & { puts: string[] } {
	const puts: string[] = [];
	return {
		puts,
		head: async () => null,
		get: async () => null,
		put: async (key: string) => {
			puts.push(key);
		},
		delete: async () => {},
		list: async () => ({ objects: [], truncated: false }),
	} as unknown as R2Bucket & { puts: string[] };
}

describe("createWriteGuardedBucket", () => {
	it("allows writes under preview public prefix only", async () => {
		const inner = mockInner();
		const bucket = createWriteGuardedBucket(inner, [
			"public/bgm-integration-preview/",
		]);
		await bucket.put(
			"public/bgm-integration-preview/821993/manifest.json",
			"{}",
		);
		expect(inner.puts).toHaveLength(1);
	});

	it("rejects writes to shared meta", async () => {
		const inner = mockInner();
		const bucket = createWriteGuardedBucket(inner, [
			"public/bgm-integration-preview/",
		]);
		await expect(
			bucket.put("meta/bgm/image_sources.json", "{}"),
		).rejects.toBeInstanceOf(R2WriteScopeError);
		expect(inner.puts).toHaveLength(0);
	});

	it("rejects production public layer", async () => {
		expect(
			isKeyAllowedForWrite("public/bgm/821993/manifest.json", [
				"public/bgm-integration-preview/",
			]),
		).toBe(false);
	});
});
