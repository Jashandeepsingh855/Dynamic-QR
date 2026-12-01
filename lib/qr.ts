"use client";

export interface QrExportOptions {
  url: string;
  qrColor: string;
  logoUrl?: string | null;
  labelText?: string | null;
  slug: string;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Renders a crisp 1000x1200px print-ready PNG combining the High-ECC QR code,
 * a centered white padded logo badge (max 22% of QR width), and the bottom label.
 */
export async function downloadPrintReadyQrPng({
  url,
  qrColor,
  logoUrl,
  labelText,
  slug,
}: QrExportOptions): Promise<void> {
  const { default: QRCodeStyling } = await import("qr-code-styling");

  const qrSize = 840;
  const qr = new QRCodeStyling({
    width: qrSize,
    height: qrSize,
    type: "canvas",
    data: url,
    margin: 12,
    qrOptions: {
      errorCorrectionLevel: "H",
    },
    dotsOptions: {
      color: qrColor || "#0F172A",
      type: "rounded",
    },
    cornersSquareOptions: {
      color: qrColor || "#0F172A",
      type: "extra-rounded",
    },
    cornersDotOptions: {
      color: qrColor || "#0F172A",
      type: "dot",
    },
    backgroundOptions: {
      color: "#FFFFFF",
    },
  });

  const rawBlob = await qr.getRawData("png");
  if (!rawBlob) {
    throw new Error("Failed to generate QR image data.");
  }

  const blob =
    rawBlob instanceof Blob ? rawBlob : new Blob([new Uint8Array(rawBlob)], { type: "image/png" });
  const qrObjectUrl = URL.createObjectURL(blob);

  try {
    const qrImg = await loadImage(qrObjectUrl);

    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 1200;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");

    // Crisp white PVC card print background
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle outer border for print bleed alignment
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 20, 20, 960, 1160, 36);
    ctx.stroke();

    // Draw QR matrix centered horizontally
    const qrX = (canvas.width - qrSize) / 2;
    const qrY = 64;
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

    // Draw centered logo inside a white padded badge (max 22% of QR width)
    if (logoUrl) {
      try {
        const logoImg = await loadImage(logoUrl);
        const badgeSize = Math.floor(qrSize * 0.21); // 176px <= 22% of 840px
        const badgeX = qrX + (qrSize - badgeSize) / 2;
        const badgeY = qrY + (qrSize - badgeSize) / 2;

        ctx.save();
        ctx.fillStyle = "#FFFFFF";
        ctx.shadowColor = "rgba(15, 23, 42, 0.12)";
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 4;
        drawRoundedRect(ctx, badgeX, badgeY, badgeSize, badgeSize, 28);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = "#E2E8F0";
        ctx.lineWidth = 3;
        drawRoundedRect(ctx, badgeX, badgeY, badgeSize, badgeSize, 28);
        ctx.stroke();

        const padding = 20;
        const maxLogoSize = badgeSize - padding * 2;
        const scale = Math.min(
          maxLogoSize / (logoImg.width || maxLogoSize),
          maxLogoSize / (logoImg.height || maxLogoSize)
        );
        const drawW = (logoImg.width || maxLogoSize) * scale;
        const drawH = (logoImg.height || maxLogoSize) * scale;
        const drawX = badgeX + (badgeSize - drawW) / 2;
        const drawY = badgeY + (badgeSize - drawH) / 2;

        ctx.drawImage(logoImg, drawX, drawY, drawW, drawH);
      } catch {
        // Skip logo overlay if remote image fails CORS so QR export still succeeds.
      }
    }

    // Bottom business label printed neatly underneath
    const finalLabel = (labelText || "").trim();
    if (finalLabel) {
      ctx.fillStyle = "#0F172A";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      let fontSize = 46;
      ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", Inter, system-ui, sans-serif`;
      while (ctx.measureText(finalLabel).width > 860 && fontSize > 26) {
        fontSize -= 2;
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", Inter, system-ui, sans-serif`;
      }
      ctx.fillText(finalLabel, canvas.width / 2, 1005);
    }

    // Subtle footer instruction
    ctx.fillStyle = "#64748B";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 24px "JetBrains Mono", ui-monospace, monospace`;
    ctx.fillText("TAP NFC OR SCAN QR TO REVIEW", canvas.width / 2, 1085);

    const pngUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = `${slug || "tapreview"}-print-qr.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(qrObjectUrl);
  }
}
