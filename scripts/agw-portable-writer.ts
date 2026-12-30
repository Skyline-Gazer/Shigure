/**
 * AGW portable writer — GitHub Actions / local ops (S3 R2 API, no Worker sync).
 */
import { runPortableAgwWriter } from "../modules/anime/server/portable/writer";

async function main(): Promise<void> {
	const result = await runPortableAgwWriter(process.env);
	console.log(JSON.stringify({ ...result, at: new Date().toISOString() }));
	if (result.status === "failed") {
		process.exit(1);
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
