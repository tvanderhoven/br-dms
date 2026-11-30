/**
 * Dokumentiert einmalig die Begründung für die 5-Jahres-Frist bei den
 * Sammelkategorien SCHRIFTVERKEHR/SONSTIGES (Antwort auf die DSB-Prüfung
 * vom 2026-11-30): Die Frist deckt eine volle Amtszeit (4 Jahre, § 21
 * BetrVG) plus ein Jahr Nachlauf nach deren Ende ab, bevor gelöscht wird -
 * bewusst keine willkürliche Pauschalfrist.
 *
 * Legt nur eine Regel an, wenn für die Kategorie noch keine existiert -
 * ändert nichts, wenn Vorsitz/Admin die Frist zwischenzeitlich selbst
 * über Einstellungen → Löschfristen angepasst hat.
 */

import { Kategorie } from "@prisma/client";
import prisma from "./prisma.js";
import { STANDARD_AUFBEWAHRUNG_TAGE } from "./kategorien.js";

const BEGRUENDUNG =
  "5 Jahre = eine volle Amtszeit (4 Jahre, § 21 BetrVG) plus 1 Jahr Nachlauf nach deren Ende, bevor gelöscht wird.";

export async function aufbewahrungBegruendungSetzen(): Promise<void> {
  for (const kategorie of [Kategorie.SCHRIFTVERKEHR, Kategorie.SONSTIGES] as const) {
    const vorhanden = await prisma.aufbewahrungsregel.findUnique({ where: { kategorie } });
    if (vorhanden) continue;
    await prisma.aufbewahrungsregel.create({
      data: { kategorie, tage: STANDARD_AUFBEWAHRUNG_TAGE[kategorie], rechtsgrundlage: BEGRUENDUNG },
    });
  }
}
