import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMenuWhatsAppOrderUrl,
  detectMenuVibeAndTheme,
  formatDishPrice,
  generateMenuSlug,
  normalizeMenuDietType,
  normalizeMenuSections,
} from "./menus.ts";

test("detectMenuVibeAndTheme identifies cafe, tandoor, fresh bowls, and bistro menus accurately", () => {
  const cafe = detectMenuVibeAndTheme("Bean & Crumb", [
    {
      id: "s1",
      title: "Espresso Bar & Bakery",
      items: [
        {
          id: "d1",
          name: "Spanish Iced Latte",
          price: "240",
          description: "Double shot espresso with condensed milk and butter croissant",
          dietType: "veg",
          isAvailable: true,
        },
      ],
    },
  ]);
  assert.equal(cafe.vibe, "cafe_bakery");
  assert.equal(cafe.themeId, "espresso_roast");

  const grill = detectMenuVibeAndTheme("Saffron Haveli", [
    {
      id: "s2",
      title: "Tandoor & Kebabs",
      items: [
        {
          id: "d2",
          name: "Paneer Tikka",
          price: "320",
          description: "Charred cottage cheese with garlic naan and dum biryani",
          dietType: "veg",
          isAvailable: true,
        },
      ],
    },
  ]);
  assert.equal(grill.vibe, "grill_tandoor");
  assert.equal(grill.themeId, "tandoor_ember");

  const fresh = detectMenuVibeAndTheme("Greenhouse Kitchen", [
    {
      id: "s3",
      title: "Protein Bowls & Smoothies",
      items: [
        {
          id: "d3",
          name: "Matcha Avocado Smoothie Bowl",
          price: "360",
          description: "Cold-pressed greens, chia, quinoa, and vegan granola",
          dietType: "veg",
          isAvailable: true,
        },
      ],
    },
  ]);
  assert.equal(fresh.vibe, "fresh_bowls");
  assert.equal(fresh.themeId, "botanical_slate");
});

test("normalizeMenuSections and diet/price helpers handle messy AI extraction cleanly", () => {
  const normalized = normalizeMenuSections([
    {
      category: "Starters",
      dishes: [
        {
          title: "Crispy Chilli Chicken",
          amount: 310,
          notes: "Wok-tossed chicken bites",
        },
        {
          name: "Eggless Chocolate Waffle",
          price: "$9.50",
          diet: "unknown",
        },
      ],
    },
  ]);

  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].title, "Starters");
  assert.equal(normalized[0].items[0].dietType, "non_veg");
  assert.equal(normalized[0].items[1].dietType, "veg");
  assert.equal(formatDishPrice(normalized[0].items[0].price), "₹310");
  assert.equal(formatDishPrice(normalized[0].items[1].price), "$9.50");
  assert.equal(normalizeMenuDietType("", "Masala Omelette"), "egg");
});

test("menu slug generation and WhatsApp ordering URL behave safely", () => {
  assert.match(generateMenuSlug("menu"), /^kitchen-\d{3}$/);
  assert.match(generateMenuSlug("Noir Roastery"), /^noir-roastery-\d{3}$/);

  const waUrl = buildMenuWhatsAppOrderUrl("+91 98765 43210", "Noir Roastery", "Iced Latte");
  assert.ok(waUrl?.startsWith("https://wa.me/919876543210?text="));
  assert.ok(waUrl?.includes("Iced%20Latte"));
});
