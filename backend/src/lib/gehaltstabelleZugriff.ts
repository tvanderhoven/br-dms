/**
 * Zweiter Faktor für die Gehaltstabelle
 *
 * Auf Empfehlung der/des Datenschutzbeauftragten: die Gehaltstabelle ist die
 * Eingruppierungs-Historie und der Vergleich über Abteilungen hinweg
 * (routes/gehaltstabelle.ts) – sensiblere Personaldaten als der laufende
 * Tagesbetrieb. Anhörungsvorgänge, Zeitmodell und Überstunden bleiben bewusst
 * frei zugänglich, die betreffen die normale Betriebsratsarbeit an einem
 * einzelnen, aktuellen Fall.
 *
 * Umschalten dürfen Vorsitz, Stellvertretung und Admin (RANG in middleware/rbac.ts) –
 * anders als die allgemeine Zwei-Faktor-Pflicht in lib/zweiFaktor.ts, die nur der
 * Admin einstellt.
 */

import { FastifyReply, FastifyRequest } from "fastify";
import prisma from "./prisma.js";
import { vorhanden as sicherheitsschluesselVorhanden } from "./sicherheitsschluessel.js";

export const GEHALTSTABELLE_ZWEITER_FAKTOR = "gehaltstabelle.nur_mit_zweitem_faktor";

/** true = Gehaltstabelle nur mit aktivem zweiten Faktor sichtbar (Standard: aus) */
export async function gehaltstabelleBrauchtZweitenFaktor(): Promise<boolean> {
  const e = await prisma.systemEinstellung.findUnique({ where: { schluessel: GEHALTSTABELLE_ZWEITER_FAKTOR } });
  return e?.wert === "true";
}

/** Egal, ob per Authenticator-App oder Sicherheitsschlüssel – eins von beiden reicht */
async function hatZweitenFaktor(benutzerId: string): Promise<boolean> {
  const b = await prisma.benutzer.findUnique({ where: { id: benutzerId }, select: { zweiFaktorAktiv: true } });
  return !!b?.zweiFaktorAktiv || await sicherheitsschluesselVorhanden(benutzerId);
}

/** preHandler für die Gehaltstabellen-Routen, die echte Personaldaten zeigen oder ändern */
export async function erfordertZweitenFaktorFuerGehaltstabelle(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (!(await gehaltstabelleBrauchtZweitenFaktor())) return;
  if (await hatZweitenFaktor(request.benutzer.sub)) return;
  return reply.status(403).send({
    fehler: "Für die Gehaltstabelle ist ein zweiter Faktor nötig (Authenticator-App oder Sicherheitsschlüssel) – einzurichten unter „Mein Konto“.",
  });
}
