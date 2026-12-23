export function CoachAvatar({ name, src, size = "md" }: { name: string; src?: string; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "size-9 text-xs", md: "size-16 text-xl", lg: "size-12 text-sm" } as const;
  const initials = name.split(" ").filter(Boolean).map(part => part[0]).slice(0, 2).join("").toUpperCase() || "C";
  return <div className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-emerald-100 font-bold text-emerald-800 ${sizes[size]}`}>
    {src ? <img src={src} alt={`${name} profile picture`} className="size-full object-cover" /> : <span aria-hidden="true">{initials}</span>}
  </div>;
}
