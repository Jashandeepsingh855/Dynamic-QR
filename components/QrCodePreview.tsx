"use client";

import { useEffect, useRef } from "react";
import type QRCodeStyling from "qr-code-styling";

interface QrCodePreviewProps {
  url: string;
  color: string;
  logoUrl?: string | null;
  size?: number;
  showLogo?: boolean;
  className?: string;
}

let qrConstructorPromise: Promise<typeof QRCodeStyling> | null = null;

function getQRCodeStyling() {
  if (!qrConstructorPromise) {
    qrConstructorPromise = import("qr-code-styling").then((m) => m.default);
  }
  return qrConstructorPromise;
}

export function QrCodePreview({
  url,
  color,
  logoUrl,
  size = 192,
  showLogo = true,
  className = "",
}: QrCodePreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const qrRef = useRef<QRCodeStyling | null>(null);

  useEffect(() => {
    let active = true;
    const container = containerRef.current;
    if (!container) return;

    const timer = setTimeout(
      () => {
        void (async () => {
          const QRCodeStylingCtor = await getQRCodeStyling();
          if (!active || !containerRef.current) return;

          const options = {
            width: size,
            height: size,
            type: "svg" as const,
            data: url || "https://tapreview.app",
            margin: size < 80 ? 2 : 4,
            qrOptions: {
              errorCorrectionLevel: "H" as const,
            },
            dotsOptions: {
              color: color || "#0F172A",
              type: "rounded" as const,
            },
            cornersSquareOptions: {
              color: color || "#0F172A",
              type: "extra-rounded" as const,
            },
            cornersDotOptions: {
              color: color || "#0F172A",
              type: "dot" as const,
            },
            backgroundOptions: {
              color: "#FFFFFF",
            },
          };

          if (!qrRef.current) {
            qrRef.current = new QRCodeStylingCtor(options);
            containerRef.current.replaceChildren();
            qrRef.current.append(containerRef.current);
          } else {
            qrRef.current.update(options);
          }
        })();
      },
      qrRef.current ? 120 : 0
    );

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [url, color, size]);

  useEffect(() => {
    const container = containerRef.current;
    return () => {
      qrRef.current = null;
      container?.replaceChildren();
    };
  }, []);

  return (
    <div
      className={`relative inline-flex items-center justify-center bg-white ${className}`}
      style={{ width: size, height: size }}
    >
      <div
        ref={containerRef}
        className="w-full h-full [&>svg]:w-full [&>svg]:h-full"
      />
      {showLogo && logoUrl && (
        <div
          className="absolute flex items-center justify-center rounded-xl bg-white border border-slate-200 shadow-sm p-1.5 pointer-events-none"
          style={{
            width: Math.floor(size * 0.21),
            height: Math.floor(size * 0.21),
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logoUrl}
            alt="Business logo"
            className="w-full h-full object-contain rounded-lg"
          />
        </div>
      )}
    </div>
  );
}
