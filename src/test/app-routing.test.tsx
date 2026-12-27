import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { getRouter } from "@/router";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("transfers the initial query snapshot without sharing clients between requests", async () => {
    const server = getRouter();
    const client = getRouter();
    const snapshot = { desks: null, failed: true, updatedAt: null };
    server.options.context.queryClient.setQueryData(["live-desks"], snapshot);
    expect(client.options.context.queryClient.getQueryData(["live-desks"])).toBeUndefined();
    const dehydrated = await server.options.dehydrate?.();
    if (!dehydrated) throw new Error("Missing query snapshot");
    await client.options.hydrate?.(dehydrated);
    expect(client.options.context.queryClient.getQueryData(["live-desks"])).toEqual(snapshot);
  });

  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
});
