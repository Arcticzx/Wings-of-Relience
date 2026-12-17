/**
 * Renderiza etiquetas tácticas dentro de las tarjetas de chat.
 */
export function renderTagsHtml(tags) {
  const list = (tags || []).filter(Boolean);
  if (!list.length) return "";
  const items = list.map((t) => `<span class="wor-chat-tag">${t}</span>`).join("");
  return `<div class="wor-chat-tags">${items}</div>`;
}

/**
 * Renderiza el banner de portada de un Movimiento Especial en el chat (omitiendo el ícono por defecto).
 */
export function renderCoverHtml(img, title = "") {
  if (!img || img.endsWith("item-bag.svg")) return "";
  return `<div class="wor-chat-cover"><img src="${img}" alt="${title}" loading="lazy" decoding="async"/></div>`;
}

/**
 * Construye una tarjeta táctica reutilizable para mensajes de chat HTML.
 */
export function renderChatCard({
  title = "",
  subtitle = "",
  tone = "default",
  coverImg = "",
  tags = [],
  bodyHtml = "",
  buttonsHtml = ""
} = {}) {
  const cover = renderCoverHtml(coverImg, title);
  const tagsBlock = Array.isArray(tags) ? renderTagsHtml(tags) : (tags || "");
  const subtitleHtml = subtitle ? `<span class="wor-chat-sub">${subtitle}</span>` : "";
  const headerHtml = title
    ? `<header class="wor-chat-head"><h3 class="wor-chat-title">${title}</h3>${subtitleHtml}</header>`
    : "";

  return `<div class="wor-chat-card wor-chat-card--${tone || "default"}">
    ${cover}
    ${headerHtml}
    ${tagsBlock}
    ${bodyHtml ? `<div class="wor-chat-body">${bodyHtml}</div>` : ""}
    ${buttonsHtml ? `<div class="wor-chat-actions">${buttonsHtml}</div>` : ""}
  </div>`;
}
