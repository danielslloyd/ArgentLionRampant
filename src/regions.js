// Region tags. Each mode has its own region vocabulary; charges carry a list of region keys and the
// randomiser weights choices by them. "*" on a charge means "shared everywhere at low weight".

export const REGIONS = {
  strict: {
    label: "Heraldic tradition",
    list: {
      england: { label: "England & Wales", shapes: ["heater"], favour: ["chief", "chevron", "bend", "bordure", "canton"], tinctures: ["gules", "azure", "or", "argent", "sable", "vert"] },
      scotland: { label: "Scotland", shapes: ["heater"], favour: ["saltire", "bordure", "chief", "fess"], tinctures: ["azure", "argent", "or", "gules", "sable"] },
      france: { label: "France", shapes: ["french"], favour: ["chief", "fess", "cross", "bend"], tinctures: ["azure", "or", "gules", "argent"] },
      lowcountries: { label: "Low Countries", shapes: ["french", "heater"], favour: ["fess", "chevron", "bars"], tinctures: ["or", "sable", "gules", "argent", "azure"] },
      germany: { label: "Holy Roman Empire", shapes: ["heater", "french"], favour: ["fess", "pale", "bend", "chief"], divisions: ["per-pale", "per-fess", "bendy", "chequy", "barry"], tinctures: ["or", "sable", "gules", "argent", "azure"] },
      central: { label: "Bohemia & Hungary", shapes: ["heater"], favour: ["fess", "bars", "cross"], tinctures: ["gules", "argent", "or", "azure", "vert"] },
      poland: { label: "Poland-Lithuania", shapes: ["iberian", "heater"], favour: [], tinctures: ["gules", "azure", "argent", "or"], chargeHeavy: true },
      iberia: { label: "Iberia", shapes: ["iberian"], favour: ["bordure", "bend", "fess"], tinctures: ["gules", "or", "argent", "azure", "vert"] },
      italy: { label: "Italian states", shapes: ["oval", "french"], favour: ["chief", "pale", "bend", "fess"], tinctures: ["azure", "or", "gules", "argent"] },
      scandinavia: { label: "Scandinavia", shapes: ["heater"], favour: ["fess", "bend", "chief"], tinctures: ["azure", "or", "gules", "argent", "sable"] },
    },
  },
  fantasy: {
    label: "World region",
    list: {
      "w-europe": { label: "Western Europe", palette: ["madder", "woad", "gold", "ivory", "lamp"] },
      nordic: { label: "Nordic & North Sea", palette: ["woad", "madder", "ochre", "linen", "lamp"] },
      "e-europe": { label: "Slavic & Eastern Europe", palette: ["madder", "linen", "gold", "lapis"] },
      mediterranean: { label: "Mediterranean & Byzantine", palette: ["tyrian", "gold", "kermes", "lapis", "ivory"] },
      mena: { label: "Arabia & North Africa", palette: ["malachite", "kermes", "ivory", "lamp", "gold"] },
      persia: { label: "Persia", palette: ["turquoise", "lapis", "gold", "kermes", "ivory"] },
      steppe: { label: "Steppe & Central Asia", palette: ["lapis", "gold", "madder", "ivory", "umber"] },
      "s-asia": { label: "South Asia", palette: ["saffron", "lac", "malachite", "gold", "ivory"] },
      "e-asia": { label: "East Asia", palette: ["cinnabar", "lamp", "ivory", "gold", "indigo", "jade"] },
      "se-asia": { label: "Southeast Asia", palette: ["gold", "kermes", "jade", "indigo", "ivory"] },
      "w-africa": { label: "West Africa", palette: ["ochre", "indigo", "lamp", "henna", "linen", "malachite"] },
      "e-africa": { label: "East Africa", palette: ["ochre", "kermes", "malachite", "lamp", "linen"] },
      "americas-n": { label: "North America", palette: ["ochre", "umber", "turquoise", "lamp", "linen", "cinnabar"] },
      mesoamerica: { label: "Mesoamerica", palette: ["jade", "cinnabar", "ochre", "turquoise", "lamp"] },
      andes: { label: "Andes", palette: ["cinnabar", "gold", "ochre", "indigo", "linen"] },
      oceania: { label: "Oceania", palette: ["umber", "ochre", "lamp", "linen", "cinnabar"] },
    },
  },
  whimsy: {
    label: "Theme",
    list: {
      space: { label: "Space" }, science: { label: "Science" }, industry: { label: "Industry" }, food: { label: "Food & drink" },
      sport: { label: "Sport" }, arts: { label: "Arts & games" }, nature: { label: "Nature" },
    },
  },
  modern: {
    label: "Flag region",
    list: {
      europe: { label: "Europe", palette: ["Red", "White", "Royal blue", "Gold", "Dark green", "Nordic blue"], layouts: ["tricolour-v", "triband-h", "nordic", "bicolour"] },
      mena: { label: "Middle East & North Africa", palette: ["Pan-Arab green", "Red", "White", "Black"], layouts: ["pan-arab", "hoist-triangle", "crescent"] },
      ssa: { label: "Sub-Saharan Africa", palette: ["Pan-African green", "Gold", "Red", "Black", "Sky blue"], layouts: ["triband-h", "tricolour-v", "diagonal", "y-pall", "hoist-triangle"] },
      "s-asia": { label: "South Asia", palette: ["Saffron", "White", "Emerald", "Maroon", "Red"], layouts: ["triband-h", "disc", "crescent", "canton-panel"] },
      "e-asia": { label: "East Asia", palette: ["Red", "White", "Gold", "Royal blue", "Black"], layouts: ["disc", "canton-stars", "bicolour"] },
      "sea-oceania": { label: "Southeast Asia & Oceania", palette: ["Red", "White", "Navy", "Royal blue", "Gold"], layouts: ["ensign", "bicolour", "hoist-triangle", "diagonal"] },
      "central-asia": { label: "Central Asia", palette: ["Sky blue", "Teal", "Gold", "Red", "Emerald"], layouts: ["sun-field", "triband-h", "crescent"] },
      americas: { label: "Latin America", palette: ["Sky blue", "White", "Gold", "Royal blue", "Red", "Emerald"], layouts: ["triband-h", "tricolour-v", "stripes-canton", "hoist-triangle"] },
      caribbean: { label: "Caribbean", palette: ["Black", "Gold", "Emerald", "Royal blue", "Red", "Teal"], layouts: ["diagonal", "saltire", "hoist-triangle", "ensign"] },
    },
  },
};

export function regionList(mode) {
  return REGIONS[mode]?.list || {};
}

// Weight of a charge for a region; untagged charges and "*" get a small shared weight.
export function regionWeight(charge, region) {
  const tags = charge.regions || [];
  if (!region || region === "any") return 1;
  if (tags.includes(region)) return 6;
  if (tags.includes("*")) return 1.2;
  return 0.15;
}
