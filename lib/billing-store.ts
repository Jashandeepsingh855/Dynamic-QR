"use client";

import { createClient } from "@/lib/supabase/client";
import {
  EMPTY_BILLING_PROFILE,
  type BillingProfile,
  type InvoiceItemInput,
  type InvoiceRecord,
  type InvoiceStatus,
} from "./billing";

const PROFILE_KEY = (uid: string) => `tapreview_billing_profile_${uid}`;
const INVOICES_KEY = (uid: string) => `tapreview_billing_invoices_${uid}`;

function isMissingTableError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; message?: string };
  return (
    e.code === "PGRST205" ||
    e.code === "42P01" ||
    (typeof e.message === "string" &&
      (e.message.includes("Could not find the table") ||
        e.message.includes("does not exist")))
  );
}

function readLocalProfile(userId: string): BillingProfile {
  if (typeof window === "undefined") return EMPTY_BILLING_PROFILE;
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY(userId));
    return raw
      ? { ...EMPTY_BILLING_PROFILE, ...JSON.parse(raw) }
      : EMPTY_BILLING_PROFILE;
  } catch {
    return EMPTY_BILLING_PROFILE;
  }
}

function writeLocalProfile(userId: string, profile: BillingProfile) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PROFILE_KEY(userId), JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

function readLocalInvoices(userId: string): InvoiceRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(INVOICES_KEY(userId));
    return raw ? (JSON.parse(raw) as InvoiceRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalInvoices(userId: string, invoices: InvoiceRecord[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(INVOICES_KEY(userId), JSON.stringify(invoices));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadBillingProfile(userId: string): Promise<{
  profile: BillingProfile;
  source: "supabase" | "local";
}> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("billing_profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      if (isMissingTableError(error)) {
        return { profile: readLocalProfile(userId), source: "local" };
      }
      throw error;
    }

    if (!data) {
      return { profile: readLocalProfile(userId), source: "supabase" };
    }

    const profile: BillingProfile = {
      ...EMPTY_BILLING_PROFILE,
      ...data,
      default_terms: Array.isArray(data.default_terms)
        ? data.default_terms
        : EMPTY_BILLING_PROFILE.default_terms,
      cover_pillars: Array.isArray(data.cover_pillars)
        ? data.cover_pillars
        : EMPTY_BILLING_PROFILE.cover_pillars,
      service_tiles: Array.isArray(data.service_tiles)
        ? data.service_tiles
        : EMPTY_BILLING_PROFILE.service_tiles,
    };
    writeLocalProfile(userId, profile);
    return { profile, source: "supabase" };
  } catch {
    return { profile: readLocalProfile(userId), source: "local" };
  }
}

export async function saveBillingProfile(
  userId: string,
  profile: BillingProfile
): Promise<{ profile: BillingProfile; source: "supabase" | "local" }> {
  writeLocalProfile(userId, profile);
  try {
    const supabase = createClient();
    const payload = {
      user_id: userId,
      brand_name: profile.brand_name,
      tagline: profile.tagline,
      logo_url: profile.logo_url,
      accent_color: profile.accent_color || "#D4F408",
      contact_email: profile.contact_email,
      phone: profile.phone,
      website: profile.website,
      upi_id: profile.upi_id,
      bank_name: profile.bank_name,
      account_number: profile.account_number,
      ifsc: profile.ifsc,
      default_terms: profile.default_terms,
      cover_pillars: profile.cover_pillars,
      service_tiles: profile.service_tiles,
    };

    const { data, error } = await supabase
      .from("billing_profiles")
      .upsert(payload, { onConflict: "user_id" })
      .select()
      .single();

    if (error) {
      if (isMissingTableError(error)) {
        return { profile, source: "local" };
      }
      throw error;
    }

    return {
      profile: { ...EMPTY_BILLING_PROFILE, ...data },
      source: "supabase",
    };
  } catch (err) {
    if (isMissingTableError(err)) {
      return { profile, source: "local" };
    }
    throw err;
  }
}

export async function loadInvoices(userId: string): Promise<{
  invoices: InvoiceRecord[];
  source: "supabase" | "local";
}> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("invoices")
      .select("*, invoice_items(*)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      if (isMissingTableError(error)) {
        return { invoices: readLocalInvoices(userId), source: "local" };
      }
      throw error;
    }

    const mapped: InvoiceRecord[] = (data ?? []).map((row) => {
      const rawItems = Array.isArray(row.invoice_items)
        ? (row.invoice_items as InvoiceItemInput[])
        : [];
      return {
        ...row,
        due_date: row.due_date ?? "",
        client_email: row.client_email ?? "",
        client_phone: row.client_phone ?? "",
        client_address: row.client_address ?? "",
        client_gstin: row.client_gstin ?? "",
        linked_card_slug: row.linked_card_slug ?? "",
        notes: row.notes ?? "",
        items: rawItems.sort((a, b) => a.sort_order - b.sort_order),
      } as InvoiceRecord;
    });

    return { invoices: mapped, source: "supabase" };
  } catch {
    return { invoices: readLocalInvoices(userId), source: "local" };
  }
}

