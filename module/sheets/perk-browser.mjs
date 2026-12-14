import { getAvailablePerks, PERKS_PACK_ID, promptPropertyPerkSelection } from "../compendium.mjs";
import { WINGS_CONFIG } from "../config.mjs";
import { countPerk } from "../helpers.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Tienda y Explorador de Perks (ApplicationV2) estilo PF2E Feats Browser.
 * Permite buscar, filtrar por arquetipo/tier, leer efectos y comprar Perks con 1 clic.
 */
export class WingsPerkBrowser extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options = {}) {
    super(options);
    this.actor = options.actor || null;
    this.activeScope = this.actor?.system?.archetype ? "recommended" : "all";
    this.activeTier = "all";
    this.searchQuery = "";
    this._loadedPerks = [];
  }

  static DEFAULT_OPTIONS = {
    classes: ["wings", "perk-browser"],
    position: { width: 780, height: 680 },
    window: {
      title: "Compendio y Tienda de Perks",
      resizable: true
    },
    actions: {
      setScope: WingsPerkBrowser.#onSetScope,
      setTier: WingsPerkBrowser.#onSetTier,
      buyPerk: WingsPerkBrowser.#onBuyPerk,
      addPerkFree: WingsPerkBrowser.#onAddPerkFree,
      openPerkSheet: WingsPerkBrowser.#onOpenPerkSheet,
      openCompendium: WingsPerkBrowser.#onOpenCompendium
    }
  };

  static PARTS = {
    body: {
      template: "systems/wings-of-relience/templates/apps/perk-browser.hbs",
      scrollable: [".wor-pb-list"]
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actorSys = this.actor?.system;
    const actorArch = actorSys?.archetype || "";
    const actorArchLabel = WINGS_CONFIG.archetypes[actorArch]?.label || "";
    const wings = actorSys?.progression?.wings ?? 0;
    const ownedKeys = actorSys?.activePerkKeys || actorSys?.perks || [];
    const rawPerks = await getAvailablePerks();

    const filtered = rawPerks.filter((item) => {
      const pSys = item.system || {};
      const cat = pSys.category || "general";
      const arch = pSys.archetype || "";

      if (this.activeScope === "recommended") {
        if (cat !== "general" && arch !== actorArch) return false;
      } else if (this.activeScope === "general") {
        if (cat !== "general") return false;
      } else if (this.activeScope === "archetype") {
        if (cat !== "archetype" || (actorArch && arch !== actorArch)) return false;
      }

      if (this.activeTier !== "all") {
        const tierNum = Number(this.activeTier);
        if ((pSys.tier ?? 0) !== tierNum) return false;
      }

      return true;
    });

    filtered.sort((a, b) => {
      const aCat = a.system?.category === "general" ? 0 : 1;
      const bCat = b.system?.category === "general" ? 0 : 1;
      if (aCat !== bCat) return aCat - bCat;
      const aTier = a.system?.tier ?? 0;
      const bTier = b.system?.tier ?? 0;
      if (aTier !== bTier) return aTier - bTier;
      return a.name.localeCompare(b.name, "es");
    });

    this._loadedPerks = filtered;
    const q = this.searchQuery.trim().toLowerCase();

    const perks = filtered.map((item, idx) => {
      const pSys = item.system || {};
      const pKey = pSys.perkKey || "";
      const ownedCount = pKey
        ? countPerk(ownedKeys, pKey)
        : [...(this.actor?.items?.values?.() || [])].filter((i) => i.type === "perk" && i.name === item.name).length;

      const repeatable = Boolean(pSys.repeatable);
      const maxStacks = pSys.maxStacks || 1;
      const wingCost = pSys.wingCost ?? 1;
      const canAdd = Boolean(this.actor) && (repeatable ? ownedCount < maxStacks : ownedCount === 0);
      const canBuy = canAdd && wings >= wingCost;

      const sourceLabel = pSys.category === "archetype"
        ? (WINGS_CONFIG.archetypes[pSys.archetype]?.label || pSys.archetype || "Arquetipo")
        : "General";
      const tierLabel = (pSys.tier ?? 0) > 0 ? `Tier ${pSys.tier}` : "General";
      const showTierTag = Boolean(tierLabel && tierLabel !== sourceLabel);
      const searchText = `${item.name} ${sourceLabel} ${tierLabel} ${pSys.effectSummary || ""} ${pSys.description || ""}`.toLowerCase();

      return {
        index: idx,
        uuid: item.uuid || "",
        name: item.name,
        img: item.img || "icons/svg/upgrade.svg",
        perkKey: pKey,
        sourceLabel,
        tierLabel,
        showTierTag,
        wingCost,
        repeatable,
        maxStacks,
        effectSummary: pSys.effectSummary || "",
        isAutomated: Boolean(pSys.isAutomated),
        description: pSys.description || "",
        ownedCount,
        isOwned: ownedCount > 0,
        canAdd,
        canBuy,
        searchText,
        hiddenBySearch: Boolean(q && !searchText.includes(q))
      };
    });

    context.actorName = this.actor?.name || "Compendio";
    context.hasActor = Boolean(this.actor);
    context.wings = wings;
    context.hasArchetype = Boolean(actorArch);
    context.archetypeLabel = actorArchLabel;
    context.searchQuery = this.searchQuery;

    context.scopeFilters = [
      ...(actorArch ? [{ id: "recommended", label: `Recomendados (${actorArchLabel})`, active: this.activeScope === "recommended" }] : []),
      { id: "general", label: "Generales", active: this.activeScope === "general" },
      ...(actorArch ? [{ id: "archetype", label: actorArchLabel, active: this.activeScope === "archetype" }] : []),
      { id: "all", label: `Todos (${rawPerks.length})`, active: this.activeScope === "all" }
    ];

    context.tierFilters = [
      { id: "all", label: "Todos", active: this.activeTier === "all" },
      { id: "0", label: "General", active: this.activeTier === "0" },
      { id: "1", label: "Tier 1", active: this.activeTier === "1" },
      { id: "2", label: "Tier 2", active: this.activeTier === "2" },
      { id: "3", label: "Tier 3", active: this.activeTier === "3" }
    ];

    context.perks = perks;
    context.visibleCount = perks.filter((p) => !p.hiddenBySearch).length;
    context.totalCount = perks.length;
    return context;
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const searchInput = this.element?.querySelector("[data-perk-search]");
    if (!searchInput) return;

    searchInput.addEventListener("input", () => {
      this.searchQuery = searchInput.value;
      const q = this.searchQuery.trim().toLowerCase();
      let visible = 0;
      const cards = this.element.querySelectorAll(".wor-pb-card");
      for (const card of cards) {
        const match = !q || (card.dataset.search || "").includes(q);
        card.hidden = !match;
        if (match) visible += 1;
      }
      const badge = this.element.querySelector("[data-visible-count]");
      if (badge) badge.textContent = String(visible);
    });
  }

  static async #onSetScope(event, target) {
    this.activeScope = target.dataset.scope || "all";
    await this.render();
  }

  static async #onSetTier(event, target) {
    this.activeTier = target.dataset.tier || "all";
    await this.render();
  }

  static async #onBuyPerk(event, target) {
    await this.#acquirePerk(target, true);
  }

  static async #onAddPerkFree(event, target) {
    await this.#acquirePerk(target, false);
  }

  async #acquirePerk(target, spendWing) {
    if (!this.actor) return;
    const idx = Number(target.dataset.perkIdx);
    const perkData = this._loadedPerks[idx];
    if (!perkData) return;

    const added = perkData.system?.perkKey === "propiedad"
      ? await promptPropertyPerkSelection(this.actor, { spendWing })
      : await this.actor.addPerkFromData(perkData, { spendWing });
    if (added) {
      await this.render();
    }
  }

  static async #onOpenPerkSheet(event, target) {
    const uuid = target.dataset.uuid;
    if (!uuid || typeof fromUuid !== "function") return;
    const doc = await fromUuid(uuid);
    if (doc?.sheet) doc.sheet.render(true);
  }

  static async #onOpenCompendium() {
    const pack = game?.packs?.get?.(PERKS_PACK_ID);
    if (pack?.render) pack.render(true);
  }
}
