import { ChevronDown, Repeat2 } from "lucide-react"
import { labels, type AuthUser, type UserRole } from "../lib/mockAuth"
import { legalDocuments } from "./Legal"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
  DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent,
} from "./ui/dropdown-menu"

export function RoleSwitcher({ user, avatarUrl, detail, onProfile, onLogout, onRoleSwitch }: {
  user: AuthUser
  avatarUrl?: string
  detail?: string
  onProfile?: () => void
  onLogout: () => void
  onRoleSwitch?: (role: UserRole) => void
}) {
  return <DropdownMenu>
    <DropdownMenuTrigger aria-label="User profile" data-role-switcher-trigger
      className="flex shrink-0 items-center gap-1 rounded-xl p-1 hover:bg-zinc-100">
      <span className="grid size-8 place-items-center overflow-hidden rounded-full bg-zinc-900 text-xs font-semibold text-white">
        {avatarUrl ? <img src={avatarUrl} alt="" className="size-full object-cover" /> : user.name.split(" ").map(part => part[0]).slice(0, 2).join("")}
      </span>
      <ChevronDown data-role-switcher-chevron className="size-4 text-zinc-600" />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-64 max-w-[90vw] rounded-xl bg-white p-2 text-zinc-900">
      <DropdownMenuLabel className="break-words">{user.name}
        <span className="block text-xs font-normal text-zinc-600">{detail || labels[user.role]}</span>
      </DropdownMenuLabel>
      {onProfile && <DropdownMenuItem onSelect={onProfile}>My profile</DropdownMenuItem>}
      {user.roles.length > 1 && onRoleSwitch && <>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="gap-2"><Repeat2 className="size-4" /> Switch Workspace</DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="bg-white text-zinc-900">
            {user.roles.filter(role => role !== user.role).map(role =>
              <DropdownMenuItem key={role} onSelect={() => onRoleSwitch(role)}>{labels[role]}</DropdownMenuItem>)}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </>}
      <DropdownMenuSeparator />
      {legalDocuments.map(({ id, title, icon: Icon }) => (
        <DropdownMenuItem asChild key={id}>
          <a href={`?legal=${id}`} target="_blank" rel="noopener">
            <Icon aria-hidden="true" />{title}<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={onLogout}>Sign out</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
}
