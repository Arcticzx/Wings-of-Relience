export const SYSTEM_ID = "wings-of-relience";

/**
 * Registra los ajustes globales de mundo del sistema en Foundry VTT.
 */
export function registerSystemSettings() {
  if (!game?.settings?.register) return;

  game.settings.register(SYSTEM_ID, "autoGuard", {
    name: "WINGS.Settings.AutoGuard.Name",
    hint: "WINGS.Settings.AutoGuard.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(SYSTEM_ID, "defeatConfidenceReward", {
    name: "WINGS.Settings.DefeatConfidence.Name",
    hint: "WINGS.Settings.DefeatConfidence.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(SYSTEM_ID, "sideBasedCombat", {
    name: "WINGS.Settings.SideBasedCombat.Name",
    hint: "WINGS.Settings.SideBasedCombat.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });
}

/**
 * Lee un ajuste del sistema con respaldo seguro fuera de Foundry o previo a init.
 */
export function getSetting(key, fallback) {
  try {
    if (game?.settings?.settings && !game.settings.settings.has(`${SYSTEM_ID}.${key}`)) {
      return fallback;
    }
    if (typeof game?.settings?.get === "function") {
      const value = game.settings.get(SYSTEM_ID, key);
      return value === undefined ? fallback : value;
    }
  } catch {
    return fallback;
  }
  return fallback;
}
