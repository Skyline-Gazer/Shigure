import type { AgwBindings, AgwManifest } from "@anime/types";
import { loadAgwManifest } from "../manifest";
import {
	isAgwRuntimeEnabled,
	runAgwPortableSyncComplete,
} from "../sync/run";
import { readS3R2ConfigFromEnv, S3R2Bucket } from "./s3-r2-bucket";

export type PortableWriterResult =
	| { status: "success"; message: string }
	| { status: "skipped"; message: string }
	| { status: "failed"; message: string };

function bindingsFromEnv(
	env: Record<string, string | undefined>,
	bucket: S3R2Bucket,
): AgwBindings {
	return {
		ANIME_CACHE: bucket as unknown as R2Bucket,
		BANGUMI_ACCESS_TOKEN: env.BANGUMI_ACCESS_TOKEN,
		MAL_CLIENT_ID: env.MAL_CLIENT_ID,
		AGW_UPSTREAM_BGM: env.AGW_UPSTREAM_BGM,
		AGW_UPSTREAM_MAL: env.AGW_UPSTREAM_MAL,
		BGM_PUBLIC_GC_DRY_RUN: env.BGM_PUBLIC_GC_DRY_RUN ?? "1",
		AGW_RESET_SYNC: env.AGW_RESET_SYNC,
	};
}

export async function runPortableAgwWriter(
	env: Record<string, string | undefined>,
	manifestOverride?: AgwManifest,
): Promise<PortableWriterResult> {
	const manifest = manifestOverride ?? loadAgwManifest();
	if (!manifest.gatewayEnabled) {
		return {
			status: "skipped",
			message: "Anime gateway disabled in manifest (pure blog mode).",
		};
	}
	const s3Config = readS3R2ConfigFromEnv(env);
	if (!s3Config) {
		return {
			status: "failed",
			message:
				"R2 S3 env incomplete (AGW_R2_ACCESS_KEY_ID, AGW_R2_SECRET_ACCESS_KEY, AGW_R2_BUCKET, and endpoint or CLOUDFLARE_ACCOUNT_ID).",
		};
	}
	const bucket = new S3R2Bucket(s3Config);
	const agwEnv = bindingsFromEnv(env, bucket);
	try {
		if (!isAgwRuntimeEnabled(manifest, agwEnv)) {
			return {
				status: "skipped",
				message: "No anime data sources enabled in manifest.",
			};
		}
		if (manifest.bangumi && !env.BANGUMI_ACCESS_TOKEN?.trim()) {
			return {
				status: "failed",
				message: "Bangumi enabled but BANGUMI_ACCESS_TOKEN is missing.",
			};
		}
		if (manifest.mal && !env.MAL_CLIENT_ID?.trim()) {
			return {
				status: "failed",
				message: "MAL enabled but MAL_CLIENT_ID is missing.",
			};
		}
		const owner =
			env.AGW_WRITER_LOCK_OWNER?.trim() || `gha-${Date.now().toString(36)}`;
		const result = await runAgwPortableSyncComplete(agwEnv, manifest, owner);
		return result.ok
			? { status: "success", message: result.message }
			: { status: "failed", message: result.message };
	} finally {
		bucket.close();
	}
}