"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import Modal from "@/components/ui/Modal";
import CreateNewsForm, { type NewsFormItem } from "./CreateNewsForm";

interface Props {
  item: NewsFormItem;
  status: string;
}

export default function NewsAdminActions({ item, status }: Props) {
  const { id } = item;
  const router = useRouter();
  const confirm = useConfirm();
  const [loading, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);

  // The refresh runs in a transition of its own (state set after an await is
  // otherwise outside the first one), so the spinner holds until the row
  // re-renders in its new state rather than stopping when the request returns.
  function run(request: () => Promise<Response>, done: string) {
    startTransition(async () => {
      try {
        const res = await request();
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.error ?? "Something went wrong.");
        }
        toast.success(done);
        startTransition(() => router.refresh());
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Something went wrong.");
      }
    });
  }

  function toggle() {
    const publish = status !== "PUBLISHED";
    run(
      () =>
        fetch(`/api/news/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: publish ? "PUBLISHED" : "DRAFT" }),
        }),
      publish ? `Published “${item.headline}”` : `Unpublished “${item.headline}”`
    );
  }

  async function del() {
    const ok = await confirm({
      title: "Delete this news item?",
      description: "It will be removed from the feed immediately. This cannot be undone.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    run(() => fetch(`/api/news/${id}`, { method: "DELETE" }), `Deleted “${item.headline}”`);
  }

  return (
    <div className="flex items-center justify-end gap-2">
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-gray-400" />}
      <button
        onClick={() => setEditing(true)}
        disabled={loading}
        className="text-xs font-medium text-gray-600 border border-gray-200 hover:border-gray-400 px-2.5 py-1.5 rounded-lg transition-colors disabled:opacity-50"
      >
        Edit
      </button>
      <button
        onClick={toggle}
        disabled={loading}
        className={`text-xs font-medium px-2.5 py-1.5 rounded-lg border transition-colors disabled:opacity-50 ${
          status === "PUBLISHED"
            ? "text-gray-600 border-gray-200 hover:border-gray-400"
            : "text-green-700 border-green-200 hover:border-green-400"
        }`}
      >
        {status === "PUBLISHED" ? "Unpublish" : "Publish"}
      </button>
      <button
        onClick={del}
        disabled={loading}
        className="text-xs font-medium text-red-600 border border-red-200 hover:border-red-400 px-2.5 py-1.5 rounded-lg transition-colors disabled:opacity-50"
      >
        Delete
      </button>

      {/* Modal unmounts its children when closed, so each open starts from the
          saved post rather than from an abandoned edit. `contents` undoes the
          cell's text-right without adding a box to this flex row. */}
      <div className="contents text-left">
        <Modal
          open={editing}
          onClose={() => setEditing(false)}
          size="lg"
          title="Edit news item"
          description="Changes go live as soon as you save. The post keeps its original date."
        >
          <CreateNewsForm item={item} onDone={() => setEditing(false)} />
        </Modal>
      </div>
    </div>
  );
}
