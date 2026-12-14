import { WINGS_CONFIG } from "./config.mjs";

export const PERKS_PACK_ID = "wings-of-relience.perks";

export const AUTOMATED_PERK_EFFECTS = {
  robusto: { effectSummary: "+25 HP máximos (automático)" },
  pasoLigero: { effectSummary: "+2 casillas mínimas de movimiento (automático)" },
  espirituDeLucha: { effectSummary: "+1 PA máximo (automático)" },
  construidoDiferente: { effectSummary: "Mitigación usa Voluntad completa (automático)" },
  escudero: { effectSummary: "Dado de Parada sube a 1d6 (automático)" },
  reflejos: { effectSummary: "+1 a tiradas de Parada (automático)" },
  elHeroeDeLosNinos: { effectSummary: "Burla otorga +2 Confianza (automático)" },
  punosVeloces: { effectSummary: "+2 daño a Golpe Ligero [GPL] (automático)" },
  polifacetico: { effectSummary: "+1 espacio máximo de Habilidades (automático)" },
  aprendizaje: { effectSummary: "+1 espacio máximo de Movimientos Especiales (automático)" },
  audaz: { effectSummary: "+1 espacio máximo de Movimientos de Ruptura (automático)" },
  zooner_potencia: { effectSummary: "+5 daño a Proyectiles (automático)" },
  zooner_trayectoria: { effectSummary: "Proyectiles no pueden ser parados (automático)" },
  grap_someter: { effectSummary: "+5 daño a Command Grabs (automático)" },
  grap_especialista: { effectSummary: "+1 al ataque de Command Grabs (automático)" },
  cnt_contraofensiva: { effectSummary: "+5 daño a Contraataques (automático)" },
  cnt_tortuga: { effectSummary: "+1 Confianza al activar Contraataque (automático)" },
  rush_expertoCombos: { effectSummary: "+6 daño extra al remate en combos de 4+ golpes (automático)" },
  heavy_demoledores: { effectSummary: "+4 daño al superar Guardia por 4+ (automático)" }
};

const ARCHETYPE_ICONS = {
  shoto: "icons/svg/sword.svg",
  rushdown: "icons/svg/wing.svg",
  zooner: "icons/svg/target.svg",
  grappler: "icons/svg/pawprint.svg",
  footsies: "icons/svg/oak.svg",
  heavyHitter: "icons/svg/explosion.svg",
  counter: "icons/svg/shield.svg"
};

/**
 * Genera el catálogo completo de los 98 perks canónicos (14 Generales + 84 de Arquetipo)
 * listos para poblar el Compendio o la Tienda de Perks.
 */
export function buildCanonicalPerkItems() {
  const items = [];

  for (const [key, meta] of Object.entries(WINGS_CONFIG.perks.general)) {
    const autoMeta = AUTOMATED_PERK_EFFECTS[key];
    items.push({
      name: meta.label,
      type: "perk",
      img: "icons/svg/upgrade.svg",
      folderName: "Generales",
      system: {
        perkKey: key,
        category: "general",
        archetype: "",
        tier: meta.tier ?? 0,
        repeatable: Boolean(meta.repeatable),
        maxStacks: meta.maxStacks ?? (meta.repeatable ? 20 : 1),
        wingCost: 1,
        effectSummary: autoMeta?.effectSummary || "",
        isAutomated: Boolean(autoMeta),
        description: meta.description
      }
    });
  }

  for (const [archKey, perkSet] of Object.entries(WINGS_CONFIG.perks.archetype)) {
    const archLabel = WINGS_CONFIG.archetypes[archKey]?.label || archKey;
    const archIcon = ARCHETYPE_ICONS[archKey] || "icons/svg/upgrade.svg";

    for (const [key, meta] of Object.entries(perkSet)) {
      const autoMeta = AUTOMATED_PERK_EFFECTS[key];
      items.push({
        name: meta.label,
        type: "perk",
        img: archIcon,
        folderName: archLabel,
        system: {
          perkKey: key,
          category: "archetype",
          archetype: archKey,
          tier: meta.tier ?? 1,
          repeatable: Boolean(meta.repeatable),
          maxStacks: meta.maxStacks ?? (meta.repeatable ? 20 : 1),
          wingCost: 1,
          effectSummary: autoMeta?.effectSummary || "",
          isAutomated: Boolean(autoMeta),
          description: meta.description
        }
      });
    }
  }

  return items;
}

