/**
 * Löschfrist für das Audit-Log (DSGVO Art. 5 Abs. 1 lit. e – Speicherbegrenzung).
 *
 * Das AuditLog wächst sonst unbegrenzt seit Produktivstart. Übliche Praxis für
 * revisionssichere Protokolle: wenige Jahre Aufbewahrung, danach Löschung –
 * anders als bei Dokumenten gibt es hier keinen eigenen Nachweiszweck, der eine
 * Anonymisierung statt vollständiger Löschung nötig macht.
 */

import prisma from "./prisma.js";

export const AUDIT_LOESCHFRIST_JAHRE = "audit.loeschfrist_jahre";
export const AUDIT_LOESCHFRIST_STANDARD = 3;

/** Aufruf aus dem Lösch-Worker (02:00) und nach einem Restore (scripts/loeschlaufAusfuehren.ts) */
export async function alteAuditLogsLoeschen(jetzt = new Date()): Promise<number> {
  const e = await prisma.systemEinstellung.findUnique({ where: { schluessel: AUDIT_LOESCHFRIST_JAHRE } });
  const jahre = e ? Number(e.wert) : AUDIT_LOESCHFRIST_STANDARD;
  if (!Number.isFinite(jahre) || jahre <= 0) return 0;   // 0 = nie automatisch löschen
  const grenze = new Date(jetzt);
  grenze.setFullYear(grenze.getFullYear() - jahre);
  const { count } = await prisma.auditLog.deleteMany({ where: { zeitpunkt: { lt: grenze } } });
  return count;
}
