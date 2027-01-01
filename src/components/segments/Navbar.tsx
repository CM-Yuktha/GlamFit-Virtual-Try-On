"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { m } from "motion/react";
import { FiMenu, FiX, FiLogOut, FiArrowUpRight } from "react-icons/fi";
import { Brand } from "@/components/layout/Brand";
import { LiquidGlass } from "@/components/layout/LiquidGlass";
import { createClient } from "@/lib/supabase/client";

export function Navbar({ signedIn = false }: { signedIn?: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const menuRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      const { error } = await createClient().auth.signOut({ scope: "local" });
      if (error) throw error;
      setOpen(false);
      router.replace("/");
      router.refresh();
    } catch {
      setError("Could not sign out. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <header className="site-header">
      <LiquidGlass />
      <div className="container header-inner">
        <Brand />
        <span className="nav-edition technical" aria-hidden="true">
          THE VIRTUAL ATELIER
        </span>
        <button
          ref={menuRef}
          type="button"
          className="icon-button menu-button"
          aria-expanded={open}
          aria-controls="main-navigation"
          aria-label={open ? "Close navigation" : "Open navigation"}
          onClick={() => setOpen(!open)}
        >
          {open ? <FiX /> : <FiMenu />}
        </button>
        <nav
          id="main-navigation"
          className="nav-links"
          data-open={open}
          aria-label="Main navigation"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
              menuRef.current?.focus();
            }
          }}
        >
          <LiquidGlass className="menu-glass" />
          <Link
            className="nav-link"
            href="/"
            aria-current={pathname === "/" ? "page" : undefined}
            onClick={() => setOpen(false)}
          >
            Home
            {pathname === "/" && <ActiveIndicator />}
          </Link>
          <Link
            className="nav-link"
            href="/select"
            aria-current={
              ["/select", "/tryon", "/clothes"].includes(pathname)
                ? "page"
                : undefined
            }
            onClick={() => setOpen(false)}
          >
            The studios
            {["/select", "/tryon", "/clothes"].includes(pathname) && (
              <ActiveIndicator />
            )}
          </Link>
          {signedIn ? (
            <>
              <Link
                className="nav-link"
                href="/looks"
                aria-current={pathname === "/looks" ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                My looks
                {pathname === "/looks" && <ActiveIndicator />}
              </Link>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={signOut}
                disabled={busy}
              >
                <FiLogOut aria-hidden="true" />
                {busy ? "Signing out…" : "Sign out"}
              </button>
            </>
          ) : (
            <>
              <Link
                className="nav-link"
                href="/loginsignup"
                aria-current={pathname === "/loginsignup" ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                Sign in
                {pathname === "/loginsignup" && <ActiveIndicator />}
              </Link>
              <Link
                className="button button-primary button-small"
                href="/loginsignup?mode=signup"
                onClick={() => setOpen(false)}
              >
                Get started <FiArrowUpRight aria-hidden="true" />
              </Link>
            </>
          )}
          {error && (
            <span role="alert" className="text-xs text-rose-300">
              {error}
            </span>
          )}
        </nav>
      </div>
    </header>
  );
}

function ActiveIndicator() {
  return (
    <m.span
      className="nav-active"
      initial={{ scaleX: 0, opacity: 0 }}
      animate={{ scaleX: 1, opacity: 1 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      aria-hidden="true"
    />
  );
}
