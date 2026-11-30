"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CalendarIcon, ClubsIcon, HomeIcon, LogoMark, NotificationIcon, OpportunitiesIcon, UserIcon } from "./icons";
import type { SessionUser } from "@/lib/supabase/types";

const checkIn = "/clubs/check-in";

export default function MobileBottomNav({ user }: { user: SessionUser | null }) {
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const swipeStart = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { dialog.current?.close(); }, [pathname]);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeAtDesktop = () => { if (desktop.matches) dialog.current?.close(); };
    desktop.addEventListener("change", closeAtDesktop);
    return () => desktop.removeEventListener("change", closeAtDesktop);
  }, []);
  const left = [{ href: "/", label: "Home", icon: HomeIcon }, { href: "/clubs", label: "Clubs", icon: ClubsIcon }];
  const right = [{ href: "/calendar", label: "Calendar", icon: CalendarIcon }, { href: "/profile", label: "Profile", icon: UserIcon }];
  const actions = [
    { href: checkIn, label: "Quick Check-in", icon: CalendarIcon },
    ...(user ? [
      { href: "/forms", label: "Forms", icon: OpportunitiesIcon },
      { href: "/clubs/manage", label: "My Clubs", icon: ClubsIcon },
      { href: "/notifications", label: "Notifications", icon: NotificationIcon },
    ] : []),
    right[1],
  ];

  const close = () => dialog.current?.close();
  const closeMenu = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  const renderItem = ({ href, label, icon: Icon }: typeof left[number]) => {
    const active = pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
    return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold ${active ? "bg-navy text-cream" : "text-muted"}`}>
      <Icon className="size-5" /><span>{label}</span>
    </Link>;
  };

  return <>
    <nav aria-label="Mobile primary navigation" className="relative z-[90] shrink-0 border-t border-line bg-card pt-1.5 pr-[max(.5rem,env(safe-area-inset-right,0px))] pb-[calc(.375rem+env(safe-area-inset-bottom,0px))] pl-[max(.5rem,env(safe-area-inset-left,0px))] shadow-lg lg:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-5 items-center">
        {left.map(renderItem)}
        <button ref={trigger} type="button" aria-label="Hatchx quick actions" aria-haspopup="dialog" aria-controls="mobile-quick-actions" aria-expanded={open}
          onClick={() => { dialog.current?.showModal(); setOpen(true); }}
          className="mx-auto -mt-5 grid size-14 place-items-center rounded-full border-2 border-card bg-navy shadow-lg ring-1 ring-powder/50 focus-visible:outline-2 focus-visible:outline-powder">
          <LogoMark variant="dark" className="size-9" />
        </button>
        {right.map(renderItem)}
      </div>
    </nav>
    <dialog ref={dialog} id="mobile-quick-actions" aria-labelledby="mobile-quick-actions-title" onClose={closeMenu}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 backdrop:bg-black/25 backdrop:backdrop-blur-[2px] lg:hidden">
      <section className="absolute inset-x-0 bottom-0 mx-auto max-h-[85dvh] max-w-lg overflow-y-auto overscroll-contain rounded-t-[28px] border border-line bg-card/85 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-xl motion-safe:animate-[quick-sheet-in_.2s_ease-out]">
        <header className="touch-none pt-2" onTouchStart={(event) => { swipeStart.current = event.touches[0]?.clientY ?? null; }}
          onTouchEnd={(event) => {
            const end = event.changedTouches[0]?.clientY;
            if (swipeStart.current !== null && end !== undefined && end - swipeStart.current > 45) close();
            swipeStart.current = null;
          }}>
          <div aria-hidden className="mx-auto h-1 w-10 rounded-full bg-muted/40" />
          <div className="flex items-center justify-between py-3">
            <h2 id="mobile-quick-actions-title" className="text-lg font-bold text-ink">Quick actions</h2>
            <button type="button" onClick={close} aria-label="Close quick actions" className="grid size-11 place-items-center rounded-full bg-content-bg text-xl text-ink">×</button>
          </div>
        </header>
        <nav aria-label="Quick actions" className="grid gap-2">
          {actions.map(({ href, label, icon: Icon }) => <Link key={href} href={href} onClick={close} className="flex min-h-11 items-center gap-3 rounded-xl border border-line bg-content-bg/60 px-4 text-sm font-semibold text-ink hover:bg-card">
            <Icon className="size-5" />{label}
          </Link>)}
        </nav>
      </section>
    </dialog>
  </>;
}
