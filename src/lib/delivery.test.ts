import { describe, expect, it } from "vitest";
import { type DeliverySettings, hourText, pounds, summary, toForm, toPayload, toPence } from "./delivery";

const settings: DeliverySettings = {
  delivery: {
    chilled: { minOrderPence: 2000, chargePence: 400, freeOverPence: 3000 },
    frozen: { minOrderPence: 3000, chargePence: 599, freeOverPence: 6000 },
  },
  chilledSchedule: {
    deliveryWeekdays: [5, 6],
    slots: [
      { id: "am", label: "10am – 1pm" },
      { id: "pm", label: "1pm – 4pm" },
    ],
    capacityPerSlot: 12,
    cutoffHour: 20,
    cutoffDaysBefore: 1,
    horizonDays: 21,
  },
  updatedAt: null,
  updatedBy: null,
};

describe("delivery helpers", () => {
  it("converts between pounds text and pence", () => {
    expect(toPence("4")).toBe(400);
    expect(toPence("£12.50")).toBe(1250);
    expect(toPence("0.1")).toBe(10);
    expect(toPence("")).toBeNull();
    expect(toPence("abc")).toBeNull();
    expect(toPence("1.234")).toBeNull();
    expect(pounds(599)).toBe("5.99");
    expect(pounds(null)).toBe("");
  });

  it("round-trips the saved settings through the form without changing anything", () => {
    const payload = toPayload(toForm(settings));
    expect(payload.delivery.chilled).toEqual(settings.delivery.chilled);
    expect(payload.delivery.frozen).toEqual(settings.delivery.frozen);
    expect(payload.chilledSchedule).toEqual({ ...settings.chilledSchedule, capacityPerSlot: 12, slots: settings.chilledSchedule.slots });
  });

  it("an empty 'free delivery from' box switches free delivery off", () => {
    const f = toForm(settings);
    f.chilled.freeOver = "";
    expect(toPayload(f).delivery.chilled.freeOverPence).toBeNull();
  });

  it("a new slot is sent without an id so the backend can name it", () => {
    const f = toForm(settings);
    f.slots.push({ id: "", label: " 8pm – 9pm " });
    const slots = toPayload(f).chilledSchedule.slots;
    expect(slots[2]).toEqual({ label: "8pm – 9pm" });
    expect(slots[0]).toEqual({ id: "am", label: "10am – 1pm" });
  });

  it("describes the rule in plain English, using 'or more' for free delivery", () => {
    expect(summary(toForm(settings))).toBe("Chilled delivery on Friday and Saturday; minimum order £20.00; £4.00 delivery (free on orders of £30.00 or more); orders close at 8pm, 1 day before delivery.");
    expect(hourText(0)).toBe("12am");
    expect(hourText(12)).toBe("12pm");
    expect(hourText(20)).toBe("8pm");
  });
});
