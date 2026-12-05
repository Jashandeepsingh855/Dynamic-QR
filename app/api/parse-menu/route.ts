import { NextResponse } from "next/server";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import {
  detectMenuVibeAndTheme,
  normalizeMenuSections,
  type MenuSection,
} from "@/lib/menus";

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB
const SUPPORTED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "application/pdf",
]);

const MENU_EXTRACTION_PROMPT = `You are a culinary menu extraction engine.
Read the uploaded menu image or PDF carefully and return ONLY valid JSON (no markdown fences) matching this exact shape:
{
  "restaurantName": "string",
  "tagline": "string",
  "whatsappNumber": "string",
  "sections": [
    {
      "title": "Section Name (e.g. Starters, Espresso Bar, Mains, Desserts)",
      "items": [
        {
          "name": "Clean inferred dish name",
          "price": "Price text (e.g. 240 or 240 / 380 or $12)",
          "description": "Concise appetite-focused description inferred from menu text",
          "dietType": "veg | non_veg | egg",
          "isAvailable": true
        }
      ]
    }
  ]
}

Rules:
1. Extract EVERY dish visible in the menu cleanly into logical sections.
2. If an item title on the menu is abbreviated or noisy, infer a clean, readable dish name from the title + description.
3. Determine dietType accurately from symbols (green/red/brown dot), section names, or ingredients ("veg", "non_veg", or "egg").
4. Preserve numeric prices cleanly (keep multi-size pricing like "180 / 280" if printed). Leave empty "" only if market price / unpriced.
5. Never invent fake dishes that are not in the uploaded menu.`;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  return Buffer.from(buffer).toString("base64");
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as Record<
        string,
        unknown
      >;
    }
    throw new Error("Model response did not contain valid menu JSON.");
  }
}

