export function TransactionDirection({ direction }: { direction?: string }) {
  const label = direction === "INCOMING" ? "Incoming" : direction === "OUTGOING"
    ? "Outgoing" : direction === "SELF_TRANSFER" ? "Self-transfer" : "Unavailable";
  return (
    <span className={`transaction-direction ${direction?.toLowerCase() ?? "unknown"}`}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {direction === "INCOMING" ? <path d="M18 6 6 18M6 8v10h10" />
          : direction === "OUTGOING" ? <path d="M6 18 18 6M8 6h10v10" />
            : direction === "SELF_TRANSFER" ? <path d="M4 8h16m-4-4 4 4-4 4M20 16H4m4-4-4 4 4 4" />
              : <path d="M6 12h12" />}
      </svg>
      {label}
    </span>
  );
}