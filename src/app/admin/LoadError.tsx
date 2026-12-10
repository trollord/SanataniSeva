"use client";

import { RotateCw } from "lucide-react";

/**
 * In place of a list or record that failed to load. Without it a failed
 * request read as "No users found" / "Inquiry not found", which is wrong and
 * gives the admin nothing to do about it.
 */
export default function LoadError({
  message,
  onRetry,
  className = "",
}: {
  message: string;
  onRetry: () => void;
  className?: string;
}) {
  return (
    <div className={`text-sm text-gray-500 ${className}`}>
      <p>{message}</p>
      <button
        onClick={onRetry}
        className="mt-3 text-xs font-semibold text-gray-700 border border-gray-200 hover:border-gray-300 rounded-lg px-2.5 py-1.5 inline-flex items-center gap-1.5"
      >
        <RotateCw className="h-3.5 w-3.5" />
        Try again
      </button>
    </div>
  );
}
