"use client";

import type { UpiAppId } from "@/lib/qr-modes";

export function UpiAppLogo({ appId }: { appId: UpiAppId }) {
  switch (appId) {
    case "gpay":
      return (
        <span
          className="inline-flex items-center gap-1.5 select-none"
          aria-hidden="true"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path
              d="M21.8 12.23c0-.7-.06-1.4-.18-2.07H12v3.92h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.49Z"
              fill="#4285F4"
            />
            <path
              d="M12 22c2.76 0 5.08-.91 6.77-2.48l-3.3-2.56c-.91.61-2.08.98-3.47.98-2.67 0-4.93-1.8-5.74-4.23H2.85v2.64A10 10 0 0 0 12 22Z"
              fill="#34A853"
            />
            <path
              d="M6.26 13.71A5.99 5.99 0 0 1 5.95 12c0-.59.11-1.17.31-1.71V7.65H2.85A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.35l3.19-2.64Z"
              fill="#FBBC05"
            />
            <path
              d="M12 6.06c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 3.01 14.76 2 12 2A10 10 0 0 0 2.85 7.65l3.41 2.64C7.07 7.86 9.33 6.06 12 6.06Z"
              fill="#EA4335"
            />
          </svg>
          <span className="font-heading text-[14px] font-bold tracking-tight text-[#3C4043]">
            Pay
          </span>
        </span>
      );

    case "phonepe":
      return (
        <span
          className="inline-flex items-center gap-1.5 select-none"
          aria-hidden="true"
        >
          <svg width="22" height="22" viewBox="0 0 32 32" fill="none">
            <rect width="32" height="32" rx="9" fill="#5F259F" />
            <text
              x="16"
              y="22"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="16"
              fontWeight="700"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              पे
            </text>
          </svg>
          <span className="font-heading text-[13px] font-extrabold tracking-tight text-[#5F259F]">
            PhonePe
          </span>
        </span>
      );

    case "paytm":
      return (
        <span
          className="inline-flex items-center select-none font-heading text-[15px] font-extrabold tracking-tight"
          aria-hidden="true"
        >
          <span className="text-[#002970]">Pay</span>
          <span className="text-[#00BAF2]">tm</span>
        </span>
      );

    case "bhim":
      return (
        <span
          className="inline-flex items-center gap-1.5 select-none"
          aria-hidden="true"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M9.5 3L16 12L9.5 21H5.5L12 12L5.5 3H9.5Z" fill="#F37021" />
            <path d="M14.5 3L21 12L14.5 21H10.5L17 12L10.5 3H14.5Z" fill="#008B45" />
          </svg>
          <span className="font-heading text-[13px] font-extrabold tracking-tight text-[#151617]">
            BHIM
          </span>
        </span>
      );
  }
}
