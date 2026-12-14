import type { Metadata } from "next";
import { ReviewsModule } from "@/components/reviews/reviews-module";
import { apiRequest, getCurrentStaff, OFFLINE_MESSAGE } from "@/lib/api";
import { NO_FILTERS, type ReviewList } from "@/lib/reviews";

export const metadata: Metadata = { title: "Reviews" };

/** Reviews module: customer reviews from the database, approved or rejected through the FastAPI reviews API. */
export default async function ReviewsPage() {
  const [res, me] = await Promise.all([apiRequest<ReviewList & { error?: string }>(`/api/admin/reviews?status=${NO_FILTERS.status}`), getCurrentStaff()]);
  if (res.status === 403) {
    return (
      <div className="card">
        <div className="empty">
          <h4>No access to Reviews</h4>
          <p>{res.data.error ?? "Your role doesn't have access to this."}</p>
        </div>
      </div>
    );
  }
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  // Only the Super Admin may switch the homepage section on or off (the backend enforces it; the switch mirrors it).
  const canSwitch = Boolean(me.staff && me.staff.role === "Super Admin");
  return <ReviewsModule initial={res.data} canSwitch={canSwitch} />;
}
