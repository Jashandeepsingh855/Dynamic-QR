import { TrifoldAgencyTemplate } from "./TrifoldAgencyTemplate";
import type { InvoiceTemplateDefinition } from "./types";

export const TEMPLATE_REGISTRY: Record<string, InvoiceTemplateDefinition> = {
  "trifold-agency": {
    id: "trifold-agency",
    name: "Tri-Fold Agency",
    description:
      "3-panel dark charcoal & off-white studio invoice with cover, itemized INR sheet, and services back panel.",
    orientation: "landscape",
    Component: TrifoldAgencyTemplate,
  },
};

export const TEMPLATE_LIST = Object.values(TEMPLATE_REGISTRY);

export function getInvoiceTemplate(id: string): InvoiceTemplateDefinition {
  return TEMPLATE_REGISTRY[id] ?? TEMPLATE_REGISTRY["trifold-agency"];
}
