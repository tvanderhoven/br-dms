/**
 * Einmaliger Löschlauf außerhalb des 02:00-Uhr-Crons.
 *
 * Gedacht für restore.sh: ein eingespieltes Backup kann Dokumente zurückbringen,
 * deren delete_at längst überschritten ist (auf dem Quellsystem schon gelöscht
 * oder zwischenzeitlich fällig geworden) – ohne diesen Lauf blieben sie bis zu
 * 24 Stunden überfällig liegen, bis der normale Cron wieder dran ist.
 *
 * Aufruf im Backend-Container: node dist/scripts/loeschlaufAusfuehren.js
 */

import { DeletionWorker } from "../workers/deletion.worker.js";
import { abgelaufeneThemenLoeschen } from "../lib/themenakte.js";
import { alteAuditLogsLoeschen } from "../lib/auditRetention.js";

await new DeletionWorker().run();

const themen = await abgelaufeneThemenLoeschen();
if (themen) console.log(`[loeschlaufAusfuehren] ${themen} abgeschlossene Themenakte(n) nach Ablauf der Löschfrist gelöscht`);

const auditEintraege = await alteAuditLogsLoeschen();
if (auditEintraege) console.log(`[loeschlaufAusfuehren] ${auditEintraege} Audit-Log-Eintrag(e) nach Ablauf der Löschfrist gelöscht`);
