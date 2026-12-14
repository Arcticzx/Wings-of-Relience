import { WINGS_CONFIG } from "./module/config.mjs";
import { WingsActorDataModel } from "./module/data/actor.mjs";
import { WingsSpecialMoveDataModel } from "./module/data/special-move.mjs";
import { WingsActor } from "./module/documents/actor.mjs";
import { WingsActorSheet } from "./module/sheets/actor-sheet.mjs";
import { WingsSpecialMoveSheet } from "./module/sheets/special-move-sheet.mjs";
import { registerCombatHooks } from "./module/hooks/combat.mjs";
import { registerChatHooks } from "./module/hooks/chat.mjs";

export { WINGS_CONFIG };

Hooks.once("init", () => {
  CONFIG.Actor.documentClass = WingsActor;
  CONFIG.Actor.dataModels = {
    character: WingsActorDataModel,
    npc: WingsActorDataModel
  };
  CONFIG.Item.dataModels = {
    specialMove: WingsSpecialMoveDataModel,
    item: WingsSpecialMoveDataModel
  };

  foundry.applications.apps.DocumentSheetConfig.registerSheet(
    Actor,
    "wings-of-relience",
    WingsActorSheet,
    { makeDefault: true }
  );

  foundry.applications.apps.DocumentSheetConfig.registerSheet(
    Item,
    "wings-of-relience",
    WingsSpecialMoveSheet,
    { types: ["specialMove"], makeDefault: true, label: "Movimiento Especial (Wings)" }
  );
});

registerCombatHooks();
registerChatHooks();
