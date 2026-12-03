"use client";

import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
} from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
} from "lucide-react";
import { normalizeDestinationUrl } from "@/lib/cards";
import {
  extractPlaceIdFromUrl,
  shouldAutoResolveReviewLink,
  type ReviewLinkResolution,
} from "@/lib/review-link";
import { useToast } from "./ToastProvider";

interface GoogleReviewLinkFieldProps {
  id?: string;
  value: string;
  onChange: (nextUrl: string) => void;
  required?: boolean;
  compact?: boolean;
}

type ConversionStatus = "idle" | "converting" | "ready" | "error";

export function GoogleReviewLinkField({
  id = "dest-url",
  value,
  onChange,
  required = true,
  compact = false,
}: GoogleReviewLinkFieldProps) {
  const { showToast } = useToast();
  const [status, setStatus] = useState<ConversionStatus>(() =>
    extractPlaceIdFromUrl(value) ? "ready" : "idle"
  );
  const [resolvedType, setResolvedType] = useState<
    ReviewLinkResolution["type"] | null
  >(null);
  const [copied, setCopied] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastResolvedRef = useRef<string>("");
  const latestOnChangeRef = useRef(onChange);

  useEffect(() => {
    latestOnChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    };
  }, []);

  function scheduleResolve(rawCandidate: string) {
    const trimmed = rawCandidate.trim();

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    abortRef.current?.abort();

    if (!trimmed) {
      setStatus("idle");
      setResolvedType(null);
      return;
    }

    // Already a normalized writereview URL from our own conversion or user paste
    if (trimmed === lastResolvedRef.current) {
      return;
    }

    if (!shouldAutoResolveReviewLink(trimmed)) {
      setStatus("idle");
      setResolvedType(null);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      const controller = new AbortController();
      abortRef.current = controller;
      setStatus("converting");

      try {
        const res = await fetch("/api/resolve-review-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: trimmed }),
          signal: controller.signal,
        });

        if (!res.ok) {
          if (!controller.signal.aborted) {
            setStatus("error");
          }
          return;
        }

        const data = (await res.json()) as ReviewLinkResolution;
        if (controller.signal.aborted || !data?.reviewUrl) return;

        lastResolvedRef.current = data.reviewUrl;
        setResolvedType(data.type);

        if (data.type === "writereview" || data.type === "cid") {
          setStatus("ready");
          if (data.reviewUrl !== trimmed) {
            latestOnChangeRef.current(data.reviewUrl);
          }
        } else {
          setStatus("idle");
          if (data.reviewUrl !== trimmed) {
            latestOnChangeRef.current(data.reviewUrl);
          }
        }
      } catch {
        if (!controller.signal.aborted) {
          setStatus("error");
        }
      }
    }, 250);
  }

  function handleInputChange(nextVal: string) {
    onChange(nextVal);
    scheduleResolve(nextVal);
  }

  function handleInputPaste(e: ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData?.getData("text");
    if (!pasted) return;
    e.preventDefault();
    const cleanPasted = pasted.trim();
    onChange(cleanPasted);
    scheduleResolve(cleanPasted);
  }

  async function handleCopy() {
    const clean = normalizeDestinationUrl(value) ?? value.trim();
    if (!clean) {
      showToast("Enter a Google Maps or Review link first.", "error");
      return;
    }
    try {
      await navigator.clipboard.writeText(clean);
      setCopied(true);
      showToast("Review link copied.");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast("Could not copy URL automatically.", "error");
    }
  }

  function handleTestReviewLink() {
    const safeUrl = normalizeDestinationUrl(value);
    if (!safeUrl) {
      showToast("Enter a valid destination URL to test.", "error");
      return;
    }
    window.open(safeUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-2">
      {/* Input + Quick Copy & Test Actions */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 min-w-0">
          {!compact && (
            <Globe
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6A6D6B]"
              aria-hidden="true"
            />
          )}
          <input
            id={id}
            type="url"
            required={required}
            value={value}
            onChange={(e) => handleInputChange(e.target.value)}
            onPaste={handleInputPaste}
            placeholder="Paste Google Maps link (maps.app.goo.gl/...) or Review URL"
            className={`w-full ${
              compact ? "px-3.5 py-2 rounded-xl" : "pl-9 pr-3 py-2.5 rounded-2xl"
            } font-mono text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none transition-colors`}
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label="Copy generated review link"
            title="Copy Review Link"
            className={`tr-btn-press inline-flex items-center justify-center gap-1.5 ${
              compact ? "px-3 py-2" : "px-3.5 py-2.5 sm:py-2"
            } rounded-full bg-[#F4F5F4] border border-[#E6E8E7] hover:bg-[#EAECEB] text-[#151617] text-xs font-semibold cursor-pointer`}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#6A6D6B]" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleTestReviewLink}
            className={`tr-btn-press flex-1 sm:flex-initial justify-center ${
              compact ? "px-3 py-2" : "px-4 py-2.5 sm:py-2"
            } rounded-full bg-[#212224] hover:bg-[#151617] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer`}
          >
            <span>Test Review Link</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#F5E0C0]" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Auto-Conversion Status Indicator (Dark Obsidian Theme) */}
      {(status === "converting" || status === "ready" || status === "error") && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#212224] text-white text-xs"
        >
          {status === "converting" && (
            <div className="flex items-center gap-2">
              <Loader2
                className="w-3.5 h-3.5 text-[#F5E0C0] animate-spin shrink-0"
                aria-hidden="true"
              />
              <span className="font-semibold text-[#F5E0C0]">
                Converting link...
              </span>
              <span className="text-white/65 text-[11px]">
                Extracting Google Place ID
              </span>
            </div>
          )}

          {status === "ready" && (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#F5E0C0]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Direct Review Link Ready</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/80 font-mono text-[10px]">
                {resolvedType === "cid" ? "Maps CID" : "Write-a-Review"}
              </span>
            </div>
          )}

          {status === "error" && (
            <span className="text-white/80 text-[11px]">
              Could not auto-expand short link — you can still use or edit the pasted URL.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
