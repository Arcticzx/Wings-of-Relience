import { WINGS_CONFIG } from "../config.mjs";
import { formatPoints, isPropertyAllowedForCategory, normalizePropertyKey } from "../helpers.mjs";
import { openSheetImagePicker } from "./image-picker.mjs";

const { ItemSheetV2 } = foundry.applications.sheets;
const { HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Hoja de Movimiento Especial V2 (Foundry V14) con Medidor de Balanceo y portada editable.
 */
export class WingsSpecialMoveSheet extends HandlebarsApplicationMixin(ItemSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["wings", "sheet", "item", "special-move"],
    tag: "form",
    position: { width: 680, height: 720 },
    form: {
      submitOnChange: true,
      closeOnSubmit: false
    },
    actions: {
      editImage: WingsSpecialMoveSheet.#onEditImage
    }
  };

  static PARTS = {
    sheet: {
      template: "systems/wings-of-relience/templates/item/special-move-sheet.hbs",
      scrollable: [".wor-item-body"]
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const sys = this.document.system;
    const props = (sys.properties || []).map(normalizePropertyKey);
    const maxSlots = sys.moveType === "libre"
      ? WINGS_CONFIG.specialMoveBalanceRules.maxPropsLibre
      : WINGS_CONFIG.specialMoveBalanceRules.maxPropsDefault;
    const activeCat = sys.effectiveCategory || sys.category || "contacto";

    context.item = this.document;
    context.system = sys;
    context.isLibre = sys.moveType === "libre";
    context.isTriggerVisible = sys.moveType === "reactivo" || sys.moveType === "libre" || activeCat === "contraataque" || Boolean(sys.isConditional);
    context.hasMultiHit = (sys.hitCount || 1) > 1;
    context.maxSlots = maxSlots;

    context.moveTypeOptions = Object.entries(WINGS_CONFIG.specialMoveTypes).map(([key, meta]) => ({
      value: key,
      label: meta.label,
      selected: sys.moveType === key
    }));

    context.categoryOptions = Object.entries(WINGS_CONFIG.specialMoveCategories).map(([key, meta]) => ({
      value: key,
      label: meta.label,
      selected: activeCat === key
    }));
    context.activeCategoryDesc = WINGS_CONFIG.specialMoveCategories[activeCat]?.description || "";

    const categoryOrder = [...new Set(Object.values(WINGS_CONFIG.specialMoveProperties).map((p) => p.category))];

    context.propertySlots = Array.from({ length: maxSlots }, (_, idx) => {
      const selectedKey = props[idx] || "";
      const categories = categoryOrder
        .map((cat) => ({
          category: cat,
          options: Object.entries(WINGS_CONFIG.specialMoveProperties)
            .filter(([key, meta]) => meta.category === cat && (selectedKey === key || isPropertyAllowedForCategory(key, activeCat)))
            .map(([key, meta]) => ({
              key,
              label: `${meta.label} (${formatPoints(meta.points)})`,
              selected: selectedKey === key
            }))
        }))
        .filter((catGroup) => catGroup.options.length > 0);
      return {
        index: idx,
        slotNumber: idx + 1,
        fieldName: `propSlot${idx}`,
        selectedKey,
        categories
      };
    });

    context.selectedPropertyDetails = props
      .map((key) => {
        const meta = WINGS_CONFIG.specialMoveProperties[key];
        return meta ? { key, label: meta.label, category: meta.category, points: formatPoints(meta.points), description: meta.description } : null;
      })
      .filter(Boolean);

    context.balanceTiers = WINGS_CONFIG.specialMoveBalance.map((tier) => ({
      ...tier,
      active: sys.balance?.key === tier.key
    }));

    context.rawPointsFormatted = formatPoints(sys.balance?.rawPoints ?? 0);
    context.clampedPointsFormatted = formatPoints(sys.balance?.clampedPoints ?? 0);
    return context;
  }

  _prepareSubmitData(event, form, formData, updateData = {}) {
    const data = super._prepareSubmitData(event, form, formData, updateData);
    const raw = formData.object;
    const nextMoveType = data.system?.moveType || this.document.system.moveType;
    const nextCategory = data.system?.category || this.document.system.effectiveCategory || this.document.system.category || "contacto";
    const maxProps = nextMoveType === "libre"
      ? WINGS_CONFIG.specialMoveBalanceRules.maxPropsLibre
      : WINGS_CONFIG.specialMoveBalanceRules.maxPropsDefault;

    const rawSlots = [raw.propSlot0, raw.propSlot1, raw.propSlot2];
    delete data.propSlot0;
    delete data.propSlot1;
    delete data.propSlot2;

    const counts = {};
    const cleanedProps = [];
    let warnedDuplicate = false;
    let warnedCategory = false;

    for (const rawKey of rawSlots) {
      const key = normalizePropertyKey(rawKey);
      if (!key || !WINGS_CONFIG.specialMoveProperties[key]) continue;
      if (!isPropertyAllowedForCategory(key, nextCategory)) {
        warnedCategory = true;
        continue;
      }
      if (cleanedProps.length >= maxProps) break;
      counts[key] = (counts[key] || 0) + 1;
      if (counts[key] > WINGS_CONFIG.specialMoveBalanceRules.maxDuplicateProp) {
        warnedDuplicate = true;
        continue;
      }
      cleanedProps.push(key);
    }

    if (warnedCategory) {
      ui.notifications.warn("Se eliminaron propiedades de Rango/Área no permitidas para esta categoría (Contacto solo admite Rango 2; Agarre no admite Rango).");
    }
    if (warnedDuplicate) {
      ui.notifications.warn("No puedes colocar la misma propiedad más de 2 veces en un Movimiento Especial.");
    }

    data.system = data.system || {};
    data.system.properties = cleanedProps;
    if (data.system.category) {
      data.system.isProjectile = data.system.category === "proyectil";
    }
    return data;
  }

  static async #onEditImage(event, target) {
    await openSheetImagePicker(this, target);
  }
}
