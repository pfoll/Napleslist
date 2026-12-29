import { buildCommandPaletteItems, type CommandPaletteInput } from "@/lib/studio-command-palette";
import { listExceptions, listVendors } from "@/lib/store";

/** Lightweight catalog for Cmd-K (one cached state read via listVendors). */
export async function loadCommandPaletteCatalog(): Promise<CommandPaletteInput> {
  const [vendors, exceptions] = await Promise.all([listVendors(), listExceptions()]);
  return { vendors, exceptions };
}

export async function loadCommandPaletteItems() {
  return buildCommandPaletteItems(await loadCommandPaletteCatalog());
}