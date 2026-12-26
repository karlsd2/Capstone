import { beltRankOption } from "../lib/beltRanks";

export function BeltBadge({ belt }: { belt: string }) {
  const option = beltRankOption(belt);
  return <span className="inline-flex items-center gap-2 font-medium">
    <span aria-hidden="true" className="size-3 shrink-0 rounded-full border border-black/10 shadow-sm"
      style={{ background: option?.color ?? "#a1a1aa" }} />
    <span>{belt}</span>
  </span>;
}
