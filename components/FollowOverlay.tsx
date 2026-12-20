"use client";

import { useEffect, useId, useRef, useState } from "react";

import SocialLinks from "@/components/SocialLinks";
import { site } from "@/lib/site";

import styles from "./FollowOverlay.module.css";

/**
 * "Follow @yiddiweller" in the footer, and behind it the profiles, alone on a
 * black screen.
 *
 * Deliberately not a `<dialog>` opened with `showModal()`. That lifts the panel
 * into the browser's top layer, above everything the page can stack — the
 * site's own cursor included, which replaces the native pointer on a mouse —
 * so the screen would open with no pointer on it at all. It is an ordinary
 * fixed layer instead, under the cursor, and does a modal's work itself:
 * everything else inert, the page held still, Escape closes, focus moves in
 * and comes back to the button that opened it.
 *
 * The links are in the server-rendered HTML whether or not it is open.
 */
export default function FollowOverlay() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const titleId = useId();

  useEffect(() => {
    const node = panel.current;
    if (!open || !node) return;
    const opener = trigger.current;

    // Inert every sibling of the panel and of each of its ancestors: the whole
    // page except this one layer, which keeps Tab and the screen reader inside.
    const quieted: Element[] = [];
    for (let el: Element = node; el !== document.body && el.parentElement; el = el.parentElement) {
      for (const sibling of Array.from(el.parentElement.children)) {
        if (sibling === el || sibling.hasAttribute("inert")) continue;
        sibling.setAttribute("inert", "");
        quieted.push(sibling);
      }
    }

    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";

    closer.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
      for (const el of quieted) el.removeAttribute("inert");
      root.style.overflow = overflow;
      opener?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={styles.trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(true)}
      >
        Follow {site.handle}
      </button>

      <div
        ref={panel}
        id={panelId}
        className={styles.overlay}
        data-open={open}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <button
          ref={closer}
          type="button"
          className={styles.close}
          aria-label="Close"
          onClick={() => setOpen(false)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M5 5 19 19M19 5 5 19" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
          </svg>
        </button>

        <div className={styles.body}>
          <h2 id={titleId} className={styles.title}>
            Follow {site.handle}
          </h2>
          <SocialLinks />
        </div>
      </div>
    </>
  );
}
