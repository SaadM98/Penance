"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { JoinForm } from "@/components/court/JoinForm";

function JoinContent() {
  const router = useRouter();
  const initialCode = useSearchParams().get("code") ?? "";
  return <JoinForm initialCode={initialCode} onJoined={(court) => router.push(`/court/${court.code}`)} />;
}

export default function JoinPage() {
  return (
    <main className="mx-auto w-full max-w-xl px-5 py-10">
      <Link href="/" className="underline">
        &larr; Back to the lobby
      </Link>
      <h1 className="display mb-6 mt-4 text-5xl text-mustard">Join a Court</h1>
      <Suspense fallback={<p role="status">Fetching the guest list...</p>}>
        <JoinContent />
      </Suspense>
    </main>
  );
}
