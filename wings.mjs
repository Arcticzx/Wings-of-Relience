import * as compendium from "./module/compendium.mjs";
import { WINGS_CONFIG } from "./module/config.mjs";
import * as dataModels from "./module/data/_module.mjs";
import * as documents from "./module/documents/_module.mjs";
import * as sheets from "./module/sheets/_module.mjs";
import * as helpers from "./module/helpers.mjs";
import * as chat from "./module/chat.mjs";
import { getSetting, registerSystemSettings } from "./module/settings.mjs";
import {
  registerChatHooks,
  registerCombatHooks,
  registerHotbarHooks,
  registerPerformanceHooks,
  rollSpecialMoveMacro,
  syncCharacterTokens,
  useUniversalActionMacro
} from "./module/hooks/_module.mjs";

export { WINGS_CONFIG };

globalThis.wings = {
  config: WINGS_CONFIG,
  compendium,
  dataModels,
  documents,
  sheets,
  helpers,
  chat,
  settings: { get: getSetting },
  tokens: { syncCharacterTokens },
  macros: {
    rollSpecialMove: rollSpecialMoveMacro,
    useUniversalAction: useUniversalActionMacro
  }
};

Hooks.once("init", () => {
  CONFIG.WINGS = WINGS_CONFIG;
  if (game?.system) {
    globalThis.wings = game.wings = Object.assign(game.system, globalThis.wings);
  }

  registerSystemSettings();

  CONFIG.Actor.documentClass = documents.WingsActor;
  CONFIG.Actor.dataModels = {
    character: dataModels.WingsActorDataModel,
    npc: dataModels.WingsActorDataModel
  };
  CONFIG.Item.dataModels = {
    specialMove: dataModels.WingsSpecialMoveDataModel,
    perk: dataModels.WingsPerkDataModel,
    item: dataModels.WingsSpecialMoveDataModel
  };

  if (typeof Combat !== "undefined") {
    CONFIG.Combat.documentClass = documents.WingsCombat;
  }

  if (Array.isArray(CONFIG.statusEffects)) {
    const existingIds = new Set(CONFIG.statusEffects.map((e) => e.id));
    const customEffects = WINGS_CONFIG.statusEffects.filter((e) => !existingIds.has(e.id));
    CONFIG.statusEffects.unshift(...customEffects);
  }

  foundry.applications.apps.DocumentSheetConfig.registerSheet(
    Actor,
    "wings-of-relience",
    sheets.WingsActorSheet,
    { makeDefault: true }
  );

  foundry.applications.apps.DocumentSheetConfig.registerSheet(
    Item,
    "wings-of-relience",
    sheets.WingsSpecialMoveSheet,
    { types: ["specialMove"], makeDefault: true, label: "Movimiento Especial (Wings)" }
  );

  foundry.applications.apps.DocumentSheetConfig.registerSheet(
    Item,
    "wings-of-relience",
    sheets.WingsPerkSheet,
    { types: ["perk"], makeDefault: true, label: "Perk (Wings)" }
  );
});

Hooks.once("ready", async () => {
  await compendium.syncPerksCompendium();
  await syncCharacterTokens();
});

registerCombatHooks();
registerChatHooks();
registerHotbarHooks();
registerPerformanceHooks();
