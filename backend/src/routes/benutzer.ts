/**
 * Benutzerverwaltung – nur für VORSITZ und ADMIN
 *
 * GET    /api/benutzer          – alle Benutzer
 * POST   /api/benutzer          – neuen Benutzer anlegen
 * PATCH  /api/benutzer/:id      – Rolle / Status ändern
 * POST   /api/benutzer/:id/passwort-reset – Passwort zurücksetzen
 * GET    /api/benutzer/:id/sicherheitsschluessel               – registrierte Hardware-Dongles einsehen
 * DELETE /api/benutzer/:id/sicherheitsschluessel/:schluesselId – einen davon entfernen
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { Role, AuditAktion, Geschlecht } from "@prisma/client";
import { randomBytes } from "node:crypto";
import prisma from "../lib/prisma.js";
import { multipartLesen } from "../lib/multipartLesen.js";
import { istEmailAdresse } from "../lib/emailAdresse.js";
import { hashPassword } from "../lib/password.js";
import { ZWEI_FAKTOR_LEEREN } from "../lib/zweiFaktor.js";
import { alleLoeschen as sicherheitsschluesselAlleLoeschen, liste as sicherheitsschluesselListe, loeschen as sicherheitsschluesselLoeschen } from "../lib/sicherheitsschluessel.js";
import { authenticate } from "../middleware/auth.js";
import { erfordert } from "../middleware/rbac.js";
import { istTechnikAdmin } from "../lib/adminZugriff.js";
import fs from "node:fs/promises";
import path from "node:path";
import { decryptFile, encryptFile } from "../lib/encryption.js";

const STORAGE    = process.env.STORAGE_PATH ?? "/data/storage";
const MASTER_KEY = process.env.ENCRYPTION_KEY!;
// Verschwiegenheitserklärungen externer Protokollführung (Roadmap Paket 4)
const REL_VERSCHWIEGENHEIT = "verschwiegenheit";
const ERKLAERUNG_MIME = ["application/pdf", "image/png", "image/jpeg"];

interface NeuerBenutzer {
  name:     string;
  email:    string;
  rolle:    Role;
  passwort: string;
  einladungEmail?: string | null;
  protokollfuehrung?: boolean;
}


/** Leer → null; sonst kleingeschrieben und auf Form geprüft (wirft bei Unsinn) */
function zweitadresse(wert: string | null | undefined): string | null {
  const s = (wert ?? "").trim().toLowerCase();
  if (!s) return null;
  if (!istEmailAdresse(s)) throw new Error("Ungültige Einladungs-Adresse");
  return s;
}

interface BenutzerUpdate {
  rolle?:  Role;
  aktiv?:  boolean;
  istVertretungFuer?: string | null;
  geschlecht?: Geschlecht | null;
  wahlReihenfolge?: number | null;
  einladungEmail?: string | null;
  protokollfuehrung?: boolean;
}

interface PasswortReset {
  neuesPasswort: string;
}

