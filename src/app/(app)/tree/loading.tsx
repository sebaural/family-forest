import { TreeLoading } from "@/components/tree/TreeLoading";

/** Covers /tree (which forwards to the latest tree) and /tree/[treeId]. */
export default function Loading() {
  return <TreeLoading />;
}
