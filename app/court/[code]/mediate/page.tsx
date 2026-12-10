import { Suspense } from "react";
import { MediatorRoom } from "@/components/mediate/MediatorRoom";

async function MediateRoute({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <MediatorRoom code={code} />;
}

export default function MediatePage({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={<p className="display p-8 text-3xl">The Mediator is putting on their robe...</p>}>
      <MediateRoute params={params} />
    </Suspense>
  );
}
