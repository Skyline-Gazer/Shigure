import { beforeEach, describe, expect, it, vi } from "vitest";
import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { readS3R2ConfigFromEnv, S3R2Bucket } from "./s3-r2-bucket";

const mockSend = vi.hoisted(() => vi.fn());

vi.mock("@aws-sdk/client-s3", async (importOriginal) => {
	const mod = await importOriginal<typeof import("@aws-sdk/client-s3")>();
	return {
		...mod,
		S3Client: vi.fn(function S3ClientMock(this: {
			send: typeof mockSend;
			destroy: () => void;
		}) {
			this.send = mockSend;
			this.destroy = () => {};
		}),
	};
});

const baseConfig = {
	endpoint: "https://account.r2.cloudflarestorage.com",
	region: "auto",
	bucket: "site-223-anime",
	accessKeyId: "key",
	secretAccessKey: "secret",
};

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

describe("S3R2Bucket.list", () => {
	beforeEach(() => {
		mockSend.mockReset();
	});

	it("maps ListObjectsV2 pages to R2 list shape", async () => {
		mockSend.mockResolvedValueOnce({
			Contents: [
				{ Key: "public/bgm/u/indexes/aa.json" },
				{ Key: "public/bgm/u/indexes/bb.json" },
			],
			IsTruncated: true,
			NextContinuationToken: "page-2",
		});

		const bucket = new S3R2Bucket(baseConfig);
		const page = await bucket.list({
			prefix: "public/bgm/u/indexes/",
			limit: 200,
		});

		expect(page.objects).toEqual([
			{ key: "public/bgm/u/indexes/aa.json" },
			{ key: "public/bgm/u/indexes/bb.json" },
		]);
		expect(page.truncated).toBe(true);
		expect(page.cursor).toBe("page-2");

		const cmd = mockSend.mock.calls[0]?.[0] as ListObjectsV2Command;
		expect(cmd.input).toMatchObject({
			Bucket: "site-223-anime",
			Prefix: "public/bgm/u/indexes/",
			MaxKeys: 200,
		});

		mockSend.mockResolvedValueOnce({
			Contents: [{ Key: "public/bgm/u/indexes/cc.json" }],
			IsTruncated: false,
		});
		const page2 = await bucket.list({
			prefix: "public/bgm/u/indexes/",
			limit: 200,
			cursor: "page-2",
		});
		expect(page2.objects).toEqual([{ key: "public/bgm/u/indexes/cc.json" }]);
		expect(page2.truncated).toBe(false);
		expect(page2.cursor).toBeUndefined();
	});
});