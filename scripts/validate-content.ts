import {
	formatValidationReport,
	validateContent,
} from "@/content-validation/validate";

const result = await validateContent(process.cwd());
const report = formatValidationReport(result);
if (report) console.log(report);

if (result.errors.length > 0) {
	process.exit(1);
}
