import Link from "next/link";

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display font-extrabold tracking-[-0.02em] leading-none whitespace-nowrap ${className}`}>
      <span className="wordmark-fold">Brand Anything</span>
    </span>
  );
}

export function Lockup({ size = 36, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/mark.svg" alt="" width={size} height={size} className={dark ? "" : "tile-shadow"} />
      <Wordmark className={dark ? "text-paper" : "text-ink"} />
    </Link>
  );
}
