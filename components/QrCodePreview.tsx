"use client";

import { useEffect, useRef } from "react";
import type QRCodeStyling from "qr-code-styling";
import { buildQrStylingOptions, createBadgedLogoDataUrl } from "@/lib/qr";
import type {
  QrColorMode,
  QrCornerStyle,
  QrDotStyle,
  QrLogoBadgeShape,
} from "@/lib/types";

interface QrCodePreviewProps {
  url: string;
  color: string;
  colorMode?: QrColorMode;
  gradientColor?: string;
  dotStyle?: QrDotStyle;
  cornerStyle?: QrCornerStyle;
  logoUrl?: string | null;
  logoBadgeShape?: QrLogoBadgeShape;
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
  colorMode = "solid",
  gradientColor = "#2563EB",
  dotStyle = "rounded",
  cornerStyle = "extra-rounded",
  logoUrl,
  logoBadgeShape = "rounded",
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
          const [QRCodeStylingCtor, embeddedLogo] = await Promise.all([
            getQRCodeStyling(),
            showLogo && logoUrl
              ? createBadgedLogoDataUrl(logoUrl, logoBadgeShape)
              : Promise.resolve(null),
          ]);

          if (!active || !containerRef.current) return;

          const renderSize = Math.max(size, 160);
          const options = buildQrStylingOptions({
            url,
            qrColor: color,
            colorMode,
            gradientColor,
            dotStyle,
            cornerStyle,
            size: renderSize,
            type: "svg",
            margin: size < 80 ? 6 : 4,
            embeddedLogo,
          });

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
  }, [
    url,
    color,
    colorMode,
    gradientColor,
    dotStyle,
    cornerStyle,
    logoUrl,
    logoBadgeShape,
    size,
    showLogo,
  ]);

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
    </div>
  );
}
