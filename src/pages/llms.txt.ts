import { createLlmsTxtHandler } from "@/utils/llms-routes";

export const prerender = true;

export const GET = createLlmsTxtHandler().GET;