/** A small festive divider: a gold hairline, a snowflake and a hairline. Decorative only. */
export function Flourish({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`flourish ${className}`}>
      <span className="flourish-line" />
      <span className="flourish-gem">❄</span>
      <span className="flourish-line flourish-line-r" />
    </div>
  );
}
