function sanitizeMenuSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-_]/g, "")
    .replace(/-+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");
}

export type MenuDietType = "veg" | "non_veg" | "egg";

export type MenuVibeId =
  | "cafe_bakery"
  | "grill_tandoor"
  | "fresh_bowls"
  | "bistro_lounge";

export type MenuThemeId =
  | "espresso_roast"
  | "tandoor_ember"
  | "botanical_slate"
  | "midnight_bistro";

export interface MenuDishItem {
  id: string;
  name: string;
  price: string;
  description: string;
  dietType: MenuDietType;
  isAvailable: boolean;
}

export interface MenuSection {
  id: string;
  title: string;
  items: MenuDishItem[];
}

export interface MenuRecord {
  id: string;
  user_id?: string;
  slug: string;
  restaurant_name: string;
  tagline: string;
  logo_url: string | null;
  whatsapp_number: string;
  theme_id: MenuThemeId;
  detected_vibe: MenuVibeId;
  sections: MenuSection[];
  is_active: boolean;
  scan_count: number;
  created_at?: string;
  updated_at?: string;
}

export interface MenuThemeConfig {
  id: MenuThemeId;
  vibeId: MenuVibeId;
  label: string;
  vibeLabel: string;
  subtitle: string;
  pageBg: string;
  shellBg: string;
  cardBg: string;
  cardBorder: string;
  accentBg: string;
  accentText: string;
  accentMuted: string;
  badgeBg: string;
  badgeText: string;
  swatchHex: string;
}

export const MENU_THEMES: Record<MenuThemeId, MenuThemeConfig> = {
  espresso_roast: {
    id: "espresso_roast",
    vibeId: "cafe_bakery",
    label: "Espresso Roast",
    vibeLabel: "Café · Coffee · Bakery",
    subtitle: "Warm roasted obsidian & toasted cream-gold highlights",
    pageBg: "#0F0E0D",
    shellBg: "#161412",
    cardBg: "#1E1B18",
    cardBorder: "rgba(245, 224, 192, 0.14)",
    accentBg: "#F5E0C0",
    accentText: "#151617",
    accentMuted: "#D9C096",
    badgeBg: "rgba(245, 224, 192, 0.14)",
    badgeText: "#F5E0C0",
    swatchHex: "#D9A76A",
  },
  tandoor_ember: {
    id: "tandoor_ember",
    vibeId: "grill_tandoor",
    label: "Tandoor Ember",
    vibeLabel: "Grill · Tandoor · Desi",
    subtitle: "Charcoal ember surfaces with spiced saffron-amber contrast",
    pageBg: "#110F0E",
    shellBg: "#181412",
    cardBg: "#211B18",
    cardBorder: "rgba(245, 158, 11, 0.22)",
    accentBg: "#F59E0B",
    accentText: "#151617",
    accentMuted: "#FBBF24",
    badgeBg: "rgba(245, 158, 11, 0.16)",
    badgeText: "#FCD34D",
    swatchHex: "#F59E0B",
  },
  botanical_slate: {
    id: "botanical_slate",
    vibeId: "fresh_bowls",
    label: "Botanical Slate",
    vibeLabel: "Fresh · Bowls · Juice",
    subtitle: "Deep herb slate & crisp botanical mint accents",
    pageBg: "#0D1210",
    shellBg: "#121917",
    cardBg: "#18221F",
    cardBorder: "rgba(52, 211, 153, 0.2)",
    accentBg: "#6EE7B7",
    accentText: "#0B1411",
    accentMuted: "#34D399",
    badgeBg: "rgba(52, 211, 153, 0.14)",
    badgeText: "#6EE7B7",
    swatchHex: "#34D399",
  },
  midnight_bistro: {
    id: "midnight_bistro",
    vibeId: "bistro_lounge",
    label: "Midnight Bistro",
    vibeLabel: "Bistro · Lounge · Kitchen",
    subtitle: "Satin obsidian surfaces with champagne gold precision",
    pageBg: "#101114",
    shellBg: "#16181D",
    cardBg: "#1D2028",
    cardBorder: "rgba(214, 226, 250, 0.16)",
    accentBg: "#F5E0C0",
    accentText: "#151617",
    accentMuted: "#D6E2FA",
    badgeBg: "rgba(214, 226, 250, 0.14)",
    badgeText: "#D6E2FA",
    swatchHex: "#93C5FD",
  },
};

export const MENU_THEME_LIST: MenuThemeConfig[] = [
  MENU_THEMES.espresso_roast,
  MENU_THEMES.tandoor_ember,
  MENU_THEMES.botanical_slate,
  MENU_THEMES.midnight_bistro,
];

const VIBE_KEYWORDS: Record<
  MenuVibeId,
  { themeId: MenuThemeId; label: string; keywords: string[] }
