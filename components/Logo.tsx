export function SparkleMark({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={className}
      aria-hidden="true"
      fill="none"
    >
      <defs>
        <linearGradient id="kk-spark" x1="5" y1="3" x2="35" y2="37" gradientUnits="userSpaceOnUse">
          <stop stopColor="#DBFBFF" />
          <stop offset="0.45" stopColor="#8FE9FF" />
          <stop offset="1" stopColor="#B9A2FF" />
        </linearGradient>
        <linearGradient id="kk-spark-2" x1="20" y1="20" x2="38" y2="34" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFE4D6" />
          <stop offset="1" stopColor="#FFB59D" />
        </linearGradient>
      </defs>
      <path
        d="M18.6 2.4c1.2 9.3 7.1 15.2 16.4 16.4-9.3 1.2-15.2 7.1-16.4 16.4C17.4 25.9 11.5 20 2.2 18.8 11.5 17.6 17.4 11.7 18.6 2.4Z"
        fill="url(#kk-spark)"
      />
      <path
        d="M32.6 25.8c.5 3.7 2.8 6 6.5 6.5-3.7.5-6 2.8-6.5 6.5-.5-3.7-2.8-6-6.5-6.5 3.7-.5 6-2.8 6.5-6.5Z"
        fill="url(#kk-spark-2)"
      />
    </svg>
  );
}

export function Logo({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <span className={`logo ${className}`}>
      <span className="logo__mark">
        <SparkleMark />
      </span>
      <span className="logo__type">
        <span className="logo__word">kirakii</span>
        {!compact && <span className="logo__sub">photobooth</span>}
      </span>
    </span>
  );
}
