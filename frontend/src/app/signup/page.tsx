import { Suspense } from "react";

import { SignupContent } from "@/components/signup-content";

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupContent />
    </Suspense>
  );
}
