import Link from "next/link";
import { NewCourtForm } from "@/components/court/NewCourtForm";

export default function NewCourtPage() {
  return (
    <main className="mx-auto w-full max-w-xl px-5 py-10">
      <Link href="/" className="underline">
        &larr; Back to the lobby
      </Link>
      <h1 className="display mb-6 mt-4 text-5xl text-tomato">Open a Court</h1>
      <NewCourtForm />
    </main>
  );
}
