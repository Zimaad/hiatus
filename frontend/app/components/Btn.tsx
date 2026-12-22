"use client";
import Link from "next/link";
import type { ButtonHTMLAttributes, PointerEvent, ReactNode } from "react";

function track(event: PointerEvent<HTMLElement>) {
  const box = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--x", `${event.clientX - box.left}px`);
  event.currentTarget.style.setProperty("--y", `${event.clientY - box.top}px`);
}

export function Btn({ className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} onPointerEnter={track} onPointerLeave={track} className={`btn ${className}`} />;
}

export function BtnLink({ href, className = "", children }: { href: string; className?: string; children: ReactNode }) {
  return <Link href={href} onPointerEnter={track} onPointerLeave={track} className={`btn ${className}`}>{children}</Link>;
}
