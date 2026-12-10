import type { ReferenceCard } from "@brand-anything/core";
import { SelectCard } from "./motion-kit";
import { Preview, type BrandLook } from "./previews";

export function RefCard({
  card,
  brand,
  selected,
  order,
  blocked,
  onToggle,
  onBlocked,
}: {
  card: ReferenceCard;
  brand: BrandLook;
  selected: boolean;
  order?: number;
  blocked?: boolean;
  onToggle: () => void;
  onBlocked?: () => void;
}) {
  return (
    <SelectCard selected={selected} order={order} blocked={blocked} onSelect={onToggle} onBlocked={onBlocked} className="p-2.5">
      <Preview card={card} brand={brand} />
      <div className="px-1.5 pb-1 pt-3">
        <p className="font-semibold">{card.title}</p>
        <p className="mt-0.5 text-sm leading-snug text-graphite">{card.blurb}</p>
      </div>
    </SelectCard>
  );
}
