"use client";

import { Calendar, Infinity as InfinityIcon, ClockAlert } from "lucide-react";
import {
  addSubscriptionDuration,
  formatLocalDateInput,
  formatSubscriptionRange,
  getStandeeEffectiveStatus,
} from "@/lib/cards";

interface SubscriptionScheduleFieldsProps {
  startDate: string;
  endDate: string;
  isActive?: boolean;
  onStartDateChange: (next: string) => void;
  onEndDateChange: (next: string) => void;
  idPrefix?: string;
  offlineNote?: boolean;
}

export function SubscriptionScheduleFields({
  startDate,
  endDate,
  isActive = true,
  onStartDateChange,
  onEndDateChange,
  idPrefix = "standee",
  offlineNote = false,
}: SubscriptionScheduleFieldsProps) {
  const todayStr = formatLocalDateInput();
  const baseStart = startDate || todayStr;
  const oneYearEnd = addSubscriptionDuration(baseStart, "1_year");
  const oneMonthEnd = addSubscriptionDuration(baseStart, "1_month");

  const isLifetime = !endDate;
  const isOneYearPreset = Boolean(endDate) && endDate === oneYearEnd;
  const isOneMonthPreset = Boolean(endDate) && endDate === oneMonthEnd;
  const hasInvalidOrder = Boolean(startDate && endDate && endDate < startDate);

  const effectiveStatus = getStandeeEffectiveStatus({
    is_active: isActive,
    start_date: startDate || null,
    end_date: endDate || null,
  });

  const rangeSummary = formatSubscriptionRange(
    startDate || null,
    endDate || null
  );

  function applyDurationPreset(preset: "1_year" | "1_month") {
    const resolvedStart = startDate || formatLocalDateInput();
    if (!startDate) {
      onStartDateChange(resolvedStart);
    }
    onEndDateChange(addSubscriptionDuration(resolvedStart, preset));
  }

  return (
    <div className="space-y-3">
      {/* Quick Presets */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#6A6D6B]">
          Quick Plan Presets
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyDurationPreset("1_year")}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              isOneYearPreset
                ? "bg-[#212224] text-white"
                : "bg-[#F4F5F4] border border-[#E6E8E7] text-[#151617] hover:bg-[#EAECEB]"
            }`}
          >
            +1 Year
          </button>
          <button
            type="button"
            onClick={() => applyDurationPreset("1_month")}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              isOneMonthPreset
                ? "bg-[#212224] text-white"
                : "bg-[#F4F5F4] border border-[#E6E8E7] text-[#151617] hover:bg-[#EAECEB]"
            }`}
          >
            +1 Month
          </button>
          <button
            type="button"
            onClick={() => onEndDateChange("")}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              isLifetime
                ? "bg-[#F5E0C0] border border-[#ECD0A6] text-[#151617]"
                : "bg-[#F4F5F4] border border-[#E6E8E7] text-[#151617] hover:bg-[#EAECEB]"
            }`}
          >
            <InfinityIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>No Expiry (Lifetime)</span>
          </button>
        </div>
      </div>

      {/* Date Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-start-date`}
            className="block text-xs font-semibold text-[#151617]"
          >
            Start Date
          </label>
          <div className="relative">
            <Calendar
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6A6D6B] pointer-events-none"
              aria-hidden="true"
            />
            <input
              id={`${idPrefix}-start-date`}
              type="date"
              value={startDate}
              onChange={(e) => onStartDateChange(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-2xl border border-[#E6E8E7] bg-[#F4F5F4] font-mono text-xs sm:text-sm text-[#151617] focus:bg-white focus:border-[#151617] focus:outline-none transition-colors"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${idPrefix}-end-date`}
              className="block text-xs font-semibold text-[#151617]"
            >
              End Date (Expiry)
            </label>
            {endDate && (
              <button
                type="button"
                onClick={() => onEndDateChange("")}
                className="text-[11px] font-semibold text-[#6A6D6B] hover:text-[#151617] cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          <div className="relative">
            <Calendar
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6A6D6B] pointer-events-none"
              aria-hidden="true"
            />
            <input
              id={`${idPrefix}-end-date`}
              type="date"
              min={startDate || undefined}
              value={endDate}
              onChange={(e) => onEndDateChange(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-2xl border border-[#E6E8E7] bg-[#F4F5F4] font-mono text-xs sm:text-sm text-[#151617] focus:bg-white focus:border-[#151617] focus:outline-none transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Live Summary or Validation Warning */}
      {hasInvalidOrder ? (
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 border border-rose-200 px-3 py-2 flex items-center gap-2 text-xs text-rose-700 font-medium"
        >
          <ClockAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>End Date cannot be earlier than Start Date.</span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F4F5F4] border border-[#E6E8E7] px-3 py-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                effectiveStatus === "active"
                  ? "bg-[#F5E0C0] text-[#151617]"
                  : effectiveStatus === "expired"
                  ? "bg-rose-100 text-rose-700"
                  : effectiveStatus === "scheduled"
                  ? "bg-[#D6E2FA] text-[#151617]"
                  : "bg-[#EAECEB] text-[#6A6D6B]"
              }`}
            >
              {effectiveStatus === "active"
                ? "Active"
                : effectiveStatus === "expired"
                ? "Expired"
                : effectiveStatus === "scheduled"
                ? "Scheduled"
                : "Paused"}
            </span>
            <span className="font-mono text-[11px] font-medium text-[#151617] truncate">
              {rangeSummary}
            </span>
          </div>
          <span className="text-[11px] text-[#6A6D6B]">
            {endDate
              ? "Auto-pauses after End Date"
              : "Leave End Date blank for Lifetime"}
          </span>
        </div>
      )}

      {offlineNote && (
        <p className="text-[11px] text-[#6A6D6B]">
          Tracked in your dashboard fleet ledger; automatic expiry routing lock applies to dynamic /slug QR &amp; NFC standees.
        </p>
      )}
    </div>
  );
}