> = {
  cafe_bakery: {
    themeId: "espresso_roast",
    label: "Café · Coffee · Bakery",
    keywords: [
      "espresso",
      "latte",
      "cappuccino",
      "americano",
      "mocha",
      "coffee",
      "brew",
      "cold brew",
      "croissant",
      "bakery",
      "pastry",
      "cake",
      "brownie",
      "muffin",
      "waffle",
      "pancake",
      "tiramisu",
      "boba",
      "chai",
      "frappe",
      "macchiato",
      "cafe",
      "roast",
    ],
  },
  grill_tandoor: {
    themeId: "tandoor_ember",
    label: "Grill · Tandoor · Desi",
    keywords: [
      "tandoor",
      "tandoori",
      "tikka",
      "kebab",
      "kabab",
      "biryani",
      "masala",
      "paneer",
      "naan",
      "roti",
      "kulcha",
      "curry",
      "dal",
      "makhani",
      "kadai",
      "seekh",
      "chaap",
      "momos",
      "thali",
      "paratha",
      "butter chicken",
      "korma",
      "grill",
      "charcoal",
      "bbq",
      "chilli",
      "manchurian",
    ],
  },
  fresh_bowls: {
    themeId: "botanical_slate",
    label: "Fresh · Bowls · Juice",
    keywords: [
      "bowl",
      "salad",
      "smoothie",
      "juice",
      "cold-pressed",
      "detox",
      "acai",
      "poke",
      "quinoa",
      "avocado",
      "matcha",
      "protein",
      "keto",
      "vegan",
      "gluten-free",
      "fresh",
      "sprout",
      "chia",
      "kombucha",
      "granola",
      "green tea",
      "wrap",
    ],
  },
  bistro_lounge: {
    themeId: "midnight_bistro",
    label: "Bistro · Lounge · Kitchen",
    keywords: [
      "pasta",
      "risotto",
      "truffle",
      "steak",
      "burger",
      "slider",
      "mocktail",
      "cocktail",
      "sushi",
      "dimsum",
      "dim sum",
      "ramen",
      "tapas",
      "bruschetta",
      "pizza",
      "sourdough",
      "carpaccio",
      "fondue",
      "sizzler",
      "bistro",
      "lounge",
      "mezze",
    ],
  },
};

