import {
	DeleteObjectCommand,
	GetObjectCommand,
	HeadObjectCommand,
	ListObjectsV2Command,
	PutObjectCommand,
	S3Client,
} from "@aws-sdk/client-s3";

export type S3R2BucketConfig = {
	endpoint: string;
	region: string;
	bucket: string;
	accessKeyId: string;
	secretAccessKey: string;
};

function stripEtag(etag: string | undefined): string | undefined {
	if (!etag) return undefined;
	return etag.replace(/^"|"$/g, "");
}

function quoteEtag(etag: string): string {
	const trimmed = etag.replace(/^"|"$/g, "");
	return `"${trimmed}"`;
}

function isNotFound(error: unknown): boolean {
	if (typeof error !== "object" || error === null) return false;
	const name = "name" in error ? String((error as { name?: string }).name) : "";
	if (name === "NotFound" || name === "NoSuchKey") return true;
	const meta =
		"$metadata" in error
			? (error as { $metadata?: { httpStatusCode?: number } }).$metadata
			: undefined;
	return meta?.httpStatusCode === 404;
}

function isPreconditionFailed(error: unknown): boolean {
	if (typeof error !== "object" || error === null) return false;
	const meta =
		"$metadata" in error
			? (error as { $metadata?: { httpStatusCode?: number } }).$metadata
			: undefined;
	return meta?.httpStatusCode === 412;
}

/** R2 bucket accessed via the S3-compatible API (GitHub Actions portable writer). */
export class S3R2Bucket {
	readonly #client: S3Client;
	readonly #bucket: string;

	constructor(config: S3R2BucketConfig) {
		this.#bucket = config.bucket;
		this.#client = new S3Client({
			region: config.region,
			endpoint: config.endpoint,
			credentials: {
				accessKeyId: config.accessKeyId,
				secretAccessKey: config.secretAccessKey,
			},
			forcePathStyle: true,
			maxAttempts: 3,
		});
	}

	close(): void {
		this.#client.destroy();
	}

	async head(key: string): Promise<R2Object | null> {
		try {
			const res = await this.#client.send(
				new HeadObjectCommand({ Bucket: this.#bucket, Key: key }),
			);
			const etag = stripEtag(res.ETag);
			return etag ? ({ etag } as R2Object) : ({} as R2Object);
		} catch (error) {
			if (isNotFound(error)) return null;
			throw error;
		}
	}

	async get(key: string): Promise<R2ObjectBody | null> {
		try {
			const res = await this.#client.send(
				new GetObjectCommand({ Bucket: this.#bucket, Key: key }),
			);
			if (!res.Body) return null;
			const bytes = await res.Body.transformToByteArray();
			const text = new TextDecoder().decode(bytes);
			return {
				text: async () => text,
				json: async () => JSON.parse(text) as unknown,
			} as unknown as R2ObjectBody;
		} catch (error) {
			if (isNotFound(error)) return null;
			throw error;
		}
	}

	async put(
		key: string,
		value: string | ArrayBuffer | ArrayBufferView,
		options?: R2PutOptions,
	): Promise<void> {
		const body =
			typeof value === "string"
				? value
				: value instanceof ArrayBuffer
					? new Uint8Array(value)
					: new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
		const contentType =
			options?.httpMetadata?.contentType ?? "application/octet-stream";
		try {
			await this.#client.send(
				new PutObjectCommand({
					Bucket: this.#bucket,
					Key: key,
					Body: body,
					ContentType: contentType,
					...(options?.onlyIfNoneMatch === "*"
						? { IfNoneMatch: "*" }
						: {}),
					...(options?.onlyIfMatch
						? { IfMatch: quoteEtag(options.onlyIfMatch) }
						: {}),
				}),
			);
		} catch (error) {
			if (isPreconditionFailed(error)) {
				throw new Error(`R2 precondition failed for ${key}`);
			}
			throw error;
		}
	}

	async delete(key: string): Promise<void> {
		await this.#client.send(
			new DeleteObjectCommand({ Bucket: this.#bucket, Key: key }),
		);
	}

	/** R2-compatible listing for portable writer (BGM public GC). */
	async list(options: {
		prefix?: string;
		limit?: number;
		cursor?: string;
	}): Promise<R2Objects> {
		const res = await this.#client.send(
			new ListObjectsV2Command({
				Bucket: this.#bucket,
				Prefix: options.prefix,
				MaxKeys: options.limit,
				ContinuationToken: options.cursor,
			}),
		);
		const objects = (res.Contents ?? [])
			.map((entry) => entry.Key)
			.filter((key): key is string => typeof key === "string" && key.length > 0)
			.map((key) => ({ key }) as R2Object);
		return {
			objects,
			truncated: res.IsTruncated === true,
			...(res.IsTruncated && res.NextContinuationToken
				? { cursor: res.NextContinuationToken }
				: {}),
		};
	}
}

export function readS3R2ConfigFromEnv(
	env: Record<string, string | undefined>,
): S3R2BucketConfig | null {
	const accessKeyId = env.AGW_R2_ACCESS_KEY_ID?.trim();
	const secretAccessKey = env.AGW_R2_SECRET_ACCESS_KEY?.trim();
	const bucket = env.AGW_R2_BUCKET?.trim();
	if (!accessKeyId || !secretAccessKey || !bucket) {
		return null;
	}
	let endpoint = env.AGW_R2_S3_ENDPOINT?.trim();
	const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim();
	if (!endpoint && accountId) {
		endpoint = `https://${accountId}.r2.cloudflarestorage.com`;
	}
	if (!endpoint) {
		return null;
	}
	const region = env.AGW_R2_S3_REGION?.trim() || "auto";
	return { endpoint, region, bucket, accessKeyId, secretAccessKey };
}