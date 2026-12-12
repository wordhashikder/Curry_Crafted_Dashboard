import { callApi } from "@/lib/client-api";

/*
 * Delivery Management: delivery days, time slots, order cut-offs, delivery charges and minimum orders.
 * The backend stores money in pence and weekdays as 0 = Sunday ... 6 = Saturday. The form edits pounds as text.
 */

export type RangeMoney = { minOrderPence: number | null; chargePence: number | null; freeOverPence: number | null };
export type DeliverySettings = {
  delivery: { chilled: RangeMoney; frozen: RangeMoney };
  chilledSchedule: {
    deliveryWeekdays: number[];
    slots: { id: string; label: string }[];
    capacityPerSlot: number | null;
    cutoffHour: number | null;
    cutoffDaysBefore: number | null;
    horizonDays: number | null;
  };
  updatedAt: string | null;
  updatedBy: string | null;
};

export type MoneyForm = { min: string; charge: string; freeOver: string };
export type DeliveryForm = {
  chilled: MoneyForm;
  frozen: MoneyForm;
  weekdays: number[];
  slots: { id: string; label: string }[];
  capacity: string;
  cutoffHour: string;
  cutoffDaysBefore: string;
  horizonDays: string;
};

/** Monday first, as people read a week. The number is the backend's weekday (0 = Sunday). */
export const WEEKDAYS: { value: number; label: string }[] = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
  { value: 0, label: "Sunday" },
];

export const pounds = (pence: number | null): string => (pence === null ? "" : (pence / 100).toFixed(2));

/** "12.50" -> 1250. Empty or not a valid amount -> null (the caller decides what that means). */
export function toPence(text: string): number | null {
  const t = text.trim().replace(/^£/, "");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}

export function hourText(h: number): string {
  const suffix = h >= 12 ? "pm" : "am";
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}${suffix}`;
}

const moneyForm = (m: RangeMoney): MoneyForm => ({ min: pounds(m.minOrderPence), charge: pounds(m.chargePence), freeOver: pounds(m.freeOverPence) });

export function toForm(s: DeliverySettings): DeliveryForm {
  const c = s.chilledSchedule;
  return {
    chilled: moneyForm(s.delivery.chilled),
    frozen: moneyForm(s.delivery.frozen),
    weekdays: [...c.deliveryWeekdays],
    slots: c.slots.map((x) => ({ ...x })),
    capacity: String(c.capacityPerSlot ?? ""),
    cutoffHour: String(c.cutoffHour ?? ""),
    cutoffDaysBefore: String(c.cutoffDaysBefore ?? ""),
    horizonDays: String(c.horizonDays ?? ""),
  };
}

const money = (m: MoneyForm) => ({
  minOrderPence: toPence(m.min),
  chargePence: toPence(m.charge),
  // An empty "free delivery from" box means free delivery is switched off.
  freeOverPence: m.freeOver.trim() === "" ? null : toPence(m.freeOver),
});

export function toPayload(f: DeliveryForm) {
  return {
    delivery: { chilled: money(f.chilled), frozen: money(f.frozen) },
    chilledSchedule: {
      deliveryWeekdays: f.weekdays,
      slots: f.slots.map((s) => ({ ...(s.id ? { id: s.id } : {}), label: s.label.trim() })),
      capacityPerSlot: Number(f.capacity),
      cutoffHour: Number(f.cutoffHour),
      cutoffDaysBefore: Number(f.cutoffDaysBefore),
      horizonDays: Number(f.horizonDays),
    },
  };
}

/** A plain-English summary of the rule the customer will see, shown under the form. */
export function summary(f: DeliveryForm): string {
  const names = WEEKDAYS.filter((d) => f.weekdays.includes(d.value)).map((d) => d.label);
  const free = toPence(f.chilled.freeOver);
  const cutoff = Number(f.cutoffHour);
  const before = Number(f.cutoffDaysBefore);
  const parts = [
    names.length ? `Chilled delivery on ${names.join(" and ")}` : "No delivery day chosen",
    f.chilled.min ? `minimum order £${f.chilled.min}` : "",
    f.chilled.charge ? `£${f.chilled.charge} delivery${free !== null ? ` (free on orders of £${f.chilled.freeOver} or more)` : ""}` : "",
    Number.isInteger(cutoff) && f.cutoffHour !== "" ? `orders close at ${hourText(cutoff)}, ${before === 0 ? "on the day" : `${before} day${before === 1 ? "" : "s"} before delivery`}` : "",
  ];
  return `${parts.filter(Boolean).join("; ")}.`;
}

export type DeliveryResult = { settings: DeliverySettings; fields?: Record<string, string> };

export const deliveryApi = {
  get: () => callApi<DeliveryResult>("/api/admin/settings/delivery"),
  save: (f: DeliveryForm) => callApi<DeliveryResult>("/api/admin/settings/delivery", "PUT", toPayload(f)),
};
