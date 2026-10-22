"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Loader2, Unlock } from "lucide-react";
import { toast } from "sonner";
import { unpublishPaper } from "../../actions";

export function UnpublishPaperButton({ paperId }: { paperId: string }) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  async function handleUnpublish() {
    setIsPending(true);
    try {
      const res = await unpublishPaper(paperId);
      if (res.success) {
        toast.success("Paper unpublished! You can now edit all details.");
        router.refresh();
      } else {
        toast.error(res.error || "Failed to unpublish paper.");
      }
    } catch (err: any) {
      toast.error(err?.message || "An error occurred.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Button
      type="button"
      onClick={handleUnpublish}
      disabled={isPending}
      className="gap-2 cursor-pointer font-semibold shadow-sm"
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Unlock className="h-4 w-4" />
      )}
      <span>Unpublish Paper & Unlock Editing</span>
    </Button>
  );
}
