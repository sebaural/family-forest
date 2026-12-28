"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { DemoContext } from "@/components/demo/demo-context";
import { TreeWorkspace } from "@/components/tree/TreeWorkspace";
import { DEMO_TREE_ID } from "@/lib/demo/demo-family";
import { demoLink } from "@/lib/demo/demo-link";
import { createDemoStore } from "@/lib/demo/demo-store";
import { trpc } from "@/trpc/client";

/**
 * The real tree workspace on a sample tree. Its own tRPC and query clients
 * replace the app's, so nothing here reaches the server, and each visit gets a
 * fresh store.
 */
export function DemoTree({ signedIn }: { signedIn: boolean }) {
  const [{ client, queryClient, initialData }] = useState(() => {
    const store = createDemoStore();
    return {
      client: trpc.createClient({ links: [demoLink(store)] }),
      queryClient: new QueryClient({
        defaultOptions: {
          // The data is in memory: always reachable, never stale, no point retrying.
          queries: { staleTime: Infinity, retry: false, networkMode: "always" },
          mutations: { networkMode: "always" },
        },
      }),
      initialData: {
        tree: store.trees.get(),
        membersPage: store.members.list(),
        relationships: store.relationships.list(),
      },
    };
  });

  return (
    <DemoContext.Provider value={{ signedIn }}>
      <trpc.Provider client={client} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}>
          <TreeWorkspace treeId={DEMO_TREE_ID} realtime={null} initialData={initialData} />
        </QueryClientProvider>
      </trpc.Provider>
    </DemoContext.Provider>
  );
}
