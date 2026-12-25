/** Which roles may change things in the new modules. The backend enforces this on every call; the screens only mirror it so buttons make sense. */
const SA = "Super Admin";
const MANAGE_CUSTOMERS = [SA, "Operations Manager", "Support Staff"] as const;
/** Same roles as the backend's view_customers capability: who may open customer-facing records. */
const VIEW_CUSTOMERS = [SA, "Operations Manager", "Order Manager", "Finance Manager", "Support Staff"] as const;
export const CAN = {
  manageCustomers: MANAGE_CUSTOMERS,
  // Business enquiries (Wholesale & Trade, and the other Business pages as they are built) have no backend capability yet, so they follow the customer rules:
  // the roles that can see customer records can see enquiries, and the roles that can manage customers can work them. Point these at a real capability when the API adds one.
  viewEnquiries: VIEW_CUSTOMERS,
  manageEnquiries: MANAGE_CUSTOMERS,
  adjustLoyalty: [SA],
  manageRefunds: [SA, "Finance Manager"],
  reports: {
    sales: [SA, "Finance Manager", "Marketing Manager"],
    products: [SA, "Finance Manager", "Product Manager"],
    operations: [SA, "Operations Manager"],
  },
} as const;

export function can(role: string | undefined, list: readonly string[]): boolean {
  return Boolean(role && list.includes(role));
}
