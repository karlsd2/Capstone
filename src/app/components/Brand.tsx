export const systemName = "TaekFlow"
export const logoUrl = `${import.meta.env.BASE_URL}taekflow.png`

export function Logo({ className, decorative = false }: { className: string; decorative?: boolean }) {
  return <img src={logoUrl} alt={decorative ? "" : systemName} width={1536} height={1024}
    className={`shrink-0 object-contain ${className}`} />
}

export function MobileBrand({ role }: { role: string }) {
  return <span className="flex items-center gap-1 lg:hidden">
    <Logo className="h-8 w-auto" />
    <span className="hidden text-sm font-semibold text-[#001d46] min-[350px]:block min-[480px]:hidden">{role}</span>
  </span>
}

export function Brand({ subtitle, inverse = false }: { subtitle?: string; inverse?: boolean }) {
  return <span className="inline-flex items-center gap-2">
    <Logo decorative className="h-11 w-auto" />
    <span className="flex flex-col text-left">
      <span className={`text-xl font-extrabold leading-tight tracking-tight ${inverse ? "text-white" : "text-[#001d46]"}`}>
        {systemName}
      </span>
      {subtitle && <span className={`text-xs ${inverse ? "text-zinc-300" : "text-slate-600"}`}>{subtitle}</span>}
    </span>
  </span>
}
