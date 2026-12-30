import type { APIRoute } from "astro";
import { createLlmsFullHandler } from "@/utils/llms-routes";

export const prerender = true;

export const GET: APIRoute = createLlmsFullHandler().GET;
