"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Trash2, CheckCircle } from "lucide-react";
import SearchableSelect from "@/components/ui/searchable-select";

const STATUS_OPTIONS = [
  { value: "PENDING", label: "Pending" },
  { value: "ACTIVE", label: "Active" },
  { value: "REJECTED", label: "Rejected" },
];

export default function CommunityAdminActions({
  contactId,
  status,
}: {
  contactId: string;
  status: string;
}) {
  const router = useRouter();
  // One transition covers the request and the refresh it triggers, so the
  // controls stay locked until the new row has rendered; `action` says which
  // control gets the spinner.
  const [pending, startTransition] = useTransition();
  const [action, setAction] = useState<"accept" | "status" | "delete" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const busy = (a: typeof action) => pending && action === a;

  function changeStatus(newStatus: string, via: "accept" | "status") {
    if (newStatus === status) return;
    setAction(via);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/community/${contactId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          toast.error(data.error ?? "Failed to update");
          return;
        }
        toast.success(`Set to ${newStatus}`);
        startTransition(() => router.refresh());
      } catch {
        toast.error("Failed to update");
      }
    });
  }

  function doDelete() {
    setAction("delete");
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/community/${contactId}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          toast.error(data.error ?? "Failed to delete");
          return;
        }
        toast.success("Deleted");
        startTransition(() => router.refresh());
      } catch {
        toast.error("Failed to delete");
      }
    });
  }

  return (
    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
      {status !== "ACTIVE" && (
        <button
          onClick={() => changeStatus("ACTIVE", "accept")}
          disabled={pending}
          className="text-xs font-semibold text-white bg-green-600 hover:bg-green-700 rounded-lg px-2.5 py-1.5 inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          {busy("accept") ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <CheckCircle className="h-3.5 w-3.5" />
          )}
          Accept
        </button>
      )}

      <div className="w-[116px]">
        <SearchableSelect
          value={status}
          onChange={(v) => changeStatus(v, "status")}
          options={STATUS_OPTIONS}
          size="sm"
          disabled={pending}
          aria-label="Change status"
        />
      </div>
      {busy("status") && <Loader2 className="h-3.5 w-3.5 animate-spin text-gray-400" />}

      {confirmDelete ? (
        <>
          <button
            onClick={doDelete}
            disabled={pending}
            className="text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg px-2.5 py-1.5 inline-flex items-center gap-1.5"
          >
            {busy("delete") ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            Confirm
          </button>
          <button
            onClick={() => setConfirmDelete(false)}
            disabled={pending}
            className="text-xs font-semibold text-gray-700 border border-gray-200 rounded-lg px-2.5 py-1.5"
          >
            Cancel
          </button>
        </>
      ) : (
        <button
          onClick={() => setConfirmDelete(true)}
          className="text-xs font-semibold text-red-600 border border-gray-200 hover:border-red-200 rounded-lg px-2.5 py-1.5 inline-flex items-center gap-1.5"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Delete</span>
        </button>
      )}
    </div>
  );
}
