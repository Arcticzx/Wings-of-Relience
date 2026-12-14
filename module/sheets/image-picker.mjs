/**
 * Abre el FilePicker de Foundry VTT v14 para actualizar retrato, portada o icono en hojas ApplicationV2.
 */
export async function openSheetImagePicker(sheet, target) {
  const doc = sheet?.document;
  if (!doc) return;

  const field = target?.dataset?.field || target?.dataset?.edit || "img";
  const current = foundry.utils?.getProperty?.(doc, field) ?? doc?.[field] ?? "";
  const FP = foundry.applications?.apps?.FilePicker?.implementation ?? FilePicker;

  const picker = new FP({
    type: target?.dataset?.type || "image",
    current,
    callback: async (path) => {
      if (!path) return;
      await doc.update({ [field]: path });
    },
    position: sheet.position
      ? { top: (sheet.position.top ?? 40) + 40, left: (sheet.position.left ?? 40) + 10 }
      : undefined
  });

  if (typeof picker.browse === "function") {
    await picker.browse();
  } else if (typeof picker.render === "function") {
    picker.render(true);
  }
  return picker;
}
