import { describe, expect, it } from "vitest";
import { CAN, can } from "./access";

describe("enquiry access (Wholesale & Trade and the other Business pages)", () => {
  it("lets the customer-facing roles view enquiries, and nobody else", () => {
    for (const role of ["Super Admin", "Operations Manager", "Order Manager", "Finance Manager", "Support Staff"]) expect(can(role, CAN.viewEnquiries)).toBe(true);
    for (const role of ["Product Manager", "Content Manager", "Marketing Manager", "Unknown role", ""]) expect(can(role, CAN.viewEnquiries)).toBe(false);
    expect(can(undefined, CAN.viewEnquiries)).toBe(false);
  });

  it("lets only the roles that manage customers work an enquiry", () => {
    for (const role of ["Super Admin", "Operations Manager", "Support Staff"]) expect(can(role, CAN.manageEnquiries)).toBe(true);
    for (const role of ["Order Manager", "Finance Manager", "Product Manager", "Content Manager", "Marketing Manager"]) expect(can(role, CAN.manageEnquiries)).toBe(false);
  });

  it("follows the customer rules exactly, so the two cannot drift apart", () => {
    expect([...CAN.manageEnquiries]).toEqual([...CAN.manageCustomers]);
    for (const role of CAN.manageEnquiries) expect(can(role, CAN.viewEnquiries)).toBe(true);
  });
});
