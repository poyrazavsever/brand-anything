import Link from "next/link";
import { APPLICATIONS, GROUP_LABELS, REFERENCES, STEPS } from "@brand-anything/core";
import { Lockup } from "@/components/logo";

export default function Home() {
  const groups = Object.entries(GROUP_LABELS);
  return (
    <main className="flex-1">
      <section className="bg-ink text-paper">
        <div className="mx-auto max-w-6xl px-6 pt-8 pb-24">
          <nav className="flex items-center justify-between">
            <Lockup size={36} dark />
            <div className="flex items-center gap-6">
              <Link href="/kits" className="text-sm text-stock hover:text-paper">
                Kitlerin
              </Link>
              <a
                href="https://github.com/poyrazavsever/brand-anything"
                className="text-sm text-stock hover:text-paper"
              >
                GitHub →
              </a>
            </div>
          </nav>

          <div className="mt-20 grid items-center gap-12 md:grid-cols-[1.3fr_1fr]">
            <div>
              <p className="text-sm uppercase tracking-[0.18em] text-stock">Açık kaynak brand kit orkestratörü</p>
              <h1 className="mt-5 font-display text-5xl font-extrabold leading-[0.95] tracking-tight md:text-7xl">
                Fikrini anlat.
                <br />
                <span className="wordmark-fold">Markan hazır.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg text-stock">
                {REFERENCES.length} referans arasından seç ya da hazır logonu yükle; logo, palet, tipografi, maskot, uygulama ikonu, baskıya hazır
                kartvizitten tişörte kadar mockup&apos;lar ve bir marka kılavuzu al. Claude Code, Codex ve Antigravity ile
                çalışır.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link
                  href="/studio"
                  className="rounded-full bg-signal px-6 py-3 font-semibold text-ink transition hover:brightness-110"
                >
                  Kitimi oluştur
                </Link>
                <code className="rounded-full border border-graphite px-5 py-3 text-sm text-stock">
                  Claude Code · Codex · Antigravity
                </code>
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/app-icon.png"
              alt="Brand Anything app icon — a black cat peeking at a dog-eared page"
              className="mx-auto w-full max-w-sm"
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="font-display text-3xl font-extrabold">{STEPS.length} adımda kimlik</h2>
        <p className="mt-2 text-graphite">
          Ne istediğini bilmesen de olur — {REFERENCES.length}+ referans kartı zevkini bizim yerimize söylüyor.
        </p>
        <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.id} className="rounded-2xl border border-line bg-white/60 p-5">
              <span className="font-display text-sm font-extrabold text-signal">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-2 font-semibold">{s.title}</p>
              <p className="mt-1 text-sm text-graphite">{s.question}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-line bg-white/50">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="font-display text-3xl font-extrabold">{APPLICATIONS.length} çıktı, baskıya hazır</h2>
          <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {groups.map(([g, label]) => (
              <div key={g}>
                <p className="text-xs uppercase tracking-[0.16em] text-graphite">{label}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {APPLICATIONS.filter((a) => a.group === g).map((a) => (
                    <span key={a.id} className="rounded-full border border-line bg-paper px-3 py-1 text-sm">
                      {a.name}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="bg-ink py-10 text-center text-sm text-stock">
        MIT · Brand Anything — idea in, brand kit out.
      </footer>
    </main>
  );
}
