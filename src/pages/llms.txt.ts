import type { APIRoute } from "astro";
import { createLlmsTxtHandler } from "@/utils/llms-routes";

export const prerender = true;

export const GET: APIRoute = createLlmsTxtHandler().GET;
