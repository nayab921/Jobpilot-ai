"use client";

import { Mail, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { disconnectGmail, syncReplies } from "@/app/reply-actions";

const NOTICES: Record<string, { ok: boolean; text: string }> = {
  connected: { ok: true, text: "Gmail connected. Checking for replies…" },
  cancelled: { ok: false, text: "Gmail wasn't connected. You can try again any time." },
  failed: { ok: false, text: "Couldn't connect Gmail. Try again." },
  "no-permission": { ok: false, text: "Tick the Gmail permission on Google's screen so JobPilot can read replies." },
  "not-configured": { ok: false, text: "Gmail isn't set up on this site yet." },
};

function ago(iso: string | null): string {
  if (!iso) return "not checked yet";
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "checked just now";
  if (mins < 60) return `checked ${mins} min ago`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `checked ${hours} h ago` : `checked ${Math.round(hours / 24)} d ago`;
}

/** Connect Gmail, or show the connection and check for replies (by itself once an hour while the page is open). */
export function GmailBar(props: { connected: boolean; email: string | null; lastSyncAt: string | null; notice: string | null }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(props.notice ? NOTICES[props.notice] ?? null : null);
  const [expired, setExpired] = useState(false);
  const [pending, start] = useTransition();
  const started = useRef(false);

  function check() {
    start(async () => {
      const r = await syncReplies();
      if (!r.ok) {
        setExpired(Boolean(r.expired));
        setMessage({ ok: false, text: r.error });
        return;
      }
      setMessage({
        ok: true,
        text: r.found
          ? `Found ${r.found} new repl${r.found === 1 ? "y" : "ies"}${r.moved ? `; moved ${r.moved} application${r.moved === 1 ? "" : "s"} to a new stage` : ""}.`
          : "No new replies.",
      });
      router.refresh();
    });
  }

  useEffect(() => {
    if (!props.connected || started.current) return;
    const stale = !props.lastSyncAt || Date.now() - new Date(props.lastSyncAt).getTime() > 60 * 60_000;
    if (!stale) return;
    const timer = setTimeout(() => {
      started.current = true;
      check();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.connected, props.lastSyncAt]);

  const connectButton = (label: string) => (
    <a href="/api/gmail/connect"
      className="inline-flex h-9 items-center gap-2 rounded-lg bg-green px-3.5 text-[13.5px] font-semibold text-white hover:bg-green-strong dark:text-paper">
      <Mail size={15} /> {label}
    </a>
  );

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <Mail size={17} className="text-green" aria-hidden="true" />
        {props.connected ? (
          <>
            <p className="min-w-0 flex-1 text-[13.5px]">
              <span className="font-medium">Company replies from {props.email}</span>{" "}
              <span className="text-muted">· {pending ? "checking…" : ago(props.lastSyncAt)}</span>
            </p>
            {expired ? connectButton("Connect Gmail again") : (
              <button type="button" onClick={check} disabled={pending}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] font-medium text-ink-soft hover:text-ink disabled:opacity-60">
                <RefreshCw size={14} className={pending ? "animate-spin" : ""} /> Check now
              </button>
            )}
            <button type="button" onClick={() => start(async () => { await disconnectGmail(); router.refresh(); })}
              className="text-[12.5px] font-medium text-muted hover:text-ink">Disconnect</button>
          </>
        ) : (
          <>
            <p className="min-w-0 flex-1 text-[13.5px]">
              <span className="font-medium">See company replies here.</span>{" "}
              <span className="text-ink-soft">Connect Gmail (read-only) and JobPilot finds replies from the companies you applied to, and moves each application to the right stage.</span>
            </p>
            {connectButton("Connect Gmail")}
          </>
        )}
      </div>
      {message ? <p role="status" className={message.ok ? "text-[13px] text-green-strong" : "text-[13px] text-rose"}>{message.text}</p> : null}
    </div>
  );
}
