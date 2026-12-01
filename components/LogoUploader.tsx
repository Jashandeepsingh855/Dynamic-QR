"use client";

import { useRef, useState, type DragEvent } from "react";
import { UploadCloud, Trash2, ImageIcon, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "./ToastProvider";

interface LogoUploaderProps {
  value: string | null;
  onChange: (url: string | null) => void;
  userId: string;
}

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);

export function LogoUploader({ value, onChange, userId }: LogoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { showToast } = useToast();

  async function handleFile(file: File) {
    if (!ALLOWED_TYPES.has(file.type)) {
      showToast("Please upload a PNG, JPG, WebP, or SVG logo.", "error");
      return;
    }
    if (file.size > MAX_BYTES) {
      showToast("Logo must be smaller than 5 MB.", "error");
      return;
    }

    setUploading(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const path = `${userId}/${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("business-logos")
        .upload(path, file, {
          cacheControl: "3600",
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from("business-logos")
        .getPublicUrl(path);

      onChange(data.publicUrl);
      showToast("Business logo uploaded to cloud storage.");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to upload logo.";
      showToast(msg, "error");
    } finally {
      setUploading(false);
    }
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = "";
        }}
      />

      {value ? (
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 p-1.5 rounded-lg bg-white border border-slate-200 shadow-xs flex items-center justify-center shrink-0 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={value}
                alt="Uploaded business logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">
                Logo Ready
              </p>
              <p className="text-xs text-slate-500 truncate">
                Stored permanently in Supabase Storage
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 transition-colors"
            >
              {uploading ? "Uploading..." : "Change"}
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => onChange(null)}
              className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 transition-colors inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-all ${
            dragging
              ? "border-[#2563EB] bg-blue-50/50"
              : "border-slate-300 bg-slate-50/70 hover:border-slate-400 hover:bg-slate-50"
          }`}
        >
          <div className="flex flex-col items-center gap-1.5">
            <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 shadow-xs">
              {uploading ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" />
              ) : (
                <UploadCloud className="w-5 h-5 text-[#2563EB]" />
              )}
            </div>
            <p className="text-sm font-semibold text-slate-800">
              {uploading
                ? "Uploading logo to cloud..."
                : "Drop business logo here, or click to browse"}
            </p>
            <p className="text-xs text-slate-500 inline-flex items-center gap-1">
              <ImageIcon className="w-3.5 h-3.5" />
              PNG, JPG, WebP, or SVG • Max 5 MB • Centered inside QR badge
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
