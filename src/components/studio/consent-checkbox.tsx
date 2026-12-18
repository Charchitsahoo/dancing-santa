import Link from "next/link";

interface ConsentCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** The gate before any photo is processed. Unticking it removes the photo again. */
export function ConsentCheckbox({ checked, onChange }: ConsentCheckboxProps) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-snow/15 bg-forest-900/70 p-4 transition-colors hover:border-snow/30 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/60">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 size-5 shrink-0 cursor-pointer accent-gold-400"
      />
      <span className="text-sm leading-relaxed sm:text-base">
        <span className="font-semibold">The person in this photo has said yes</span> to being turned
        into a dancing Santa. I understand the photo is processed on my device and is not uploaded.{" "}
        <Link href="/privacy" className="text-gold-300 underline-offset-4 hover:underline">
          Privacy details
        </Link>
      </span>
    </label>
  );
}
