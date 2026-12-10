"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Pencil, Trash2, CheckCircle2 } from "lucide-react";
import SearchableSelect from "@/components/ui/searchable-select";

const OTHER_STATUSES = [
  { value: "PENDING", label: "Pending" },
  { value: "SOLD",    label: "Sold" },
  { value: "CLOSED",  label: "Closed" },
];

export default function ItemAdminActions({
  itemId,
  status,
}: {
  itemId: string;
  status: string;
}) {
  const router = useRouter();
  // One transition covers the request and the refresh it triggers, so the
  // controls stay locked until the new row has rendered; `action` says which
  // control gets the spinner.
  const [pending, startTransition] = useTransition();
  const [action, setAction] = useState<"status" | "delete" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const busy = (a: typeof action) => pending && action === a;

  function changeStatus(newStatus: string) {
    if (newStatus === status) return;
    setAction("status");
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/items/${itemId}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          toast.error(data.error ?? "Failed to update");
          return;
        }
        toast.success(newStatus === "ACTIVE" ? "Item verified and live!" : `Set to ${newStatus}`);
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
        const res = await fetch(`/api/admin/items/${itemId}/status`, { method: "DELETE" });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          toast.error(data.error ?? "Failed to delete");
          return;
        }
        toast.success("Item deleted");
        startTransition(() => router.refresh());
      } catch {
        toast.error("Failed to delete");
      }
    });
  }

  return (
    <div className="flex items-center gap-1.5 flex-wrap justify-end">
      {/* Verify button - only for PENDING items */}
      {status === "PENDING" && (
        <button
          onClick={() => changeStatus("ACTIVE")}
          disabled={pending}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-white
                     bg-emerald-600 hover:bg-emerald-700 rounded-lg px-3 py-1.5
                     disabled:opacity-50 transition-colors"
        >
          {busy("status") ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5" />
          )}
          Verify
        </button>
      )}

      {/* Status dropdown - excludes ACTIVE (use Verify button instead) */}
      {status !== "PENDING" && (
        <>
          <div className="w-[116px]">
            <SearchableSelect
              value={status}
              onChange={changeStatus}
              options={OTHER_STATUSES}
              size="sm"
              disabled={pending}
              aria-label="Change status"
            />
          </div>
          {busy("status") && <Loader2 className="h-3.5 w-3.5 animate-spin text-gray-400" />}
        </>
      )}

      <Link
        href={`/dashboard/items/${itemId}/edit?from=admin`}
        aria-label="Edit item"
        className="text-xs font-semibold text-gray-700 border border-gray-200
                   hover:border-blue-200 hover:text-blue-600 rounded-lg px-2.5 py-1.5
                   inline-flex items-center gap-1.5"
      >
        <Pencil className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Edit</span>
      </Link>

      {/* Delete */}
      {confirmDelete ? (
        <>
          <button
            onClick={doDelete}
            disabled={pending}
            className="text-xs font-semibold text-white bg-red-600 hover:bg-red-700
                       rounded-lg px-2.5 py-1.5 inline-flex items-center gap-1.5"
          >
            {busy("delete") ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            Confirm
          </button>
          <button
            onClick={() => setConfirmDelete(false)}
            disabled={pending}
            className="text-xs text-gray-600 border border-gray-200 rounded-lg px-2.5 py-1.5"
          >
            Cancel
          </button>
        </>
      ) : (
        <button
          onClick={() => setConfirmDelete(true)}
          className="text-xs font-semibold text-red-600 border border-gray-200
                     hover:border-red-200 rounded-lg px-2.5 py-1.5 inline-flex items-center gap-1.5"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Delete</span>
        </button>
      )}
    </div>
  );
}
