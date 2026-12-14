import { WINGS_CONFIG } from "../config.mjs";
import { openSheetImagePicker } from "./image-picker.mjs";

const { ItemSheetV2 } = foundry.applications.sheets;
const { HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Hoja de Ítem V2 para Perks (`type: "perk"`).
 */
export class WingsPerkSheet extends HandlebarsApplicationMixin(ItemSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["wings", "sheet", "item", "perk"],
    tag: "form",
    position: { width: 560, height: 540 },
    form: {
      submitOnChange: true,
      closeOnSubmit: false
    },
    actions: {
      editImage: WingsPerkSheet.#onEditImage
    }
  };

  static PARTS = {
    sheet: {
      template: "systems/wings-of-relience/templates/item/perk-sheet.hbs",
      scrollable: [".wor-item-body"]
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const sys = this.document.system;

    context.item = this.document;
    context.system = sys;
    context.isArchetype = sys.category === "archetype";
    context.showTierTag = Boolean(sys.tierLabel && sys.tierLabel !== sys.sourceLabel);

    context.categoryOptions = [
      { value: "general", label: "General", selected: sys.category === "general" },
      { value: "archetype", label: "Arquetipo", selected: sys.category === "archetype" }
    ];

    context.archetypeOptions = [
      { value: "", label: "— Ninguno —", selected: !sys.archetype },
      ...Object.entries(WINGS_CONFIG.archetypes).map(([key, arch]) => ({
        value: key,
        label: arch.label,
        selected: sys.archetype === key
      }))
    ];

    context.tierOptions = [
      { value: 0, label: "General (Sin Tier)", selected: (sys.tier ?? 0) === 0 },
      { value: 1, label: "Tier 1", selected: sys.tier === 1 },
      { value: 2, label: "Tier 2", selected: sys.tier === 2 },
      { value: 3, label: "Tier 3", selected: sys.tier === 3 }
    ];

    return context;
  }

  static async #onEditImage(event, target) {
    await openSheetImagePicker(this, target);
  }
}
