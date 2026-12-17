const DEFAULT_MYSTERY_MAN = "icons/svg/mystery-man.svg";

/**
 * Sincroniza personajes y tokens ya colocados en escenas por lotes para evitar
 * múltiples re-renders del panel de Actores al iniciar el mundo.
 */
export async function syncCharacterTokens() {
  if (!game?.user?.isGM) return { actorsUpdated: 0, tokensUpdated: 0 };

  let actorsUpdated = 0;
  let tokensUpdated = 0;

  const actorCollection = typeof game.actors?.values === "function"
    ? game.actors.values()
    : (game.actors || []);

  const actorBatch = [];
  const actorFallback = [];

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

    if (Object.keys(patch).length) {
      if (actor.id) {
        actorBatch.push({ _id: actor.id, ...patch });
      } else if (typeof actor.update === "function") {
        actorFallback.push({ actor, patch });
      }
    }
  }

  if (actorBatch.length) {
    if (typeof Actor?.updateDocuments === "function") {
      await Actor.updateDocuments(actorBatch);
      actorsUpdated += actorBatch.length;
    } else {
      for (const item of actorBatch) {
        const actor = game.actors?.get?.(item._id);
        if (typeof actor?.update === "function") {
          const { _id, ...patch } = item;
          await actor.update(patch);
          actorsUpdated += 1;
        }
      }
    }
  }

  for (const { actor, patch } of actorFallback) {
    await actor.update(patch);
    actorsUpdated += 1;
  }

  const sceneCollection = typeof game.scenes?.values === "function"
    ? game.scenes.values()
    : (game.scenes || []);

  for (const scene of sceneCollection) {
    const tokenCollection = typeof scene?.tokens?.values === "function"
      ? scene.tokens.values()
      : (scene?.tokens || []);

    const tokenBatch = [];
    const tokenFallback = [];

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

      if (Object.keys(patch).length) {
        if (tokenDoc.id) {
          tokenBatch.push({ _id: tokenDoc.id, ...patch });
        } else if (typeof tokenDoc.update === "function") {
          tokenFallback.push({ tokenDoc, patch });
        }
      }
    }

    if (tokenBatch.length) {
      if (typeof scene?.updateEmbeddedDocuments === "function") {
        await scene.updateEmbeddedDocuments("Token", tokenBatch);
        tokensUpdated += tokenBatch.length;
      } else {
        for (const item of tokenBatch) {
          const tok = scene?.tokens?.get?.(item._id);
          if (typeof tok?.update === "function") {
            const { _id, ...patch } = item;
            await tok.update(patch);
            tokensUpdated += 1;
          }
        }
      }
    }

    for (const { tokenDoc, patch } of tokenFallback) {
      await tokenDoc.update(patch);
      tokensUpdated += 1;
    }
  }

  return { actorsUpdated, tokensUpdated };
}

/**
 * Optimiza el directorio de Actores marcando sus miniaturas para carga perezosa y decodificación asíncrona.
 */
export function registerPerformanceHooks() {
  Hooks.on("renderActorDirectory", (_app, html) => {
    const root = html?.[0] ?? html;
    if (!root?.querySelectorAll) return;
    for (const img of root.querySelectorAll("img")) {
      img.loading = "lazy";
      img.decoding = "async";
    }
  });
}
