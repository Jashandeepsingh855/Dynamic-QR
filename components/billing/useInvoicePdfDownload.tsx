"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BillingProfile, InvoiceItemInput, InvoiceRecord } from "@/lib/billing";
import { getInvoiceTemplate } from "./templates/registry";
import { useToast } from "../ToastProvider";

export interface PdfDownloadRequest {
  invoice: InvoiceRecord;
  items: InvoiceItemInput[];
  profile: BillingProfile;
  upiQrAmount?: number;
}

function sanitizePdfFilename(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return cleaned || "invoice";
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForDomAssets(root: HTMLElement, expectQr: boolean): Promise<void> {
  await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await Promise.race([document.fonts.ready, waitMs(1200)]);
    } catch {
      // ignore font loading timeout
    }
  }

  const imgs = Array.from(root.querySelectorAll("img"));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const done = () => resolve();
        img.addEventListener("load", done, { once: true });
        img.addEventListener("error", done, { once: true });
        setTimeout(done, 2000);
      });
    })
  );

  if (expectQr) {
    for (let i = 0; i < 12; i += 1) {
      if (root.querySelector("svg[width]")) break;
      await waitMs(60);
    }
  } else {
    await waitMs(80);
  }
}

export function useInvoicePdfDownload() {
  const { showToast } = useToast();
  const hostRef = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<PdfDownloadRequest | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  const downloadInvoicePdf = useCallback(
    (req: PdfDownloadRequest) => {
      if (downloadingKey) return;
      const key = req.invoice.id ?? req.invoice.invoice_number ?? "active";
      setDownloadingKey(key);
      setTarget(req);
    },
    [downloadingKey]
  );

  useEffect(() => {
    if (!target) return;
    let cancelled = false;

    void (async () => {
      try {
        const root = hostRef.current;
        if (!root) throw new Error("PDF container unavailable.");

        const payAmt =
          target.upiQrAmount !== undefined
            ? target.upiQrAmount
            : target.invoice.balance_due;
        const expectQr =
          Boolean(target.profile.upi_id?.includes("@")) &&
          payAmt > 0 &&
          !(target.invoice.balance_due <= 0 && target.invoice.total_amount > 0);

        await waitForDomAssets(root, expectQr);
        if (cancelled) return;

        const pages = Array.from(
          root.querySelectorAll<HTMLElement>(".invoice-print-page")
        );
        if (pages.length === 0) {
          throw new Error("Could not find invoice pages to export.");
        }

        const [{ toJpeg }, { jsPDF }] = await Promise.all([
          import("html-to-image"),
          import("jspdf"),
        ]);

        const doc = new jsPDF({
          orientation: "portrait",
          unit: "mm",
          format: "a4",
          compress: true,
        });

        for (let i = 0; i < pages.length; i += 1) {
          const pageEl = pages[i];
          let dataUrl: string;
          try {
            dataUrl = await toJpeg(pageEl, {
              quality: 0.94,
              pixelRatio: 2,
              backgroundColor: "#ffffff",
              cacheBust: true,
            });
          } catch {
            // Retry without external stylesheets/fonts if CORS restricts font embedding
            dataUrl = await toJpeg(pageEl, {
              quality: 0.94,
              pixelRatio: 2,
              backgroundColor: "#ffffff",
              skipFonts: true,
            });
          }

          if (cancelled) return;
          if (i > 0) doc.addPage("a4", "portrait");

          const pageW = 210;
          const pageH = 297;
          const ratio = pageEl.offsetHeight / Math.max(pageEl.offsetWidth, 1);
          const renderedH = pageW * ratio;
          if (renderedH <= pageH + 1) {
            doc.addImage(dataUrl, "JPEG", 0, 0, pageW, Math.min(pageH, renderedH));
          } else {
            const fitW = (pageH / renderedH) * pageW;
            const xOffset = (pageW - fitW) / 2;
            doc.addImage(dataUrl, "JPEG", xOffset, 0, fitW, pageH);
          }
        }

        const fileName = `${sanitizePdfFilename(
          target.invoice.invoice_number || "invoice"
        )}.pdf`;
        doc.save(fileName);
        showToast(`Downloaded ${fileName} (${pages.length} pages).`);
      } catch (err) {
        if (!cancelled) {
          showToast(
            err instanceof Error ? err.message : "Failed to generate PDF.",
            "error"
          );
        }
      } finally {
        if (!cancelled) {
          setTarget(null);
          setDownloadingKey(null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [target, showToast]);

  const pdfHostNode = target ? (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="fixed -left-[12000px] top-0 w-[794px] bg-white pointer-events-none select-none opacity-100 z-[-1]"
    >
      {(() => {
        const TemplateComponent = getInvoiceTemplate(target.invoice.template_id).Component;
        return (
          <TemplateComponent
            invoice={target.invoice}
            items={target.items}
            profile={target.profile}
            upiQrAmount={target.upiQrAmount}
            pdfMode
          />
        );
      })()}
    </div>
  ) : null;

  return { downloadingKey, downloadInvoicePdf, pdfHostNode };
}
