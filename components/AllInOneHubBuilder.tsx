"use client";

import {
  AtSign,
  Check,
  Contact2,
  Globe,
  IndianRupee,
  MessageSquare,
  Star,
} from "lucide-react";
import {
  ALL_IN_ONE_SERVICES,
  normalizeInstagramProfile,
  type AllInOneServiceId,
} from "@/lib/qr-modes";

export interface AllInOneHubFormState {
  businessName: string;
  tagline: string;
  enabledServices: AllInOneServiceId[];
  googleReviewUrl: string;
  contactPhone: string;
  contactRole: string;
  contactEmail: string;
  contactCity: string;
  whatsappSameAsContact: boolean;
  whatsappPhone: string;
  whatsappMessage: string;
  instagramHandleOrUrl: string;
  upiId: string;
  upiPayeeName: string;
  upiAmount: string;
  upiNote: string;
  websiteLabel: string;
  websiteUrl: string;
}

export const INITIAL_ALL_IN_ONE_STATE: AllInOneHubFormState = {
  businessName: "",
  tagline: "",
  enabledServices: ["google_review", "contact", "whatsapp", "instagram", "upi"],
  googleReviewUrl: "",
  contactPhone: "+91 ",
  contactRole: "",
  contactEmail: "",
  contactCity: "",
  whatsappSameAsContact: true,
  whatsappPhone: "+91 ",
  whatsappMessage: "Hi! I scanned your QR standee and would like to connect.",
  instagramHandleOrUrl: "",
  upiId: "",
  upiPayeeName: "",
  upiAmount: "",
  upiNote: "",
  websiteLabel: "View Menu / Website",
  websiteUrl: "",
};

const SERVICE_ICONS: Record<AllInOneServiceId, typeof Star> = {
  google_review: Star,
  contact: Contact2,
  whatsapp: MessageSquare,
  instagram: AtSign,
  upi: IndianRupee,
  website: Globe,
};

interface AllInOneHubBuilderProps {
  value: AllInOneHubFormState;
  onChange: (patch: Partial<AllInOneHubFormState>) => void;
  onToggleService: (serviceId: AllInOneServiceId) => void;
}

