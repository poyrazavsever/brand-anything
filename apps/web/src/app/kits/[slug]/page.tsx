import { Suspense } from "react";
import { KitViewer } from "@/components/kit-viewer";

export const metadata = { title: "Kit — Brand Anything" };

// The viewer reads the slug and the kit on the client, from the localhost-only API.
export default function KitPage() {
  return (
    <Suspense>
      <KitViewer />
    </Suspense>
  );
}
