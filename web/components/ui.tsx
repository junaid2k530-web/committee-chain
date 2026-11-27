import type { ButtonHTMLAttributes, ReactNode } from "react";
import { NETWORK, STATUS } from "@/lib/contracts";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "quiet" | "danger" }) {
  const styles = {
    primary: "bg-leaf text-white hover:bg-[#185943] disabled:bg-line disabled:text-muted",
    quiet: "bg-surface text-ink border border-line hover:border-ink/40 disabled:text-muted disabled:border-line",
    danger: "bg-ink text-white hover:bg-black disabled:bg-line disabled:text-muted",
  }[variant];
  return (
    <button
      {...props}
      className={`inline-flex min-h-11 items-center justify-center rounded-md px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${styles} ${className}`}
    />
  );
}

export function StatusChip({ status }: { status: number }) {
  const s = STATUS[status] ?? "Unknown";
  const style =
    s === "Open" ? "bg-turn-soft text-[#7a5205]" : s === "Active" ? "bg-leaf/10 text-leaf" : "bg-line/60 text-muted";
  const label = s === "Open" ? "Open to join" : s === "Active" ? "Running" : "Finished";
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${style}`}>{label}</span>;
}

export function Panel({ title, children, aside }: { title?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-surface">
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          {aside}
        </div>
      )}
      <div className="px-4 py-4 sm:px-5">{children}</div>
    </section>
  );
}

export function NotDeployed() {
  return (
    <Panel title="Contracts not deployed yet">
      <p className="max-w-prose text-muted">
        There are no contract addresses for <strong className="text-ink">{NETWORK}</strong>. From the repo root run{" "}
        <code className="rounded bg-paper px-1.5 py-0.5 text-ink">npm run deploy</code>, then{" "}
        <code className="rounded bg-paper px-1.5 py-0.5 text-ink">npm run sync</code>, and restart this app.
      </p>
    </Panel>
  );
}