export function AllInOneHubBuilder({
  value,
  onChange,
  onToggleService,
}: AllInOneHubBuilderProps) {
  const enabledSet = new Set(value.enabledServices);
  const igPreview = normalizeInstagramProfile(value.instagramHandleOrUrl);

  return (
    <div className="space-y-4">
      {/* Client Identity */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="space-y-1.5">
          <label
            htmlFor="hub-business-name"
            className="block text-xs font-semibold text-[#151617]"
          >
            Client / Business Name *
          </label>
          <input
            id="hub-business-name"
            type="text"
            required
            value={value.businessName}
            onChange={(e) => onChange({ businessName: e.target.value })}
            placeholder="e.g. Royal Spice Kitchen"
            className="w-full px-3.5 py-2.5 rounded-2xl text-sm text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="hub-tagline"
            className="block text-xs font-semibold text-[#151617]"
          >
            Subtitle / Category (Optional)
          </label>
          <input
            id="hub-tagline"
            type="text"
            value={value.tagline}
            onChange={(e) => onChange({ tagline: e.target.value })}
            placeholder="e.g. Fine Dining · Sector 17, Chandigarh"
            className="w-full px-3.5 py-2.5 rounded-2xl text-sm text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
          />
        </div>
      </div>

      {/* Platform / Service Selector */}
      <div className="space-y-2 rounded-2xl bg-[#F4F5F4] border border-[#E6E8E7] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#151617]">
              Select Client Services &amp; Platforms
            </p>
            <p className="text-[11px] text-[#6A6D6B]">
              Toggle only what this client needs — selected platforms appear on one QR hub.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#F5E0C0] text-[#151617] text-[11px] font-bold">
            {value.enabledServices.length} selected
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
          {ALL_IN_ONE_SERVICES.map((service) => {
            const Icon = SERVICE_ICONS[service.id];
            const checked = enabledSet.has(service.id);
            return (
              <button
                key={service.id}
                type="button"
                aria-pressed={checked}
                onClick={() => onToggleService(service.id)}
                className={`tr-btn-press flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  checked
                    ? "bg-[#212224] border-[#212224] text-white shadow-xs"
                    : "bg-white border-[#E6E8E7] text-[#6A6D6B] hover:border-[#151617]/35 hover:text-[#151617]"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      checked ? "text-[#F5E0C0]" : ""
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold truncate">
                    {service.shortLabel}
                  </span>
                </span>
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                    checked
                      ? "bg-[#F5E0C0] text-[#151617]"
                      : "bg-[#EAECEB] text-transparent"
                  }`}
                >
                  <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Service Input Cards */}
      <div className="space-y-3">
        {enabledSet.has("google_review") && (
          <div className="rounded-2xl border border-[#E6E8E7] bg-white p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#151617]">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" aria-hidden="true" />
                <span>Google Review Link *</span>
              </span>
              <button
                type="button"
                onClick={() => onToggleService("google_review")}
                className="text-[11px] font-semibold text-[#6A6D6B] hover:text-[#151617] cursor-pointer"
              >
                Remove
              </button>
            </div>
            <input
              type="url"
              required
              value={value.googleReviewUrl}
              onChange={(e) => onChange({ googleReviewUrl: e.target.value })}
              placeholder="https://g.page/r/your-business/review"
              className="w-full px-3.5 py-2 rounded-xl font-mono text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
            />
          </div>
        )}

        {enabledSet.has("contact") && (
          <div className="rounded-2xl border border-[#E6E8E7] bg-white p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#151617]">
                <Contact2 className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                <span>Save Contact (.vcf) &amp; Call *</span>
              </span>
              <button
                type="button"
                onClick={() => onToggleService("contact")}
                className="text-[11px] font-semibold text-[#6A6D6B] hover:text-[#151617] cursor-pointer"
              >
                Remove
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                aria-label="Contact Phone Number"
                value={value.contactPhone}
                onChange={(e) => onChange({ contactPhone: e.target.value })}
                placeholder="Phone: +91 98765 43210 *"
                className="w-full px-3 py-2 rounded-xl font-mono text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
              />
              <input
                type="text"
                aria-label="Contact Role or Title"
                value={value.contactRole}
                onChange={(e) => onChange({ contactRole: e.target.value })}
                placeholder="Role / Title (optional)"
                className="w-full px-3 py-2 rounded-xl text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
              />
              <input
                type="email"
                aria-label="Contact Email"
                value={value.contactEmail}
                onChange={(e) => onChange({ contactEmail: e.target.value })}
                placeholder="Email (optional)"
                className="w-full px-3 py-2 rounded-xl text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
              />
              <input
                type="text"
                aria-label="City or Address"
                value={value.contactCity}
                onChange={(e) => onChange({ contactCity: e.target.value })}
                placeholder="City / Address (optional)"
                className="w-full px-3 py-2 rounded-xl text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
              />
            </div>
          </div>
        )}

        {enabledSet.has("whatsapp") && (
          <div className="rounded-2xl border border-[#E6E8E7] bg-white p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#151617]">
                <MessageSquare className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                <span>WhatsApp Direct Chat *</span>
              </span>
              <div className="flex items-center gap-2">
                {enabledSet.has("contact") && (
                  <button
                    type="button"
                    onClick={() =>
                      onChange({ whatsappSameAsContact: !value.whatsappSameAsContact })
                    }
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer ${
                      value.whatsappSameAsContact
                        ? "bg-[#F5E0C0] text-[#151617]"
                        : "bg-[#EAECEB] text-[#6A6D6B]"
                    }`}
                  >
                    {value.whatsappSameAsContact ? "Same as Contact ✓" : "Custom Number"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleService("whatsapp")}
                  className="text-[11px] font-semibold text-[#6A6D6B] hover:text-[#151617] cursor-pointer"
                >
                  Remove
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {enabledSet.has("contact") && value.whatsappSameAsContact ? (
                <div className="px-3 py-2 rounded-xl bg-[#EAECEB]/65 border border-[#E6E8E7] font-mono text-xs text-[#6A6D6B] flex items-center">
                  Uses Contact: {value.contactPhone || "+91"}
                </div>
              ) : (
                <input
                  type="tel"
                  required
                  aria-label="WhatsApp Phone Number"
                  value={value.whatsappPhone}
                  onChange={(e) => onChange({ whatsappPhone: e.target.value })}
                  placeholder="WhatsApp: +91 98765 43210 *"
                  className="w-full px-3 py-2 rounded-xl font-mono text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
                />
              )}
              <input
                type="text"
                aria-label="Pre-filled WhatsApp Message"
                value={value.whatsappMessage}
                onChange={(e) => onChange({ whatsappMessage: e.target.value })}
                placeholder="Pre-filled greeting message"
                className="w-full px-3 py-2 rounded-xl text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
              />
            </div>
          </div>
        )}

        {enabledSet.has("instagram") && (
          <div className="rounded-2xl border border-[#E6E8E7] bg-white p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#151617]">
                <AtSign className="w-3.5 h-3.5 text-[#BE185D]" aria-hidden="true" />
                <span>Instagram Profile *</span>
              </span>
              <button
                type="button"
                onClick={() => onToggleService("instagram")}
                className="text-[11px] font-semibold text-[#6A6D6B] hover:text-[#151617] cursor-pointer"
              >
                Remove
              </button>
            </div>
            <input
              type="text"
              required
              aria-label="Instagram Handle or URL"
              value={value.instagramHandleOrUrl}
              onChange={(e) => onChange({ instagramHandleOrUrl: e.target.value })}
              placeholder="@royalspicekitchen or https://instagram.com/royalspicekitchen"
              className="w-full px-3.5 py-2 rounded-xl font-mono text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
            />
            {igPreview && (
              <p className="text-[11px] font-mono text-[#0F766E]">
                → {igPreview.url}
              </p>
            )}
          </div>
        )}

        {enabledSet.has("upi") && (
          <div className="rounded-2xl border border-[#E6E8E7] bg-white p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#151617]">
                <IndianRupee className="w-3.5 h-3.5 text-[#151617]" aria-hidden="true" />
                <span>UPI Payment *</span>
              </span>
              <button
                type="button"
                onClick={() => onToggleService("upi")}
                className="text-[11px] font-semibold text-[#6A6D6B] hover:text-[#151617] cursor-pointer"
              >
                Remove
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                aria-label="Payee UPI ID"
                value={value.upiId}
                onChange={(e) => onChange({ upiId: e.target.value })}
                placeholder="UPI ID: business@okaxis *"
                className="w-full px-3 py-2 rounded-xl font-mono text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
              />
              <input
                type="text"
                aria-label="UPI Payee Name"
                value={value.upiPayeeName}
                onChange={(e) => onChange({ upiPayeeName: e.target.value })}
                placeholder={
                  value.businessName.trim()
                    ? `Payee Name (default: ${value.businessName.trim()})`
                    : "Payee Name (optional)"
                }
                className="w-full px-3 py-2 rounded-xl text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
              />
              <input
                type="number"
                min="1"
                step="0.01"
                aria-label="Fixed UPI Amount"
                value={value.upiAmount}
                onChange={(e) => onChange({ upiAmount: e.target.value })}
                placeholder="Fixed Amount ₹ (optional)"
                className="w-full px-3 py-2 rounded-xl font-mono text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
              />
              <input
                type="text"
                aria-label="UPI Note"
                value={value.upiNote}
                onChange={(e) => onChange({ upiNote: e.target.value })}
                placeholder="Transaction note (optional)"
                className="w-full px-3 py-2 rounded-xl text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
              />
            </div>
          </div>
        )}

        {enabledSet.has("website") && (
          <div className="rounded-2xl border border-[#E6E8E7] bg-white p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#151617]">
                <Globe className="w-3.5 h-3.5 text-[#151617]" aria-hidden="true" />
                <span>Website / Digital Menu *</span>
              </span>
              <button
                type="button"
                onClick={() => onToggleService("website")}
                className="text-[11px] font-semibold text-[#6A6D6B] hover:text-[#151617] cursor-pointer"
              >
                Remove
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                aria-label="Website Button Label"
                value={value.websiteLabel}
                onChange={(e) => onChange({ websiteLabel: e.target.value })}
                placeholder="Button label (e.g. View Menu)"
                className="w-full px-3 py-2 rounded-xl text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
              />
              <input
                type="url"
                required
                aria-label="Website URL"
                value={value.websiteUrl}
                onChange={(e) => onChange({ websiteUrl: e.target.value })}
                placeholder="https://yourbusiness.com/menu *"
                className="w-full px-3 py-2 rounded-xl font-mono text-xs text-[#151617] bg-[#F4F5F4] border border-[#E6E8E7] focus:bg-white focus:border-[#151617] focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