export function createMenuLocalId(prefix = "id"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

/**
 * Analyze restaurant name, section headers, dish titles, and descriptions to sense
 * the culinary vibe and select a cohesive dark theme automatically.
 */
export function detectMenuVibeAndTheme(
  restaurantName: string,
  sections: MenuSection[]
): {
  vibe: MenuVibeId;
  themeId: MenuThemeId;
  vibeLabel: string;
  matchedKeywords: string[];
} {
  const corpusParts = [restaurantName];
  for (const section of sections) {
    corpusParts.push(section.title);
    for (const item of section.items) {
      corpusParts.push(item.name, item.description);
    }
  }
  const haystack = corpusParts.join(" ").toLowerCase();

  let bestVibe: MenuVibeId = "bistro_lounge";
  let bestScore = -1;
  let bestMatches: string[] = [];

  (Object.keys(VIBE_KEYWORDS) as MenuVibeId[]).forEach((vibeKey) => {
    const spec = VIBE_KEYWORDS[vibeKey];
    const matches: string[] = [];
    for (const kw of spec.keywords) {
      if (haystack.includes(kw)) {
        matches.push(kw);
      }
    }
    if (matches.length > bestScore) {
      bestScore = matches.length;
      bestVibe = vibeKey;
      bestMatches = matches.slice(0, 5);
    }
  });

  if (bestScore <= 0) {
    bestVibe = "bistro_lounge";
  }

  return {
    vibe: bestVibe,
    themeId: VIBE_KEYWORDS[bestVibe].themeId,
    vibeLabel: VIBE_KEYWORDS[bestVibe].label,
    matchedKeywords: bestMatches,
  };
}

/** Generate a clean URL slug for `/menu/[slug]`. */
export function generateMenuSlug(restaurantName?: string): string {
  const base = restaurantName ? sanitizeMenuSlug(restaurantName) : "";
  const suffix = Math.floor(100 + Math.random() * 900);
  if (!base || base === "menu" || base === "menus") {
    return `kitchen-${suffix}`;
  }
  return `${base.slice(0, 26).replace(/-+$/g, "")}-${suffix}`;
}

/** Normalize dish price display without corrupting existing currency symbols or slash variants. */
export function formatDishPrice(rawPrice: string): string {
  const trimmed = rawPrice.trim();
  if (!trimmed) return "Ask";
  if (/^[₹$€£]/.test(trimmed) || /^(rs\.?|inr)\b/i.test(trimmed)) {
    return trimmed;
  }
  if (/^\d/.test(trimmed)) {
    return `₹${trimmed}`;
  }
  return trimmed;
}

/** Normalize WhatsApp ordering link for a diner viewing a public menu. */
export function buildMenuWhatsAppOrderUrl(
  whatsappNumber: string,
  restaurantName: string,
  dishName?: string
): string | null {
  let digits = whatsappNumber.replace(/[^\d]/g, "");
  if (digits.length === 10) {
    digits = `91${digits}`;
  }
  if (digits.length < 7) {
    return null;
  }
  const msg = dishName
    ? `Hi ${restaurantName}, I'd like to order: ${dishName}`
    : `Hi ${restaurantName}, I'm browsing your QRNova menu and would like to place an order.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

/** Infer Veg / Non-Veg / Egg cleanly from AI output or dish text fallback. */
export function normalizeMenuDietType(
  rawDiet: unknown,
  dishName = "",
  description = ""
): MenuDietType {
  const normalized = String(rawDiet ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  if (
    normalized === "non_veg" ||
    normalized === "nonveg" ||
    normalized === "meat"
  ) {
    return "non_veg";
  }
  if (normalized === "egg" || normalized === "eggitarian") {
    return "egg";
  }
  if (normalized === "veg" || normalized === "vegetarian" || normalized === "vegan") {
    return "veg";
  }

  const combined = `${dishName} ${description}`.toLowerCase();
  if (
    /\b(chicken|mutton|lamb|fish|prawn|shrimp|salmon|tuna|beef|pork|bacon|ham|pepperoni|salami|keema|seekh|duck|crab)\b/.test(
      combined
    )
  ) {
    return "non_veg";
  }
  if (/\b(egg|omelette|omelet|bhurji|shakshuka|eggless)\b/.test(combined)) {
    return /\beggless\b/.test(combined) ? "veg" : "egg";
  }
  return "veg";
}

/** Normalize raw parsed AI JSON or stored DB JSONB into safe typed MenuSection[]. */
export function normalizeMenuSections(rawSections: unknown): MenuSection[] {
  if (!Array.isArray(rawSections)) return [];
  const normalized: MenuSection[] = [];

  for (const rawSection of rawSections) {
    if (!rawSection || typeof rawSection !== "object") continue;
    const sec = rawSection as Record<string, unknown>;
    const title = String(sec.title ?? sec.name ?? sec.category ?? "").trim();
    const rawItems = Array.isArray(sec.items)
      ? sec.items
      : Array.isArray(sec.dishes)
      ? sec.dishes
      : [];

    const items: MenuDishItem[] = [];
    for (const rawItem of rawItems) {
      if (!rawItem || typeof rawItem !== "object") continue;
      const item = rawItem as Record<string, unknown>;
      const name = String(item.name ?? item.title ?? "").trim();
      if (!name) continue;

      const description = String(item.description ?? item.notes ?? "").trim();
      const priceRaw = item.price ?? item.amount ?? "";
      const price =
        typeof priceRaw === "number"
          ? String(priceRaw)
          : String(priceRaw ?? "").trim();

      items.push({
        id:
          typeof item.id === "string" && item.id.trim()
            ? item.id
            : createMenuLocalId("dish"),
        name,
        price,
        description,
        dietType: normalizeMenuDietType(
          item.dietType ?? item.diet_type ?? item.diet,
          name,
          description
        ),
        isAvailable:
          typeof item.isAvailable === "boolean"
            ? item.isAvailable
            : typeof item.is_available === "boolean"
            ? item.is_available
            : true,
      });
    }

    if (title || items.length > 0) {
      normalized.push({
        id:
          typeof sec.id === "string" && sec.id.trim()
            ? sec.id
            : createMenuLocalId("sec"),
        title: title || "Chef's Selection",
        items,
      });
    }
  }

  return normalized;
}

export function createStarterMenu(
  restaurantName = "",
  options?: { deterministic?: boolean }
): MenuRecord {
  const det = Boolean(options?.deterministic);
  const defaultSections: MenuSection[] = [
    {
      id: det ? "starter-sec-1" : createMenuLocalId("sec"),
      title: "Signature Plates",
      items: [
        {
          id: det ? "starter-dish-1" : createMenuLocalId("dish"),
          name: "Smoked Burrata Flatbread",
          price: "340",
          description: "Charred sourdough, heirloom tomato confit, cold-pressed basil oil.",
          dietType: "veg",
          isAvailable: true,
        },
        {
          id: det ? "starter-dish-2" : createMenuLocalId("dish"),
          name: "Charcoal Pepper Chicken Skewers",
          price: "420",
          description: "Slow-roasted over white ember with roasted garlic toum.",
          dietType: "non_veg",
          isAvailable: true,
        },
      ],
    },
    {
      id: det ? "starter-sec-2" : createMenuLocalId("sec"),
      title: "Craft Brews & Coolers",
      items: [
        {
          id: det ? "starter-dish-3" : createMenuLocalId("dish"),
          name: "Single-Origin Pour Over",
          price: "210",
          description: "Chikmagalur light roast with toasted hazelnut notes.",
          dietType: "veg",
          isAvailable: true,
        },
      ],
    },
  ];

  const cleanName = restaurantName.trim() || "Noir Kitchen & Roastery";
  const detected = detectMenuVibeAndTheme(cleanName, defaultSections);
  const detSlug = sanitizeMenuSlug(cleanName) || "noir-kitchen-roastery";

  return {
    id: det ? "starter-menu" : createMenuLocalId("menu"),
    slug: det ? detSlug : generateMenuSlug(cleanName),
    restaurant_name: cleanName,
    tagline: "Wood-fired small plates & craft roasts",
    logo_url: null,
    whatsapp_number: "+91 ",
    theme_id: detected.themeId,
    detected_vibe: detected.vibe,
    sections: defaultSections,
    is_active: true,
    scan_count: 0,
  };
}
