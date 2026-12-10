"use client";

import { use } from "react";
import { CourtView } from "@/components/court/CourtView";

export default function CourtPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-8">
      <CourtView code={code.toUpperCase()} />
    </main>
  );
}
