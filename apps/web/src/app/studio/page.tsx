import { Lockup } from "@/components/logo";
import { Wizard } from "@/components/wizard";

export const metadata = { title: "Studio — Brand Anything" };

export default function StudioPage() {
  return (
    <main className="flex-1">
      <header className="mx-auto flex max-w-6xl justify-center px-6 pt-8 pb-5">
        <Lockup size={40} />
      </header>
      <Wizard />
    </main>
  );
}
