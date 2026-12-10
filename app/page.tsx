import { Hero } from "@/components/Hero";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 pt-6">
        <span className="display text-3xl text-tomato">Penance</span>
        <span className="text-sm uppercase tracking-widest">Est. today &middot; Verdicts final*</span>
      </header>
      <Hero />
      <footer className="mx-auto w-full max-w-5xl px-5 pb-8 text-sm">
        *Not legally binding. Nobody has actually been sentenced. Please do your push-ups anyway.
      </footer>
    </main>
  );
}
