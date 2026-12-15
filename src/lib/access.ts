/** Which roles may change things in the new modules. The backend enforces this on every call; the screens only mirror it so buttons make sense. */
const SA = "Super Admin";
export const CAN = {
  manageCustomers: [SA, "Operations Manager", "Support Staff"],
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