export async function loadInvoiceById(
  userId: string,
  invoiceId: string
): Promise<{ invoice: InvoiceRecord | null; source: "supabase" | "local" }> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("invoices")
      .select("*, invoice_items(*)")
      .eq("user_id", userId)
      .eq("id", invoiceId)
      .maybeSingle();

    if (error) {
      if (isMissingTableError(error)) {
        const local = readLocalInvoices(userId).find((i) => i.id === invoiceId) ?? null;
        return { invoice: local, source: "local" };
      }
      throw error;
    }

    if (!data) {
      const local = readLocalInvoices(userId).find((i) => i.id === invoiceId) ?? null;
      return { invoice: local, source: local ? "local" : "supabase" };
    }

    const rawItems = Array.isArray(data.invoice_items)
      ? (data.invoice_items as InvoiceItemInput[])
      : [];
    return {
      invoice: {
        ...data,
        due_date: data.due_date ?? "",
        client_email: data.client_email ?? "",
        client_phone: data.client_phone ?? "",
        client_address: data.client_address ?? "",
        client_gstin: data.client_gstin ?? "",
        linked_card_slug: data.linked_card_slug ?? "",
        notes: data.notes ?? "",
        items: rawItems.sort((a, b) => a.sort_order - b.sort_order),
      } as InvoiceRecord,
      source: "supabase",
    };
  } catch {
    const local = readLocalInvoices(userId).find((i) => i.id === invoiceId) ?? null;
    return { invoice: local, source: "local" };
  }
}

export async function saveInvoice(
  userId: string,
  invoice: InvoiceRecord,
  items: InvoiceItemInput[]
): Promise<{ invoice: InvoiceRecord; source: "supabase" | "local" }> {
  const localSave = (): InvoiceRecord => {
    const id = invoice.id || crypto.randomUUID();
    const now = new Date().toISOString();
    const record: InvoiceRecord = {
      ...invoice,
      id,
      user_id: userId,
      items,
      created_at: invoice.created_at || now,
      updated_at: now,
    };
    const existing = readLocalInvoices(userId).filter((i) => i.id !== id);
    writeLocalInvoices(userId, [record, ...existing]);
    return record;
  };

  try {
    const supabase = createClient();
    const payload = {
      user_id: userId,
      invoice_number: invoice.invoice_number.trim(),
      doc_type: invoice.doc_type,
      issue_date: invoice.issue_date,
      due_date: invoice.due_date || null,
      project_title: invoice.project_title.trim(),
      client_name: invoice.client_name.trim(),
      client_email: invoice.client_email.trim() || null,
      client_phone: invoice.client_phone.trim() || null,
      client_address: invoice.client_address.trim() || null,
      client_gstin: invoice.client_gstin.trim() || null,
      linked_card_slug: invoice.linked_card_slug.trim() || null,
      gst_enabled: invoice.gst_enabled,
      gst_rate: invoice.gst_rate,
      discount_amount: invoice.discount_amount,
      subtotal: invoice.subtotal,
      tax_amount: invoice.tax_amount,
      total_amount: invoice.total_amount,
      status: invoice.status,
      notes: invoice.notes.trim() || null,
      template_id: invoice.template_id || "trifold-agency",
      brand_snapshot: invoice.brand_snapshot ?? EMPTY_BILLING_PROFILE,
    };

    let savedRow: InvoiceRecord;

    if (invoice.id) {
      const { data, error } = await supabase
        .from("invoices")
        .update(payload)
        .eq("id", invoice.id)
        .eq("user_id", userId)
        .select()
        .single();
      if (error) {
        if (isMissingTableError(error)) {
          return { invoice: localSave(), source: "local" };
        }
        throw error;
      }
      savedRow = data as InvoiceRecord;

      const { error: delErr } = await supabase
        .from("invoice_items")
        .delete()
        .eq("invoice_id", savedRow.id!)
        .eq("user_id", userId);
      if (delErr && !isMissingTableError(delErr)) throw delErr;
    } else {
      const { data, error } = await supabase
        .from("invoices")
        .insert(payload)
        .select()
        .single();
      if (error) {
        if (isMissingTableError(error)) {
          return { invoice: localSave(), source: "local" };
        }
        throw error;
      }
      savedRow = data as InvoiceRecord;
    }

    const itemRows = items.map((item, idx) => ({
      user_id: userId,
      invoice_id: savedRow.id!,
      sort_order: idx,
      description: item.description.trim() || "Service item",
      service_category: item.service_category,
      quantity: item.quantity,
      unit_rate: item.unit_rate,
      line_total: item.line_total,
      metadata_json: item.metadata_json ?? {},
    }));

    if (itemRows.length > 0) {
      const { error: itemsErr } = await supabase
        .from("invoice_items")
        .insert(itemRows);
      if (itemsErr && !isMissingTableError(itemsErr)) throw itemsErr;
    }

    return {
      invoice: { ...savedRow, items },
      source: "supabase",
    };
  } catch (err) {
    if (isMissingTableError(err)) {
      return { invoice: localSave(), source: "local" };
    }
    throw err;
  }
}

export async function updateInvoiceStatus(
  userId: string,
  invoiceId: string,
  status: InvoiceStatus
): Promise<"supabase" | "local"> {
  const localList = readLocalInvoices(userId);
  if (localList.some((i) => i.id === invoiceId)) {
    writeLocalInvoices(
      userId,
      localList.map((i) => (i.id === invoiceId ? { ...i, status } : i))
    );
  }

  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("invoices")
      .update({ status })
      .eq("id", invoiceId)
      .eq("user_id", userId);
    if (error) {
      if (isMissingTableError(error)) return "local";
      throw error;
    }
    return "supabase";
  } catch {
    return "local";
  }
}

export async function deleteInvoiceById(
  userId: string,
  invoiceId: string
): Promise<"supabase" | "local"> {
  writeLocalInvoices(
    userId,
    readLocalInvoices(userId).filter((i) => i.id !== invoiceId)
  );

  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("invoices")
      .delete()
      .eq("id", invoiceId)
      .eq("user_id", userId);
    if (error) {
      if (isMissingTableError(error)) return "local";
      throw error;
    }
    return "supabase";
  } catch {
    return "local";
  }
}
