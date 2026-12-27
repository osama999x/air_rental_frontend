import Link from "next/link";

export function BrandMark({
  href = "/",
  tone = "light",
  compact = false,
}: {
  href?: string;
  tone?: "light" | "dark";
  compact?: boolean;
}) {
  const word = tone === "dark" ? "text-white" : "text-navy";
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
    >
      <img
        src="/brand/rentencil-mark.png"
        alt=""
        className={compact ? "h-8 w-8 object-contain" : "h-9 w-9 object-contain"}
      />
      <span className={`font-semibold tracking-tight ${compact ? "text-sm" : "text-base"} ${word}`}>
        Rentencil
      </span>
    </Link>
  );
}

export function BrandLockup({ className = "h-28 w-auto" }: { className?: string }) {
  return (
    <img
      src="/brand/rentencil-logo.png"
      alt="Rentencil. Manage, Rent, Grow"
      className={className}
    />
  );
}
