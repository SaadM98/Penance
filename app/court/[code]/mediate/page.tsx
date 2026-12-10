import { MediatorRoom } from "@/components/mediate/MediatorRoom";

export default async function MediatePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <MediatorRoom code={code} />;
}
