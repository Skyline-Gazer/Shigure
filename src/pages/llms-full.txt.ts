import { createLlmsFullHandler } from "@/utils/llms-routes";

export const prerender = true;

export const GET = createLlmsFullHandler().GET;