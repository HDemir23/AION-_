"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LLMSetupRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/llm");
  }, [router]);
  return null;
}
