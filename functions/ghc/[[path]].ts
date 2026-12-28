/// <reference path="../../src/env.d.ts" />
import { handleGhcRequest } from "@ghc/server/handler";

export const onRequest: PagesFunction = (context) =>
	handleGhcRequest(context.request, context.env, {
		waitUntil: (promise) => context.waitUntil(promise),
	});