async function parseWithGemini(params: {
  apiKey: string;
  base64: string;
  mimeType: string;
}): Promise<Record<string, unknown>> {
  const models = ["gemini-2.5-flash", "gemini-2.0-flash"];
  let lastError = "Gemini extraction failed.";

  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      params.apiKey
    )}`;

    const res = await fetch(endpoint, {
      method: "POST",
      signal: AbortSignal.timeout(45_000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: MENU_EXTRACTION_PROMPT },
              {
                inlineData: {
                  mimeType: params.mimeType,
                  data: params.base64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    const data = (await res.json().catch(() => null)) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      error?: { message?: string };
    } | null;

    if (!res.ok) {
      lastError = data?.error?.message || `Gemini HTTP ${res.status}`;
      if (res.status === 404) continue;
      throw new Error(lastError);
    }

    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("\n")
        .trim() ?? "";

    if (!text) {
      lastError = "Gemini returned an empty response.";
      continue;
    }

    return extractJsonObject(text);
  }

  throw new Error(lastError);
}

async function parseWithOpenRouter(params: {
  apiKey: string;
  base64: string;
  mimeType: string;
  fileName: string;
}): Promise<Record<string, unknown>> {
  const dataUri = `data:${params.mimeType};base64,${params.base64}`;
  const isPdf = params.mimeType === "application/pdf";

  const models = [
    "google/gemini-2.0-flash-exp:free",
    "qwen/qwen2.5-vl-72b-instruct:free",
    "meta-llama/llama-3.2-11b-vision-instruct:free",
  ];

  let lastError = "OpenRouter extraction failed.";

  for (const model of models) {
    const contentParts: Record<string, unknown>[] = isPdf
      ? [
          { type: "text", text: MENU_EXTRACTION_PROMPT },
          {
            type: "file",
            file: {
              filename: params.fileName || "menu.pdf",
              file_data: dataUri,
            },
          },
        ]
      : [
          { type: "text", text: MENU_EXTRACTION_PROMPT },
          {
            type: "image_url",
            image_url: { url: dataUri },
          },
        ];

    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(45_000),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
        "X-Title": "QRNova Menu Importer",
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        messages: [{ role: "user", content: contentParts }],
        ...(isPdf
          ? {
              plugins: [
                {
                  id: "file-parser",
                  pdf: { engine: "pdf-text" },
                },
              ],
            }
          : {}),
      }),
    });

    const data = (await res.json().catch(() => null)) as {
      choices?: { message?: { content?: string } }[];
      error?: { message?: string };
    } | null;

    if (!res.ok) {
      lastError = data?.error?.message || `OpenRouter HTTP ${res.status}`;
      if (res.status === 404 || res.status === 429) continue;
      throw new Error(lastError);
    }

    const content = data?.choices?.[0]?.message?.content?.trim() ?? "";
    if (!content) {
      lastError = "OpenRouter returned an empty response.";
      continue;
    }

    return extractJsonObject(content);
  }

  throw new Error(lastError);
}

export async function GET() {
  const hasGeminiEnv = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasOpenRouterEnv = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  return NextResponse.json({
    providersAvailable: {
      gemini: hasGeminiEnv,
      openrouter: hasOpenRouterEnv,
    },
  });
}

export async function POST(request: Request) {
  try {
    if (isSupabaseServerConfigured()) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const requestedProvider = String(formData.get("provider") ?? "auto")
      .trim()
      .toLowerCase();
    const sessionApiKey = String(formData.get("apiKey") ?? "").trim();

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Upload a menu image (PNG/JPG/WebP) or PDF file." },
        { status: 400 }
      );
    }

    const normalizedMime =
      file.type === "image/jpg" ? "image/jpeg" : file.type.toLowerCase();
    if (!SUPPORTED_MIME_TYPES.has(normalizedMime)) {
      return NextResponse.json(
        { error: "Supported formats: PNG, JPG, WebP, or PDF." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Uploaded menu file must be between 1 byte and 12 MB." },
        { status: 400 }
      );
    }

    const envGeminiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
    const envOpenRouterKey = process.env.OPENROUTER_API_KEY?.trim() ?? "";

    let provider: "gemini" | "openrouter";
    let effectiveKey = "";

    if (requestedProvider === "openrouter") {
      provider = "openrouter";
      effectiveKey = sessionApiKey || envOpenRouterKey;
    } else if (requestedProvider === "gemini") {
      provider = "gemini";
      effectiveKey = sessionApiKey || envGeminiKey;
    } else {
      // Auto-select based on key format or available env key
      if (sessionApiKey.startsWith("sk-or-")) {
        provider = "openrouter";
        effectiveKey = sessionApiKey;
      } else if (sessionApiKey) {
        provider = "gemini";
        effectiveKey = sessionApiKey;
      } else if (envGeminiKey) {
        provider = "gemini";
        effectiveKey = envGeminiKey;
      } else {
        provider = "openrouter";
        effectiveKey = envOpenRouterKey;
      }
    }

    if (!effectiveKey) {
      return NextResponse.json(
        {
          error:
            provider === "gemini"
              ? "Enter a free Gemini API key (or configure GEMINI_API_KEY in Cloudflare)."
              : "Enter a free OpenRouter API key (or configure OPENROUTER_API_KEY in Cloudflare).",
        },
        { status: 400 }
      );
    }

    const buffer = await file.arrayBuffer();
    const base64 = arrayBufferToBase64(buffer);

    const parsed =
      provider === "gemini"
        ? await parseWithGemini({
            apiKey: effectiveKey,
            base64,
            mimeType: normalizedMime,
          })
        : await parseWithOpenRouter({
            apiKey: effectiveKey,
            base64,
            mimeType: normalizedMime,
            fileName: file.name,
          });

    const restaurantName = String(
      parsed.restaurantName ?? parsed.restaurant_name ?? ""
    ).trim();
    const tagline = String(parsed.tagline ?? "").trim();
    const whatsappNumber = String(
      parsed.whatsappNumber ?? parsed.whatsapp_number ?? ""
    ).trim();
    const sections: MenuSection[] = normalizeMenuSections(parsed.sections);

    if (sections.length === 0) {
      return NextResponse.json(
        {
          error:
            "Could not extract dishes from this file. Try a clearer photo or PDF page.",
        },
        { status: 422 }
      );
    }

    const detected = detectMenuVibeAndTheme(restaurantName, sections);

    return NextResponse.json({
      ok: true,
      providerUsed: provider,
      restaurantName,
      tagline,
      whatsappNumber,
      sections,
      detectedVibe: detected.vibe,
      detectedVibeLabel: detected.vibeLabel,
      themeId: detected.themeId,
      matchedKeywords: detected.matchedKeywords,
    });
  } catch (err) {
    console.error("[parse-menu] Extraction failed:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Menu extraction failed. Please try again.",
      },
      { status: 500 }
    );
  }
}
