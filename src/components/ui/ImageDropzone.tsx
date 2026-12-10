"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import Image from "next/image";
import { toast } from "sonner";
import { ImagePlus, Loader2, X, AlertCircle } from "lucide-react";
import { compressImage, MAX_IMAGE_BYTES as MAX_BYTES } from "@/lib/compress-image";

/**
 * Drag-and-drop image upload straight to S3.
 *
 * Uses the same two-step flow the listing and marketplace forms use - ask
 * /api/upload for a presigned URL, PUT the file to S3 from the browser - so no
 * image passes through the server and there is no new upload surface. The
 * caller only ever sees the resulting public URLs.
 *
 * Limits are the ones /api/upload enforces: 2 MB per image, jpeg/png/webp/heic,
 * 20 uploads per user per day.
 */

type Pending = {
  id: string;
  /** Null until the file has been compressed and can be shown. */
  preview: string | null;
  error?: string;
};

/** How long a failed tile stays up, so the admin sees which one it was. */
const FAILED_TILE_MS = 4000;

export default function ImageDropzone({
  value,
  onChange,
  onUploadingChange,
  max = 6,
  disabled = false,
}: {
  /** Public S3 URLs already uploaded. */
  value: string[];
  onChange: (urls: string[]) => void;
  /**
   * Called with true when uploads start and with false, exactly once after,
   * when they finish or the dropzone unmounts - so a parent can count several
   * dropzones and hold its submit until the photos are in.
   */
  onUploadingChange?: (uploading: boolean) => void;
  max?: number;
  disabled?: boolean;
}) {
  const [pending, setPendingState] = useState<Pending[]>([]);

  // A batch can finish after another has committed but before the parent has
  // re-rendered with it, so both lists are read through refs: appending to the
  // render-time `value` would overwrite the earlier batch's images.
  const valueRef = useRef(value);
  const pendingRef = useRef<Pending[]>([]);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const setPending = useCallback((update: (p: Pending[]) => Pending[]) => {
    pendingRef.current = update(pendingRef.current);
    setPendingState(pendingRef.current);
  }, []);

  const commit = useCallback(
    (urls: string[]) => {
      valueRef.current = urls;
      onChange(urls);
    },
    [onChange]
  );

  const clearTiles = useCallback(
    (ids: string[]) => {
      const gone = new Set(ids);
      pendingRef.current.forEach((x) => {
        if (gone.has(x.id) && x.preview) URL.revokeObjectURL(x.preview);
      });
      setPending((p) => p.filter((x) => !gone.has(x.id)));
    },
    [setPending]
  );

  const patchTile = useCallback(
    (id: string, patch: Partial<Pending>) =>
      setPending((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x))),
    [setPending]
  );

  const onDrop = useCallback(
    async (accepted: File[]) => {
      // Failed tiles are on their way out and do not hold a slot.
      const inFlight = pendingRef.current.filter((p) => !p.error).length;
      const room = max - valueRef.current.length - inFlight;
      if (room <= 0) {
        toast.error(`Up to ${max} images.`);
        return;
      }

      // A tile per file straight away, before compressing: a large or HEIC
      // photo can take a while to shrink, and its slot must look taken.
      const files = accepted.slice(0, room);
      const stamp = Date.now();
      const started: Pending[] = files.map((f, i) => ({
        id: `${stamp}-${i}-${f.name}`,
        preview: null,
      }));
      setPending((p) => [...p, ...started]);

      const uploaded = await Promise.all(
        files.map(async (original, i) => {
          const id = started[i].id;
          try {
            // Compress first: a 5 MB phone photo becomes a few hundred KB, so it
            // both uploads far faster and stops being rejected for size.
            const file = await compressImage(original);
            if (file.size > MAX_BYTES) throw new Error("Still over 2 MB after compressing");
            patchTile(id, { preview: URL.createObjectURL(file) });

            const res = await fetch(
              `/api/upload?filename=${encodeURIComponent(file.name)}` +
                `&contentType=${encodeURIComponent(file.type)}&fileSize=${file.size}`
            );
            if (!res.ok) {
              const e = await res.json().catch(() => ({}));
              throw new Error(e.error ?? "Could not get an upload URL");
            }
            const { presignedUrl, publicUrl } = await res.json();

            const put = await fetch(presignedUrl, {
              method: "PUT",
              body: file,
              headers: { "Content-Type": file.type },
            });
            if (!put.ok) {
              const body = await put.text().catch(() => "");
              throw new Error(
                body.match(/<Message>(.*?)<\/Message>/)?.[1] ?? `S3 error ${put.status}`
              );
            }
            return publicUrl as string;
          } catch (e) {
            const message = e instanceof Error ? e.message : "Upload failed";
            toast.error(`"${original.name}": ${message}`);
            // Marked rather than dropped, then cleared shortly: a failure should
            // be visible on its tile but not linger as a ghost.
            patchTile(id, { error: message });
            setTimeout(() => clearTiles([id]), FAILED_TILE_MS);
            return null;
          }
        })
      );

      // Appended together, in drop order, so the lead image is the one the
      // admin put first rather than whichever finished first.
      const ok = uploaded.filter((u): u is string => u !== null);
      if (ok.length) commit([...valueRef.current, ...ok]);
      clearTiles(started.filter((_, i) => uploaded[i] !== null).map((s) => s.id));
    },
    [max, commit, clearTiles, patchTile, setPending]
  );

  const uploading = pending.some((p) => !p.error);
  useEffect(() => {
    if (!uploading) return;
    onUploadingChange?.(true);
    return () => onUploadingChange?.(false);
  }, [uploading, onUploadingChange]);

  const taken = value.length + pending.filter((p) => !p.error).length;
  const full = taken >= max;

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "image/jpeg": [],
      "image/png": [],
      "image/webp": [],
      "image/heic": [],
    },
    disabled: disabled || full,
  });

  return (
    <div className="space-y-3">
      <div
        {...getRootProps()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-7 text-center transition-colors ${
          isDragActive
            ? "border-[#FF5F15] bg-[#FF5F15]/5"
            : "border-gray-300 bg-gray-50 hover:border-gray-400 hover:bg-gray-100"
        } ${full || disabled ? "cursor-not-allowed opacity-50" : ""}`}
      >
        <input {...getInputProps()} />
        <ImagePlus className="mb-2 h-5 w-5 text-gray-400" />
        <p className="text-sm font-medium text-gray-700">
          {isDragActive ? "Drop to upload" : "Drag images here, or click to choose"}
        </p>
        <p className="mt-1 text-[11px] text-gray-400">
          JPEG, PNG, WebP or HEIC · resized automatically · {taken} of {max}
        </p>
      </div>

      {(value.length > 0 || pending.length > 0) && (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {value.map((url, i) => (
            <div
              key={url}
              className="group relative aspect-square overflow-hidden rounded-lg border border-gray-200 bg-gray-50"
            >
              <Image
                src={url}
                alt={i === 0 ? "Lead image" : `Image ${i + 1}`}
                fill
                sizes="160px"
                className="object-cover"
              />
              {i === 0 && (
                <span className="absolute top-1 left-1 rounded bg-black/65 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-white uppercase">
                  Lead
                </span>
              )}
              <button
                type="button"
                onClick={() => commit(valueRef.current.filter((u) => u !== url))}
                aria-label={`Remove image ${i + 1}`}
                className="absolute top-1 right-1 rounded-full bg-black/55 p-1 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}

          {pending.map((p) => (
            <div
              key={p.id}
              className="relative aspect-square overflow-hidden rounded-lg border border-gray-200 bg-gray-50"
            >
              {/* Blob preview, so next/image optimisation is skipped here */}
              {p.preview && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.preview} alt="" className="h-full w-full object-cover opacity-50" />
              )}
              <div className="absolute inset-0 flex items-center justify-center">
                {p.error ? (
                  <AlertCircle className="h-5 w-5 text-red-500" aria-label={p.error} />
                ) : (
                  <Loader2 className="h-5 w-5 animate-spin text-gray-600" />
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {value.length > 1 && (
        <p className="text-[11px] text-gray-400">
          The first image is used as the lead; remove and re-add to change it.
        </p>
      )}
    </div>
  );
}
