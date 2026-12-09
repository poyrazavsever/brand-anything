import { Lockup } from "@/components/logo";
import { Wizard } from "@/components/wizard";

export const metadata = { title: "Studio — Brand Anything" };

export default function StudioPage() {
  return (
    <main className="flex-1">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 pt-6">
        <Lockup size={32} />
      </header>
      <Wizard />
    </main>
  );
}