export async function benutzerRouten(app: FastifyInstance): Promise<void> {

  // ── GET / – alle Benutzer (Lesezugriff für alle eingeloggten Rollen –
  //           wird auch für "Zuweisen an"-Dropdowns o.ä. gebraucht, nicht
  //           nur von der Benutzerverwaltung selbst) ──────────────────
  app.get(
    "/",
    { preHandler: [authenticate] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      // Wer die 2FA eingerichtet hat, sieht nur die Leitung – für alle anderen wäre es
      // eine Liste der leichter angreifbaren Konten
      const leitung = ([Role.VORSITZ, Role.STELLVERTRETER, Role.ADMIN] as Role[]).includes(request.benutzer.rolle);
      const benutzer = await prisma.benutzer.findMany({
        select: {
          id:               true,
          name:             true,
          email:            true,
          einladungEmail:   true,
          rolle:            true,
          aktiv:            true,
          letzterLogin:     true,
          erstelltAm:       true,
          istVertretungFuer: true,
          geschlecht:       true,
          wahlReihenfolge:  true,
          protokollfuehrung: true,
          verschwiegenheitBestaetigtAm: leitung,
          verschwiegenheitDateiname:    leitung,
          zweiFaktorAktiv:  leitung,
          radiusAktiv:      leitung,
          _count: { select: { sicherheitsschluessel: true } },
        },
        orderBy: [{ rolle: "asc" }, { name: "asc" }],
      });
      // Gleiche Begründung wie bei zweiFaktorAktiv oben: nicht für alle Rollen sichtbar
      return reply.send(benutzer.map(({ _count, ...b }) => ({
        ...b,
        ...(leitung ? { sicherheitsschluesselAnzahl: _count.sicherheitsschluessel } : {}),
      })));
    }
  );

  // ── POST / – neuen Benutzer anlegen ───────────────────────────
  app.post<{ Body: NeuerBenutzer }>(
    "/",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request: FastifyRequest<{ Body: NeuerBenutzer }>, reply: FastifyReply) => {
      const { name, email, rolle, passwort } = request.body;

      if (!name?.trim() || !email?.trim() || !rolle || !passwort) {
        return reply.status(400).send({ fehler: "Alle Felder sind Pflicht" });
      }

      if (passwort.length < 8) {
        return reply.status(400).send({ fehler: "Passwort muss mindestens 8 Zeichen haben" });
      }

      let einladungEmail: string | null;
      try {
        einladungEmail = zweitadresse(request.body.einladungEmail);
      } catch (err) {
        return reply.status(400).send({ fehler: (err as Error).message });
      }

      // VORSITZ darf keinen ADMIN anlegen
      if (rolle === Role.ADMIN && request.benutzer.rolle !== Role.ADMIN) {
        return reply.status(403).send({ fehler: "Nur Admins dürfen Admins anlegen" });
      }

      const vorhanden = await prisma.benutzer.findUnique({
        where: { email: email.toLowerCase().trim() },
      });
      if (vorhanden) {
        return reply.status(409).send({ fehler: "E-Mail bereits vergeben" });
      }

      // Externe Protokollführung: immer mit Haken „Protokollführung“, aktiv erst mit hinterlegter
      // Verschwiegenheitserklärung (POST /:id/verschwiegenheit)
      const extern = rolle === Role.EXTERN;
      const benutzer = await prisma.benutzer.create({
        data: {
          name:         name.trim(),
          email:        email.toLowerCase().trim(),
          passwortHash: hashPassword(passwort),
          rolle,
          aktiv:        !extern,
          einladungEmail,
          protokollfuehrung: extern || !!request.body.protokollfuehrung,
        },
        select: { id: true, name: true, email: true, einladungEmail: true, rolle: true, aktiv: true, protokollfuehrung: true, erstelltAm: true },
      });

      await prisma.auditLog.create({
        data: {
          benutzerId: request.benutzer.sub,
          aktion:     AuditAktion.BENUTZER_ERSTELLT,
          details:    { neuerBenutzer: benutzer.email, rolle },
        },
      });

      // Ein Admin ohne Inhaltszugriff könnte sich ein Zweitkonto anlegen –
      // das verhindert die App nicht, aber der Vorsitz erfährt es sofort.
      if (await istTechnikAdmin(request.benutzer.rolle)) {
        const vorsitz = await prisma.benutzer.findMany({
          where:  { aktiv: true, rolle: { in: [Role.VORSITZ, Role.STELLVERTRETER] } },
          select: { id: true },
        });
        await prisma.nachricht.createMany({
          data: vorsitz.map(v => ({
            betreff:      `Neues Benutzerkonto: ${benutzer.name}`,
            inhalt:       `Der Admin hat das Konto ${benutzer.name} (${benutzer.email}) mit der Rolle ${rolle} angelegt. ` +
                          `Bitte prüfen, ob das so gewollt ist.`,
            typ:          "SYSTEM",
            empfaengerId: v.id,
          })),
        }).catch(() => {});
      }

      return reply.status(201).send(benutzer);
    }
  );

  // ── PATCH /:id – Rolle oder Status ändern ─────────────────────
  app.patch<{ Params: { id: string }; Body: BenutzerUpdate }>(
    "/:id",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request: FastifyRequest<{ Params: { id: string }; Body: BenutzerUpdate }>, reply: FastifyReply) => {
      const { id } = request.params;
      const { rolle, aktiv, istVertretungFuer, geschlecht, wahlReihenfolge, protokollfuehrung } = request.body;
      let einladungEmail: string | null | undefined;
      try {
        einladungEmail = request.body.einladungEmail === undefined ? undefined : zweitadresse(request.body.einladungEmail);
      } catch (err) {
        return reply.status(400).send({ fehler: (err as Error).message });
      }

      // Schutz: sich selbst nicht deaktivieren
      if (id === request.benutzer.sub && aktiv === false) {
        return reply.status(400).send({ fehler: "Sie können sich nicht selbst deaktivieren" });
      }

      // Admin ohne Inhaltszugriff darf sich nicht selbst eine Gremiumsrolle geben –
      // das würde die Sperre aushebeln
      if (id === request.benutzer.sub && rolle !== undefined && rolle !== request.benutzer.rolle
          && await istTechnikAdmin(request.benutzer.rolle)) {
        return reply.status(403).send({ fehler: "Der Admin kann seine eigene Rolle nicht ändern" });
      }

      if (wahlReihenfolge !== undefined && wahlReihenfolge !== null && (!Number.isInteger(wahlReihenfolge) || wahlReihenfolge < 1)) {
        return reply.status(400).send({ fehler: "wahlReihenfolge muss eine positive Ganzzahl oder null sein" });
      }

      const benutzer = await prisma.benutzer.findUnique({ where: { id } });
      if (!benutzer) return reply.status(404).send({ fehler: "Benutzer nicht gefunden" });

      // Externe Protokollführung: nur mit Haken „Protokollführung“ und hinterlegter Erklärung aktiv
      const wirdExtern = (rolle ?? benutzer.rolle) === Role.EXTERN;
      if (wirdExtern && protokollfuehrung === false) {
        return reply.status(400).send({ fehler: "Externe Protokollführung braucht den Haken „Protokollführung“" });
      }
      const ohneErklaerung = !benutzer.verschwiegenheitBestaetigtAm || !benutzer.verschwiegenheitPfad;
      if (wirdExtern && aktiv === true && ohneErklaerung) {
        return reply.status(409).send({ fehler: "Erst die Verschwiegenheitserklärung hinterlegen – dann wird das Konto aktiv" });
      }
      const externZwang = wirdExtern
        ? { protokollfuehrung: true, ...(ohneErklaerung ? { aktiv: false } : {}) }
        : {};

      const aktualisiert = await prisma.benutzer.update({
        where: { id },
        data: {
          ...(rolle !== undefined ? { rolle } : {}),
          ...(aktiv !== undefined ? { aktiv } : {}),
          ...(istVertretungFuer !== undefined ? { istVertretungFuer } : {}),
          ...(geschlecht !== undefined ? { geschlecht } : {}),
          ...(wahlReihenfolge !== undefined ? { wahlReihenfolge } : {}),
          ...(einladungEmail !== undefined ? { einladungEmail } : {}),
          ...(protokollfuehrung !== undefined ? { protokollfuehrung: !!protokollfuehrung } : {}),
          ...externZwang,
        },
        select: { id: true, name: true, email: true, einladungEmail: true, rolle: true, aktiv: true, istVertretungFuer: true, geschlecht: true, wahlReihenfolge: true, protokollfuehrung: true },
      });

      await prisma.auditLog.create({
        data: {
          benutzerId: request.benutzer.sub,
          aktion:     aktiv === false ? AuditAktion.BENUTZER_DEAKTIVIERT : AuditAktion.BENUTZER_ERSTELLT,
          details:    JSON.parse(JSON.stringify({ betroffener: benutzer.email, aenderung: request.body })),
        },
      });

      return reply.send(aktualisiert);
    }
  );

  // ── POST /:id/verschwiegenheit – Erklärung externer Protokollführung hinterlegen ──
  // § 79 BetrVG erfasst Externe nicht automatisch: Bestätigung (Feld "bestaetigt" = "true")
  // und Scan der unterschriebenen Erklärung (PDF/PNG/JPG) sind Pflicht, erst dann wird ein
  // externes Konto aktiv. Ablage verschlüsselt wie Dokumente (Schlüssel aus der Benutzer-ID).
  app.post<{ Params: { id: string } }>(
    "/:id/verschwiegenheit",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request, reply) => {
      const { id } = request.params;
      const benutzer = await prisma.benutzer.findUnique({ where: { id }, select: { id: true, email: true, rolle: true, verschwiegenheitPfad: true } });
      if (!benutzer) return reply.status(404).send({ fehler: "Benutzer nicht gefunden" });

      // Felder und Datei unabhängig von ihrer Reihenfolge im Request lesen (Issue #30)
      const upload = await multipartLesen(request, path.join(STORAGE, "tmp"));
      reply.raw.once("close", () => { void upload.aufraeumen(); });
      const data = upload.datei;
      if (!data) return reply.status(400).send({ fehler: "Bitte den Scan der unterschriebenen Erklärung hochladen" });
      if (upload.felder.bestaetigt !== "true") {
        return reply.status(400).send({ fehler: "Bitte bestätigen, dass die Verschwiegenheitserklärung unterschrieben vorliegt" });
      }
      if (!ERKLAERUNG_MIME.includes(data.mimetype)) {
        return reply.status(400).send({ fehler: "Nur PDF, PNG oder JPG" });
      }

      const encName = `${id}.enc`;
      const tmpPfad = data.pfad;
      await fs.mkdir(path.join(STORAGE, REL_VERSCHWIEGENHEIT), { recursive: true });
      try {
        if (data.abgeschnitten) return reply.status(413).send({ fehler: "Datei zu groß" });
        await encryptFile({ sourcePath: tmpPfad, destPath: path.join(STORAGE, REL_VERSCHWIEGENHEIT, encName), masterKey: MASTER_KEY, documentId: id });
      } finally {
        await fs.unlink(tmpPfad).catch(() => {});
      }

      const aktualisiert = await prisma.benutzer.update({
        where: { id },
        data: {
          verschwiegenheitBestaetigtAm: new Date(),
          verschwiegenheitPfad:         path.join(REL_VERSCHWIEGENHEIT, encName),
          verschwiegenheitDateiname:    data.filename,
          verschwiegenheitMimeTyp:      data.mimetype,
          ...(benutzer.rolle === Role.EXTERN ? { aktiv: true } : {}),
        },
        select: { id: true, aktiv: true, verschwiegenheitBestaetigtAm: true, verschwiegenheitDateiname: true },
      });

      await prisma.auditLog.create({
        data: {
          benutzerId: request.benutzer.sub, aktion: AuditAktion.VERSCHWIEGENHEIT_HINTERLEGT,
          ip: request.ip, userAgent: request.headers["user-agent"] ?? null,
          details: { betroffener: benutzer.email, dateiname: data.filename },
        },
      });
      return reply.send(aktualisiert);
    }
  );

  // ── GET /:id/verschwiegenheit – hinterlegte Erklärung herunterladen ──
  app.get<{ Params: { id: string } }>(
    "/:id/verschwiegenheit",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request, reply) => {
      const b = await prisma.benutzer.findUnique({
        where: { id: request.params.id },
        select: { id: true, verschwiegenheitPfad: true, verschwiegenheitDateiname: true, verschwiegenheitMimeTyp: true },
      });
      if (!b?.verschwiegenheitPfad) return reply.status(404).send({ fehler: "Keine Erklärung hinterlegt" });
      const inhalt = await decryptFile({ sourcePath: path.join(STORAGE, b.verschwiegenheitPfad), masterKey: MASTER_KEY, documentId: b.id });
      return reply
        .header("Content-Type", b.verschwiegenheitMimeTyp ?? "application/octet-stream")
        .header("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(b.verschwiegenheitDateiname ?? "Verschwiegenheitserklaerung")}`)
        .send(inhalt);
    }
  );

  // ── DELETE /:id – Benutzer endgültig löschen (nur ADMIN) ───────
  // Anders als "deaktivieren" (aktiv=false, der normale Weg für echte
  // Mitglieder, die ausscheiden) ist das hier ein echtes Löschen – nur
  // sinnvoll für versehentlich angelegte Test-Accounts ohne echte Historie.
  // Prisma verweigert das Löschen automatisch (Fremdschlüssel-Fehler), wenn
  // der Benutzer bereits Dokumente/Sitzungen/Kommentare/etc. hinterlassen hat.
  app.delete<{ Params: { id: string } }>(
    "/:id",
    { preHandler: [authenticate, erfordert(Role.ADMIN)] },
    async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const { id } = request.params;

      if (id === request.benutzer.sub) {
        return reply.status(400).send({ fehler: "Sie können sich nicht selbst löschen" });
      }

      const benutzer = await prisma.benutzer.findUnique({ where: { id } });
      if (!benutzer) return reply.status(404).send({ fehler: "Benutzer nicht gefunden" });

      try {
        await prisma.benutzer.delete({ where: { id } });
      } catch (err: any) {
        if (err?.code === "P2003") {
          return reply.status(409).send({
            fehler: "Dieser Benutzer hat bereits Daten im System hinterlassen (z.B. Dokumente, Sitzungen, Kommentare) und kann daher nicht endgültig gelöscht werden – nur deaktivieren.",
          });
        }
        throw err;
      }

      await prisma.auditLog.create({
        data: {
          benutzerId: request.benutzer.sub,
          aktion:     AuditAktion.BENUTZER_GELOESCHT,
          details:    { geloeschterBenutzer: benutzer.email },
        },
      }).catch(() => {});

      return reply.send({ ok: true });
    }
  );

  // ── POST /:id/passwort-reset ───────────────────────────────────
  app.post<{ Params: { id: string }; Body: PasswortReset }>(
    "/:id/passwort-reset",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request: FastifyRequest<{ Params: { id: string }; Body: PasswortReset }>, reply: FastifyReply) => {
      const { id } = request.params;
      const { neuesPasswort } = request.body;

      // Sonst könnte sich ein Admin ohne Inhaltszugriff als Mitglied anmelden
      if (await istTechnikAdmin(request.benutzer.rolle)) {
        return reply.status(403).send({
          fehler: "Passwörter setzt in dieser Installation der Vorsitz zurück – oder die Person selbst über „Passwort vergessen“",
        });
      }

      if (!neuesPasswort || neuesPasswort.length < 8) {
        return reply.status(400).send({ fehler: "Passwort muss mindestens 8 Zeichen haben" });
      }

      const benutzer = await prisma.benutzer.findUnique({ where: { id } });
      if (!benutzer) return reply.status(404).send({ fehler: "Benutzer nicht gefunden" });

      await prisma.benutzer.update({
        where: { id },
        data:  { passwortHash: hashPassword(neuesPasswort), tokenVersion: { increment: 1 } }, // bestehende Sitzungen enden
      });

      await prisma.auditLog.create({
        data: {
          benutzerId: request.benutzer.sub,
          aktion:     AuditAktion.PASSWORT_GEAENDERT,
          details:    { betroffener: benutzer.email, durchVorsitz: true },
        },
      });

      return reply.send({ nachricht: "Passwort erfolgreich zurückgesetzt" });
    }
  );

  // ── POST /:id/zwei-faktor-zuruecksetzen ────────────────────────
  // Handy verloren und keine Wiederherstellungscodes mehr: Vorsitz entfernt die 2FA,
  // die Person meldet sich mit Passwort an (und richtet sie bei Pflicht neu ein).
  app.post<{ Params: { id: string } }>(
    "/:id/zwei-faktor-zuruecksetzen",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request, reply) => {
      // Wie beim Passwort: ein Admin ohne Inhaltszugriff soll sich so keinen Zugang verschaffen
      if (await istTechnikAdmin(request.benutzer.rolle)) {
        return reply.status(403).send({ fehler: "Die Zwei-Faktor-Anmeldung setzt in dieser Installation der Vorsitz zurück" });
      }
      const benutzer = await prisma.benutzer.findUnique({ where: { id: request.params.id }, select: { id: true, email: true } });
      if (!benutzer) return reply.status(404).send({ fehler: "Benutzer nicht gefunden" });

      await prisma.benutzer.update({
        where: { id: benutzer.id },
        // bestehende Sitzungen enden; Wiederherstellungscodes leer, da gleich auch die Schlüssel weg sind
        data:  { ...ZWEI_FAKTOR_LEEREN, radiusAktiv: false, zweiFaktorWiederherstellung: [], tokenVersion: { increment: 1 } },
      });
      await sicherheitsschluesselAlleLoeschen(benutzer.id); // kompletter Reset: App, Schlüssel UND RADIUS
      await prisma.auditLog.create({
        data: {
          benutzerId: request.benutzer.sub,
          aktion:     AuditAktion.ZWEI_FAKTOR_ZURUECKGESETZT,
          ip:         request.ip,
          details:    { betroffener: benutzer.email },
        },
      });
      return reply.send({ ok: true });
    }
  );

  // ── Sicherheitsschlüssel einer anderen Person einsehen/entfernen ──
  // Registrieren kann der Vorsitz nicht – das Schlüsselpaar entsteht auf dem Dongle der
  // betroffenen Person selbst, das lässt sich nicht aus der Ferne auslösen.
  app.get<{ Params: { id: string } }>(
    "/:id/sicherheitsschluessel",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request, reply) => {
      if (await istTechnikAdmin(request.benutzer.rolle)) {
        return reply.status(403).send({ fehler: "Die Zwei-Faktor-Anmeldung verwaltet in dieser Installation der Vorsitz" });
      }
      return reply.send(await sicherheitsschluesselListe(request.params.id));
    }
  );

  app.delete<{ Params: { id: string; schluesselId: string } }>(
    "/:id/sicherheitsschluessel/:schluesselId",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request, reply) => {
      if (await istTechnikAdmin(request.benutzer.rolle)) {
        return reply.status(403).send({ fehler: "Die Zwei-Faktor-Anmeldung verwaltet in dieser Installation der Vorsitz" });
      }
      const betroffener = await prisma.benutzer.findUnique({ where: { id: request.params.id }, select: { zweiFaktorAktiv: true } });
      if (!betroffener) return reply.status(404).send({ fehler: "Benutzer nicht gefunden" });
      const letzterFaktor = !betroffener.zweiFaktorAktiv && (await sicherheitsschluesselListe(request.params.id)).length <= 1;

      const entfernt = await sicherheitsschluesselLoeschen(request.params.id, request.params.schluesselId);
      if (!entfernt) return reply.status(404).send({ fehler: "Schlüssel nicht gefunden" });
      if (letzterFaktor) {
        await prisma.benutzer.update({ where: { id: request.params.id }, data: { zweiFaktorWiederherstellung: [] } });
      }
      await prisma.auditLog.create({
        data: {
          benutzerId: request.benutzer.sub,
          aktion:     AuditAktion.SICHERHEITSSCHLUESSEL_ENTFERNT,
          ip:         request.ip,
          details:    { betroffenerId: request.params.id, durchVorsitz: true },
        },
      });
      return reply.send({ ok: true });
    }
  );
}
