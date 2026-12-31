import {
	formatValidationReport,
	validateContent,
} from "@/content-validation/validate";
import { resolveContentRoot } from "./resolve-content-root";

const result = await validateContent(resolveContentRoot());
const report = formatValidationReport(result);
if (report) console.log(report);

if (result.errors.length > 0) {
	process.exit(1);
}
