const DEFAULT_MYSTERY_MAN = "icons/svg/mystery-man.svg";

/**
 * Sincroniza personajes y tokens ya colocados en escenas para asegurar vinculación de hoja
 * (`actorLink: true`), barras de HP/PA y retrato/textura por defecto al iniciar el mundo.
 */
export async function syncCharacterTokens() {
  if (!game?.user?.isGM) return { actorsUpdated: 0, tokensUpdated: 0 };

  let actorsUpdated = 0;
  let tokensUpdated = 0;

  const actorCollection = typeof game.actors?.values === "function"
    ? game.actors.values()
    : (game.actors || []);

  for (const actor of actorCollection) {
    if (!actor || actor.type !== "character") continue;
    const pt = actor.prototypeToken || {};
    const patch = {};

    if (!pt.actorLink) patch["prototypeToken.actorLink"] = true;
    if (pt.disposition === undefined || pt.disposition === 0) patch["prototypeToken.disposition"] = 1;
    if (!pt.bar1?.attribute) patch["prototypeToken.bar1.attribute"] = "resources.hp";
    if (!pt.bar2?.attribute) patch["prototypeToken.bar2.attribute"] = "resources.pa";

    const ptSrc = pt.texture?.src;
    if (actor.img && actor.img !== DEFAULT_MYSTERY_MAN && (!ptSrc || ptSrc === DEFAULT_MYSTERY_MAN)) {
      patch["prototypeToken.texture.src"] = actor.img;
    }

    if (Object.keys(patch).length && typeof actor.update === "function") {
      await actor.update(patch);
      actorsUpdated += 1;
    }
  }

  const sceneCollection = typeof game.scenes?.values === "function"
    ? game.scenes.values()
    : (game.scenes || []);

  for (const scene of sceneCollection) {
    const tokenCollection = typeof scene?.tokens?.values === "function"
      ? scene.tokens.values()
      : (scene?.tokens || []);

    for (const tokenDoc of tokenCollection) {
      if (!tokenDoc) continue;
      const baseActor = tokenDoc.actor ?? (tokenDoc.actorId ? game.actors?.get?.(tokenDoc.actorId) : null);
      if (!baseActor || baseActor.type !== "character") continue;

      const patch = {};
      if (!tokenDoc.actorLink) patch.actorLink = true;
      if (!tokenDoc.bar1?.attribute) patch["bar1.attribute"] = "resources.hp";
      if (!tokenDoc.bar2?.attribute) patch["bar2.attribute"] = "resources.pa";

      const tokSrc = tokenDoc.texture?.src;
      if (baseActor.img && baseActor.img !== DEFAULT_MYSTERY_MAN && (!tokSrc || tokSrc === DEFAULT_MYSTERY_MAN)) {
        patch["texture.src"] = baseActor.img;
      }

      if (Object.keys(patch).length && typeof tokenDoc.update === "function") {
        await tokenDoc.update(patch);
        tokensUpdated += 1;
      }
    }
  }

  return { actorsUpdated, tokensUpdated };
}
