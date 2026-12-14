import type { Metadata } from "next";
import { ProductsModule } from "@/components/products/products-module";
import { apiRequest, getCurrentStaff, OFFLINE_MESSAGE } from "@/lib/api";
import type { ProductList } from "@/lib/products";
import { getStorefrontUrl } from "@/lib/storefront";

export const metadata: Metadata = { title: "Products" };

/** Products module: every product from the database, managed through the FastAPI products API. */
export default async function ProductsPage() {
  const [res, me] = await Promise.all([apiRequest<ProductList & { error?: string }>("/api/admin/products"), getCurrentStaff()]);
  if (res.status === 403) {
    return (
      <div className="card">
        <div className="empty">
          <h4>No access to Products</h4>
          <p>{res.data.error ?? "Your role doesn't have access to this."}</p>
        </div>
      </div>
    );
  }
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  // Only the Super Admin may delete products (the backend enforces it; the button mirrors it).
  const canDelete = Boolean(me.staff && me.staff.role === "Super Admin");
  // Catalogue photos not yet moved to Cloudinary are served by the storefront.
  const storefrontUrl = getStorefrontUrl();
  return <ProductsModule initial={res.data} canDelete={canDelete} storefrontUrl={storefrontUrl} />;
}
