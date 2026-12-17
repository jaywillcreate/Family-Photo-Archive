"use client";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import Icon from "@/components/Icon";

export type Theme = "light" | "dark" | "system";
type ConfirmOptions = { title: string; body?: React.ReactNode; confirm: string; cancel?: string; danger?: boolean };
type Toast = { id: number; message: string; tone: "ok" | "error" };
type Ui = {
  /** A short message at the bottom of the screen. Errors stay longer. */
  toast: (message: string, tone?: Toast["tone"]) => void;
  /** Asks before something that cannot be undone. Resolves true only when the person confirms. */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  /** Runs a change and, if it fails, says so instead of failing silently. Returns undefined on failure. */
  run: <T>(work: () => Promise<T>, failure?: string) => Promise<T | undefined>;
  theme: Theme;
  setTheme: (theme: Theme) => void;
};
const UiContext = createContext<Ui | null>(null);

/** Runs before the page paints so a saved dark theme never flashes light. Kept in step with `applyTheme`. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("fpa-theme");if(t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.dataset.theme="dark"}catch(e){}`;
function applyTheme(theme: Theme) {
  const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

/**
 * A modal dialog on the browser's own <dialog>: focus is held inside, Escape closes it,
 * and the page behind cannot be reached until it is closed.
 */
export function Modal({ title, onClose, children, footer, small, busy }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; small?: boolean; busy?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current; if (!d) return;
    const opener = document.activeElement as HTMLElement | null;
    if (!d.open) d.showModal();
    return () => { if (d.open) d.close(); opener?.focus?.(); };
  }, []);
  return (
    <dialog ref={ref} className={"fpa-modal" + (small ? " fpa-modal--sm" : "")} aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current && !busy) onClose(); }}>
      <div className="fpa-dialog">
        <div className="fpa-dialog__head">
          <h2 id={titleId} className="fpa-dialog__title" style={{ margin: 0 }}>{title}</h2>
          <button type="button" className="fpa-btn fpa-btn--icon fpa-btn--ghost fpa-btn--sm" aria-label="Close" disabled={busy} onClick={onClose}><Icon name="close" /></button>
        </div>
        {children}
        {footer ? <div className="fpa-dialog__foot">{footer}</div> : null}
      </div>
    </dialog>
  );
}

export function UiProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [ask, setAsk] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);
  const [theme, setThemeState] = useState<Theme>("system");
  const next = useRef(1);

  useEffect(() => {
    let saved: Theme = "system";
    try { const t = localStorage.getItem("fpa-theme"); if (t === "light" || t === "dark") saved = t; } catch {}
    setThemeState(saved);
  }, []);
  useEffect(() => {
    applyTheme(theme);
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)"), on = () => applyTheme("system");
    mq.addEventListener("change", on); return () => mq.removeEventListener("change", on);
  }, [theme]);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback<Ui["toast"]>((message, tone = "ok") => {
    const id = next.current++;
    setToasts((t) => [...t.slice(-2), { id, message, tone }]);
    window.setTimeout(() => dismiss(id), tone === "error" ? 8000 : 4000);
  }, [dismiss]);
  const confirm = useCallback<Ui["confirm"]>((options) => new Promise<boolean>((resolve) => setAsk({ ...options, resolve })), []);
  const run = useCallback<Ui["run"]>(async (work, failure = "That did not work") => {
    try { return await work(); } catch (e) {
      const why = e instanceof Error && e.message ? e.message : typeof (e as { message?: unknown })?.message === "string" ? (e as { message: string }).message : "";
      toast(why ? `${failure}. ${why}` : `${failure}. Try again.`, "error");
      return undefined;
    }
  }, [toast]);
  const setTheme = useCallback((t: Theme) => { setThemeState(t); try { if (t === "system") localStorage.removeItem("fpa-theme"); else localStorage.setItem("fpa-theme", t); } catch {} }, []);
  const answer = (ok: boolean) => { ask?.resolve(ok); setAsk(null); };

  const value = useMemo(() => ({ toast, confirm, run, theme, setTheme }), [toast, confirm, run, theme, setTheme]);
  return (
    <UiContext.Provider value={value}>
      {children}
      {ask ? (
        <Modal small title={ask.title} onClose={() => answer(false)} footer={<>
          <button type="button" className="fpa-btn" onClick={() => answer(false)}>{ask.cancel ?? "Cancel"}</button>
          <button type="button" className={"fpa-btn " + (ask.danger ? "fpa-btn--danger" : "fpa-btn--ink")} onClick={() => answer(true)}>{ask.confirm}</button>
        </>}>
          {ask.body ? <div className="fpa-dialog__body">{ask.body}</div> : null}
        </Modal>
      ) : null}
      <div className="fpa-toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="fpa-toast" data-tone={t.tone}>
            <Icon name={t.tone === "error" ? "alert" : "check"} />
            <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{t.message}</span>
            <button type="button" onClick={() => dismiss(t.id)}>Dismiss</button>
          </div>
        ))}
      </div>
    </UiContext.Provider>
  );
}

export function useUi() {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error("useUi needs a UiProvider above it");
  return ctx;
}
