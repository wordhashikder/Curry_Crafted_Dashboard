/* Status colours follow the reference's badge map. */
const EXACT: Record<string, string> = {
  paid: "b-green", completed: "b-green", active: "b-green", verified: "b-green", accepted: "b-green", "taken forward": "b-green",
  "out for delivery": "b-amber", "ready for collection": "b-amber", "pending payment": "b-amber", "quotation prepared": "b-amber",
  "awaiting information": "b-amber", paused: "b-amber",
  processing: "b-blue", preparing: "b-blue", confirmed: "b-blue", "under review": "b-blue", "quotation sent": "b-blue", "in progress": "b-blue", "in discussion": "b-blue",
  pending: "b-gray", draft: "b-gray",
  failed: "b-red", cancelled: "b-red", refunded: "b-red", declined: "b-red", "not taking forward": "b-red", rejected: "b-red",
  new: "b-gold",
};

export function badgeClass(status: string): string {
  return EXACT[status.toLowerCase()] ?? "b-gray";
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`badge ${badgeClass(status)}`}>
      <span className="dotc" />
      {status}
    </span>
  );
}
