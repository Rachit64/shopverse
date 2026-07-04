import { Suspense } from "react";

import { HomeContent } from "@/components/home-content";
import { ProductGridSkeleton } from "@/components/product-grid-skeleton";

export default function HomePage() {
  return (
    <Suspense fallback={<ProductGridSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}
