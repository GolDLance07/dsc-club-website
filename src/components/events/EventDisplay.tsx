import React from "react";

/** Splits an ISO date into display parts for large editorial date blocks. */
function getDateParts(iso?: string): { day: string; month: string; year: string } | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return {
    day: d.toLocaleDateString("en-IN", { day: "2-digit" }),
    month: d.toLocaleDateString("en-IN", { month: "short" }).toUpperCase(),
    year: String(d.getFullYear()),
  };
}

/** Large day number with month/year underneath; "TBA" when the date is missing. */
export function DateBlock({ iso, tone = "dark", size = "lg" }: { iso?: string; tone?: "dark" | "light"; size?: "md" | "lg" }) {
  const parts = getDateParts(iso);
  if (!parts) {
    return <span className={`block font-mono text-sm font-bold ${tone === "light" ? "text-slate-300" : "text-slate-500"}`}>TBA</span>;
  }
  return (
    <time dateTime={iso} className="block font-mono">
      <span
        className={`block font-black leading-none tracking-tight ${
          size === "lg" ? "text-4xl sm:text-6xl" : "text-3xl sm:text-4xl"
        } ${tone === "light" ? "text-white" : "text-slate-900"}`}
      >
        {parts.day}
      </span>
      <span
        className={`block mt-1 text-[11px] sm:text-xs font-bold tracking-[0.15em] ${
          tone === "light" ? "text-blue-300" : "text-wb-blue"
        }`}
      >
        {parts.month} {parts.year}
      </span>
    </time>
  );
}

/** Event status pill: text plus a shape that differs per state, so it never relies on colour alone. */
export function StatusLabel({ label, archived, tone = "dark" }: { label: string; archived: boolean; tone?: "dark" | "light" }) {
  const open = label === "REGISTRATIONS OPEN";
  const toneCls =
    tone === "light"
      ? archived
        ? "border-slate-500 text-slate-300"
        : open
        ? "border-blue-300 text-blue-200"
        : "border-amber-300 text-amber-200"
      : archived
      ? "border-slate-300 text-slate-600 bg-slate-50"
      : open
      ? "border-wb-blue text-wb-blue bg-blue-50"
      : "border-amber-300 text-amber-800 bg-amber-50";
  const dotCls = archived
    ? "rounded-sm bg-current"
    : open
    ? "rounded-full bg-current"
    : "rounded-full border border-current";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider whitespace-nowrap ${toneCls}`}
    >
      <span aria-hidden="true" className={`size-1.5 ${dotCls}`} />
      {label}
    </span>
  );
}
