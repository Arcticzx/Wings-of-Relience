import { WINGS_CONFIG } from "./config.mjs";
import { formatPoints } from "./helpers.mjs";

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
 * Genera el catálogo completo de los 89 perks canónicos (5 Generales + 84 de Arquetipo)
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
 * Genera los 9 ítems desbloqueables mediante el perk general "Propiedad".
 */
export function buildPropertyUnlockItems() {
  return Object.entries(WINGS_CONFIG.perks.propertyUnlocks || {}).map(([key, meta]) => {
    const prop = WINGS_CONFIG.specialMoveProperties[meta.propertyKey];
    const effectSummary = prop
      ? `${prop.category} (${formatPoints(prop.points)} pts)`
      : "Propiedad de Movimiento Especial";
    const description = prop
      ? `${meta.description} Efecto: ${prop.description}`
      : meta.description;

    return {
      name: meta.label,
      type: "perk",
      img: "icons/svg/upgrade.svg",
      system: {
        perkKey: key,
        category: "general",
        archetype: "",
        tier: 0,
        repeatable: false,
        maxStacks: 1,
        wingCost: 1,
        effectSummary,
        isAutomated: false,
        description
      }
    };
  });
}

/**
 * Abre una ventana de selección cuando el jugador adquiere el perk "Propiedad"
 * para elegir directamente cuál propiedad especial desbloquear.
 */
export async function promptPropertyPerkSelection(actor, { spendWing = false } = {}) {
  if (!actor) return null;
  if (spendWing && (actor.system?.progression?.wings || 0) < 1) {
    ui.notifications.warn("No tienes Alas suficientes para comprar este perk.");
    return null;
  }

  const owned = new Set(actor.system?.activePerkKeys || actor.system?.perks || []);
  const choices = buildPropertyUnlockItems().filter((item) => !owned.has(item.system.perkKey));

  if (!choices.length) {
    ui.notifications.warn("Ya has desbloqueado todas las propiedades especiales disponibles.");
    return null;
  }

  const listHtml = choices.map((item, idx) => `
    <label class="wor-prop-choice">
      <input type="radio" name="propertyPerkKey" value="${item.system.perkKey}" ${idx === 0 ? "checked" : ""}/>
      <div class="wor-prop-choice-body">
        <div class="wor-prop-choice-head">
          <strong>${item.name.replace(/^Propiedad:\s*/, "")}</strong>
          <span class="wor-prop-choice-meta">${item.system.effectSummary}</span>
        </div>
        <p>${item.system.description}</p>
      </div>
    </label>
  `).join("");

  const content = `<div class="wor-prop-picker">
    <p class="wor-prop-picker-hint">Selecciona la propiedad de Movimiento Especial que deseas desbloquear${spendWing ? " (1 Ala)" : ""}:</p>
    <div class="wor-prop-picker-list">${listHtml}</div>
  </div>`;

  const DialogV2 = foundry.applications?.api?.DialogV2;
  if (!DialogV2?.wait) {
    return actor.addPerkFromData(choices[0], { spendWing });
  }

  const selectedKey = await DialogV2.wait({
    classes: ["wings", "wor-prop-dialog"],
    window: { title: "Elegir Propiedad de Movimiento Especial" },
    content,
    buttons: [
      {
        action: "confirm",
        label: spendWing ? "Comprar Propiedad (1 Ala)" : "Añadir Propiedad",
        default: true,
        callback: (_event, _button, dialog) => {
          const root = dialog?.element || dialog;
          return root?.querySelector?.('input[name="propertyPerkKey"]:checked')?.value || null;
        }
      },
      {
        action: "cancel",
        label: "Cancelar"
      }
    ],
    rejectClose: false
  });

  if (!selectedKey || selectedKey === "cancel") return null;
  const chosenItem = choices.find((c) => c.system.perkKey === selectedKey);
  if (!chosenItem) return null;

  return actor.addPerkFromData(chosenItem, { spendWing });
}

/**
 * Siembra automáticamente el Compendio de Perks (`wings-of-relience.perks`) al iniciar el mundo como DJ
 * y limpia entradas obsoletas de propiedades sueltas si existían en versiones previas.
 */
export async function syncPerksCompendium() {
  if (!game?.user?.isGM) return { created: 0, deleted: 0, total: 0 };
  const pack = game.packs?.get?.(PERKS_PACK_ID);
  if (!pack) return { created: 0, deleted: 0, total: 0 };

  const existingIndex = await pack.getIndex({ fields: ["system.perkKey"] });
  const obsoleteKeys = new Set(Object.keys(WINGS_CONFIG.perks.propertyUnlocks || {}));
  const existingKeys = new Set();
  const obsoleteIds = [];

  for (const entry of existingIndex.values ? existingIndex.values() : existingIndex) {
    const key = entry?.system?.perkKey;
    if (!key) continue;
    if (obsoleteKeys.has(key)) {
      const entryId = entry._id || entry.id;
      if (entryId) obsoleteIds.push(entryId);
    } else {
      existingKeys.add(key);
    }
  }

  const canonical = buildCanonicalPerkItems();
  const missing = canonical.filter((item) => !existingKeys.has(item.system.perkKey));
  if (!missing.length && !obsoleteIds.length) {
    return { created: 0, deleted: 0, total: existingKeys.size };
  }

  const wasLocked = Boolean(pack.locked);
  if (wasLocked && typeof pack.configure === "function") {
    await pack.configure({ locked: false });
  }

  try {
    if (obsoleteIds.length && typeof Item?.deleteDocuments === "function") {
      await Item.deleteDocuments(obsoleteIds, { pack: pack.collection });
    }

    if (missing.length) {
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
    }
  } finally {
    if (wasLocked && typeof pack.configure === "function") {
      await pack.configure({ locked: true });
    }
  }

  return {
    created: missing.length,
    deleted: obsoleteIds.length,
    total: existingKeys.size + missing.length
  };
}

/**
 * Devuelve todos los Perks disponibles desde el Compendio (o desde la configuración canónica como respaldo).
 */
export async function getAvailablePerks() {
  const pack = game?.packs?.get?.(PERKS_PACK_ID);
  if (pack && typeof pack.getDocuments === "function") {
    try {
      const docs = await pack.getDocuments();
      const obsoleteKeys = new Set(Object.keys(WINGS_CONFIG.perks.propertyUnlocks || {}));
      const perkDocs = docs.filter((d) => d.type === "perk" && !obsoleteKeys.has(d.system?.perkKey));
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
