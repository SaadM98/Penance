import { Suspense } from "react";
import { CourtView } from "@/components/court/CourtView";

async function CourtRoute({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <CourtView code={code.toUpperCase()} />;
}

export default function CourtPage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-8">
      <Suspense fallback={<p className="display text-3xl">Calling the court to order...</p>}>
        <CourtRoute params={params} />
      </Suspense>
    </main>
  );
}
