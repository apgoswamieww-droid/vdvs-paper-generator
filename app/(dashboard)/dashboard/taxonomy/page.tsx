// ============================================================
//  Taxonomy Manager page — server shell fetching the tree
// ============================================================

import { Metadata } from "next";
import { FolderTree } from "lucide-react";
import { requireSession } from "@/lib/session";
import { getTaxonomyTree } from "../questions/actions";
import { TaxonomyManager } from "./taxonomy-manager";

export const metadata: Metadata = {
  title: "Curriculum Taxonomy",
  description: "Manage Classes, Subjects, Chapters and Topics.",
};

export default async function TaxonomyPage() {
  await requireSession();
  const tree = await getTaxonomyTree();

  return (
    <div className="d-flex flex-column gap-4">
      <div className="card p-4">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-3">
            <div
              className="saas-icon-box"
              style={{ backgroundColor: "rgba(79, 70, 229, 0.12)", color: "#4f46e5" }}
            >
              <FolderTree size={22} />
            </div>
            <div>
              <h1 className="h4 fw-bold mb-1 text-body">Curriculum Taxonomy</h1>
              <p className="small text-body-secondary mb-0">
                Organize your academic hierarchy: Classes &rarr; Subjects &rarr; Chapters &rarr; Topics.
              </p>
            </div>
          </div>
        </div>
      </div>

      <TaxonomyManager initialTree={tree} />
    </div>
  );
}
