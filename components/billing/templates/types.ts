import type { BillingProfile, InvoiceItemInput, InvoiceRecord } from "@/lib/billing";

export interface InvoiceTemplateProps {
  invoice: InvoiceRecord;
  items: InvoiceItemInput[];
  profile: BillingProfile;
  upiQrAmount?: number;
  pdfMode?: boolean;
}

export interface InvoiceTemplateDefinition {
  id: string;
  name: string;
  description: string;
  orientation: "landscape" | "portrait";
  Component: React.ComponentType<InvoiceTemplateProps>;
}
