"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import SearchableSelect from "@/components/ui/searchable-select";

const STATUS_OPTIONS = [
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "PENDING", label: "Pending" },
  { value: "REJECTED", label: "Rejected" },
];

export default function ListingActions({
  propertyId,
  status,
}: {
  propertyId: string;
  status: string;
}) {
  const router = useRouter();
  // The refresh runs inside the same transition as the request, so the
  // spinner holds until the row re-renders with its new status instead of
  // flashing the old one back in between.
  const [busy, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);

  function changeStatus(newStatus: string) {
    if (newStatus === status) return;
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/properties/${propertyId}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          toast.error(data.error ?? "Failed to update status");
          return;
        }
        toast.success(`Status updated to ${newStatus.charAt(0) + newStatus.slice(1).toLowerCase()}`);
        startTransition(() => router.refresh());
      } catch {
        toast.error("Failed to update status");
      }
    });
  }

  function deleteProperty() {
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/properties/${propertyId}/status`, {
          method: "DELETE",
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          toast.error(data.error ?? "Failed to delete listing");
          return;
        }
        toast.success("Listing deleted");
        startTransition(() => router.refresh());
      } catch {
        toast.error("Failed to delete listing");
      } finally {
        setConfirmDelete(false);
      }
    });
  }

  return (
    <div
      className="flex items-center gap-2"
      onClick={(e) => {
        // Prevent row/card link navigation when interacting with actions
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
      ) : confirmDelete ? (
        <>
          <span className="text-xs text-red-600 font-medium whitespace-nowrap">Delete permanently?</span>
          <button
            onClick={deleteProperty}
            className="text-xs px-2 py-1 rounded font-medium bg-red-600 text-white hover:bg-red-700 transition-colors"
          >
            Yes
          </button>
          <button
            onClick={() => setConfirmDelete(false)}
            className="text-xs px-2 py-1 rounded font-medium bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
          >
            No
          </button>
        </>
      ) : (
        <>
          <div className="w-[128px]">
            <SearchableSelect
              value={status}
              onChange={changeStatus}
              /* Keeps an unrecognised current status selectable rather than
                 falling back to the placeholder. */
              options={
                STATUS_OPTIONS.some((o) => o.value === status)
                  ? STATUS_OPTIONS
                  : [...STATUS_OPTIONS, { value: status, label: status }]
              }
              size="sm"
              aria-label="Change status"
            />
          </div>
          <Link
            href={`/dashboard/listings/${propertyId}/edit?from=admin`}
            // Stops here so the wrapper's preventDefault cannot swallow a
            // cmd/ctrl-click meant for a new tab
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-xs px-2 py-1.5 rounded font-medium text-gray-600 hover:text-blue-600 hover:bg-blue-50 transition-colors"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Link>
          <button
            onClick={() => setConfirmDelete(true)}
            title="Delete listing"
            className="p-1.5 rounded text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </>
      )}
    </div>
  );
}
