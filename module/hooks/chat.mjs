import { WingsActor } from "../documents/actor.mjs";

/**
 * Registra los listeners interactivos en mensajes de chat HTML
 * (daño, Parada manual, contra-reacciones, Command Grab, curación/desgaste y aplicación de HP).
 */
export function registerChatHooks() {
  Hooks.on("renderChatMessageHTML", (message, html) => {
    const buttons = html.querySelectorAll("[data-wings-chat-action]");
    if (!buttons.length) return;

    for (const btn of buttons) {
      btn.addEventListener("click", async (event) => {
        event.preventDefault();
        const action = btn.dataset.wingsChatAction;

        if (action === "rollDamage") {
          await WingsActor.rollDamageFromMessage(message);
        } else if (action === "manualParry") {
          await WingsActor.rollManualParryFromMessage(message);
        } else if (action === "parryFollowup") {
          await WingsActor.useParryFollowupFromMessage(message, btn.dataset.followup);
        } else if (action === "resistGrab") {
          await WingsActor.rollGrabDefenseFromMessage(message, btn.dataset.resistStat);
        } else if (action === "applyHealing") {
          await WingsActor.applyHealingFromMessage(message);
        } else if (action === "applySelfCost") {
          await WingsActor.applySelfCostFromMessage(message);
        } else if (action === "applyDamage") {
          const dmgPayload = message.getFlag("wings-of-relience", "damagePayload");
          if (dmgPayload) await WingsActor.applyDamageToTargets(dmgPayload);
        } else if (action === "applyGrazeDamage") {
          const atkPayload = message.getFlag("wings-of-relience", "attackPayload");
          if (!atkPayload) return;
          const actor = await fromUuid(atkPayload.actorUuid);
          const mightVal = actor?.system?.attributes?.might?.value ?? 0;
          await WingsActor.applyDamageToTargets({
            damage: mightVal,
            extraMitigation: 0,
            ignoreMT: true,
            sourceName: `${atkPayload.actionName} (Fallo <= 3 Heavy Hitter)`,
            attackerUuid: atkPayload.actorUuid
          });
        }
      });
    }
  });
}
