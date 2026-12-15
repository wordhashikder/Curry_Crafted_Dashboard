"use client";

import { useState } from "react";
import { DeliveryModule } from "@/components/delivery/delivery-module";
import { DeliveryOperations } from "@/components/delivery/delivery-operations";
import { PostcodeCoverage } from "@/components/delivery/postcode-coverage";
import { PageHead } from "@/components/common/modal";
import type { DeliverySettings } from "@/lib/delivery";
import { NAV_ITEMS } from "@/lib/nav";
import type { DeliveryOps, PostcodeList } from "@/lib/orders";

const PAGE = NAV_ITEMS.find((i) => i.slug === "delivery");
type Tab = "operations" | "coverage" | "settings";

type Props = { settings: DeliverySettings; canEditSettings: boolean; ops: DeliveryOps | null; postcodes: PostcodeList | null };

/** Delivery Management: daily operations, postcode coverage, and the delivery settings (days, slots, charges). */
export function DeliveryHub({ settings, canEditSettings, ops, postcodes }: Props) {
  const tabs: { id: Tab; label: string; show: boolean }[] = [
    { id: "operations", label: "Daily operations", show: ops !== null },
    { id: "coverage", label: "Postcode coverage", show: postcodes !== null },
    { id: "settings", label: "Days, slots & charges", show: true },
  ];
  const visible = tabs.filter((t) => t.show);
  const [tab, setTab] = useState<Tab>(visible[0].id);

  return (
    <>
      <PageHead title="Delivery Management" sub={PAGE?.sub} />
      <div className="row wrap mb16" role="tablist" aria-label="Delivery Management sections" style={{ gap: 6 }}>
        {visible.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`chip chip-tab ${tab === t.id ? "on" : ""}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === "operations" && ops && <DeliveryOperations initial={ops} />}
      {tab === "coverage" && postcodes && <PostcodeCoverage initial={postcodes} canEdit={canEditSettings} />}
      {tab === "settings" && <DeliveryModule initial={settings} canEdit={canEditSettings} embedded />}
    </>
  );
}
