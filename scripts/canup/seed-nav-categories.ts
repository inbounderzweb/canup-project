// Creates the categories the storefront navigation links to (src/components/store/site-config.ts → NAV):
//   Machines · Consumables › Cans, Containers, Leads
// Idempotent: an existing category (matched by slug) is left as it is; products are never touched.
// Assign products to these categories in Admin → Products → (product) → Product category.
// Usage: npx tsx scripts/canup/seed-nav-categories.ts
import { connect, disconnect } from "./_env";
import type { Types } from "mongoose";
import { Category } from "../../src/server/models";

const TREE = [
  { slug: "machines", name: "Machines", sortOrder: 1 },
  { slug: "consumables", name: "Consumables", sortOrder: 2, children: [
    { slug: "cans", name: "Cans", sortOrder: 1 },
    { slug: "containers", name: "Containers", sortOrder: 2 },
    { slug: "leads", name: "Leads", sortOrder: 3 },
  ] },
] as const;

async function ensure(slug: string, name: string, sortOrder: number, parentId: Types.ObjectId | null = null): Promise<Types.ObjectId> {
  const found = (await Category.findOne({ slug }).lean()) as { _id: Types.ObjectId } | null;
  if (found) { console.log(`exists   ${slug}`); return found._id; }
  const doc = await Category.create({ slug, name, sortOrder, parentId, status: "ACTIVE" });
  console.log(`created  ${slug}`);
  return doc._id as Types.ObjectId;
}

async function main() {
  await connect();
  try {
    for (const c of TREE) {
      const id = await ensure(c.slug, c.name, c.sortOrder);
      for (const k of "children" in c ? c.children : []) await ensure(k.slug, k.name, k.sortOrder, id);
    }
  } finally {
    await disconnect();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
