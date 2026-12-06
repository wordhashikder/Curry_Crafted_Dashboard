import type { Metadata } from "next";
import { DashboardHome } from "@/components/dashboard-home";
import { getDashboardRaw, OFFLINE_MESSAGE } from "@/lib/api";
import { toDashboardData } from "@/lib/dashboard-data";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const res = await getDashboardRaw();
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <DashboardHome data={toDashboardData(res.data)} />;
}