/**
 * Siembra automáticamente el Compendio de Perks (`wings-of-relience.perks`) al iniciar el mundo como DJ.
 * Es idempotente: solo crea los perks que aún no existan en el compendio.
 */
export async function syncPerksCompendium() {
  if (!game?.user?.isGM) return { created: 0, total: 0 };
  const pack = game.packs?.get?.(PERKS_PACK_ID);
  if (!pack) return { created: 0, total: 0 };

  const existingIndex = await pack.getIndex({ fields: ["system.perkKey"] });
  const existingKeys = new Set();
  for (const entry of existingIndex.values ? existingIndex.values() : existingIndex) {
    if (entry?.system?.perkKey) existingKeys.add(entry.system.perkKey);
  }

  const canonical = buildCanonicalPerkItems();
  const missing = canonical.filter((item) => !existingKeys.has(item.system.perkKey));
  if (!missing.length) {
    return { created: 0, total: existingKeys.size };
  }

  const wasLocked = Boolean(pack.locked);
  if (wasLocked && typeof pack.configure === "function") {
    await pack.configure({ locked: false });
  }

  try {
    const folderIds = new Map();
    if (pack.folders) {
      for (const f of pack.folders.values ? pack.folders.values() : pack.folders) {
        if (f?.name && f?.id) folderIds.set(f.name, f.id);
      }
    }

    const neededFolders = [...new Set(missing.map((m) => m.folderName).filter(Boolean))]
      .filter((name) => !folderIds.has(name));

    if (neededFolders.length && typeof Folder?.createDocuments === "function") {
      const createdFolders = await Folder.createDocuments(
        neededFolders.map((name, idx) => ({
          name,
          type: "Item",
          sorting: "a",
          sort: idx * 100
        })),
        { pack: pack.collection }
      );
      for (const f of createdFolders || []) {
        if (f?.name && f?.id) folderIds.set(f.name, f.id);
      }
    }

    const payloads = missing.map((item) => ({
      name: item.name,
      type: item.type,
      img: item.img,
      folder: folderIds.get(item.folderName) ?? null,
      system: item.system
    }));

    if (typeof Item?.createDocuments === "function") {
      await Item.createDocuments(payloads, { pack: pack.collection });
    }
  } finally {
    if (wasLocked && typeof pack.configure === "function") {
      await pack.configure({ locked: true });
    }
  }

  return { created: missing.length, total: existingKeys.size + missing.length };
}

/**
 * Devuelve todos los Perks disponibles desde el Compendio (o desde la configuración canónica como respaldo).
 */
export async function getAvailablePerks() {
  const pack = game?.packs?.get?.(PERKS_PACK_ID);
  if (pack && typeof pack.getDocuments === "function") {
    try {
      const docs = await pack.getDocuments();
      const perkDocs = docs.filter((d) => d.type === "perk");
      if (perkDocs.length > 0) {
        return perkDocs.map((d) => ({
          uuid: d.uuid,
          name: d.name,
          img: d.img,
          type: "perk",
          system: d.system?.toObject ? d.system.toObject() : { ...d.system }
        }));
      }
    } catch {
      // Respaldo al catálogo canónico si el compendio aún no está indexado
    }
  }

  return buildCanonicalPerkItems().map((item) => ({
    uuid: "",
    name: item.name,
    img: item.img,
    type: item.type,
    system: { ...item.system }
  }));
}
