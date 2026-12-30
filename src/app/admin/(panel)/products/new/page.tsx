import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";
import { requireAdminPage } from "@/server/auth/guard";
import { getCategoryOptions } from "@/server/admin/products";
import { blankB2B, blankVariant, type ProductFormData } from "@/server/admin/product-form-types";

export const metadata: Metadata = { title: "New product" };

const blank: ProductFormData = {
  name: "", slug: "", subtitle: "", status: "DRAFT", productCode: "", canType: "", brandName: "", categoryIds: [], description: "", shortDescription: "", videoUrl: "",
  specs: {}, customFields: [], tags: [], applications: [], b2b: blankB2B(), seo: { title: "", description: "", keywords: [] },
  variants: [blankVariant()], images: [], reviewIssues: [], unconverted: false,
};

export default async function NewProductPage() {
  const admin = await requireAdminPage("products.write");
  return (
    <>
      <PageHeader title="New product" subtitle="Wholesale can product. Saved as a draft until you publish it." />
      <ProductForm initial={blank} categories={await getCategoryOptions()} canWriteMedia={admin.permissions.has("media.write")} canDelete={false} />
    </>
  );
}
