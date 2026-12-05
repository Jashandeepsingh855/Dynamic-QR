import type { HTMLAttributes } from "react";

interface QRNovaLogoProps extends HTMLAttributes<HTMLDivElement> {
  size?: "xs" | "sm" | "md" | "lg";
  showWordmark?: boolean;
  tone?: "light" | "dark";
}

const SIZE_MAP = {
  xs: { box: "w-6 h-6 rounded-lg", text: "text-xs" },
  sm: { box: "w-7 h-7 rounded-xl", text: "text-sm" },
  md: { box: "w-9 h-9 rounded-xl", text: "text-base" },
  lg: { box: "w-11 h-11 rounded-2xl", text: "text-lg" },
} as const;

export function QRNovaMark({
  className = "w-7 h-7",
  tone = "light",
}: {
  className?: string;
  tone?: "light" | "dark";
}) {
  const bg = tone === "dark" ? "#25262A" : "#212224";
  const fg = "#FFFFFF";
  const accent = "#F5E0C0";
  const spark = "#C79C5B";

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="12" fill={bg} />
      {/* Subtle inner frame accent */}
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="11"
        stroke={accent}
        strokeOpacity="0.16"
        strokeWidth="1"
      />
      {/* Top-left QR finder square */}
      <rect x="8.5" y="8.5" width="9.5" height="9.5" rx="2.5" stroke={fg} strokeWidth="2.2" />
      <rect x="11.75" y="11.75" width="3" height="3" rx="0.9" fill={accent} />

      {/* Top-right QR finder square */}
      <rect x="22" y="8.5" width="9.5" height="9.5" rx="2.5" stroke={fg} strokeWidth="2.2" />
      <rect x="25.25" y="11.75" width="3" height="3" rx="0.9" fill={fg} />

      {/* Bottom-left QR finder square */}
      <rect x="8.5" y="22" width="9.5" height="9.5" rx="2.5" stroke={fg} strokeWidth="2.2" />
      <rect x="11.75" y="25.25" width="3" height="3" rx="0.9" fill={fg} />

      {/* Bottom-right Nova 4-point star */}
      <path
        d="M27.2 20.5L28.7 25.3L33.5 26.8L28.7 28.3L27.2 33.1L25.7 28.3L20.9 26.8L25.7 25.3L27.2 20.5Z"
        fill={accent}
      />
      <circle cx="27.2" cy="26.8" r="1.35" fill={spark} />
    </svg>
  );
}

export function QRNovaLogo({
  size = "sm",
  showWordmark = true,
  tone = "light",
  className = "",
  ...rest
}: QRNovaLogoProps) {
  const spec = SIZE_MAP[size];
  const primaryText = tone === "dark" ? "text-white" : "text-[#151617]";
  const accentText = tone === "dark" ? "text-[#F5E0C0]" : "text-[#C79C5B]";

  return (
    <div
      className={`inline-flex items-center gap-2 shrink-0 ${className}`}
      {...rest}
    >
      <QRNovaMark className={`${spec.box} shrink-0 shadow-xs`} tone={tone} />
      {showWordmark && (
        <span
          className={`font-heading ${spec.text} font-extrabold tracking-tight ${primaryText}`}
        >
          QR<span className={accentText}>Nova</span>
        </span>
      )}
    </div>
  );
}
