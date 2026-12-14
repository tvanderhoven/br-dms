/**
 * Mein Konto – alles, was eine Person an ihrem eigenen Konto sehen und ändern darf
 *
 * GET    /api/konto                         – Profil + Stand der Zwei-Faktor-Anmeldung
 * PATCH  /api/konto/einladung-email         – Zweitadresse für Einladungen
 * PATCH  /api/konto/email                   – Anmelde-E-Mail (nur mit Passwort)
 * GET    /api/konto/anmeldungen             – eigene letzte Anmeldungen
 * POST   /api/konto/abmelden-ueberall       – alle anderen Sitzungen beenden
 * POST   /api/konto/zwei-faktor/start       – Einrichtung beginnen (Passwort), liefert QR-Code
 * POST   /api/konto/zwei-faktor/bestaetigen – ersten Code prüfen, liefert Wiederherstellungscodes
 * POST   /api/konto/zwei-faktor/neue-codes  – neue Wiederherstellungscodes (Code aus der App)
 * DELETE /api/konto/zwei-faktor             – abschalten (Passwort; nicht bei Pflicht)
 * GET    /api/konto/sicherheitsschluessel              – registrierte Hardware-Dongles
 * POST   /api/konto/sicherheitsschluessel/start        – Registrierung beginnen (Passwort), liefert Challenge
 * POST   /api/konto/sicherheitsschluessel/abschliessen – Antwort des Dongles prüfen, Namen vergeben
 * DELETE /api/konto/sicherheitsschluessel/:id          – einen Schlüssel entfernen
 * POST   /api/konto/radius/aktivieren   – Firmen-Token einmalig bestätigen (Passwort + aktueller Code)
 * DELETE /api/konto/radius               – abschalten (Passwort; nicht bei Pflicht ohne anderen Faktor)
 * GET    /api/konto/benachrichtigungen      – Stufe je Ereignis (aus / nur im System / mit E-Mail)
 * PUT    /api/konto/benachrichtigungen      – Stufen speichern
 * POST   /api/konto/aktiv                   – "zuletzt aktiv" für den Mail-Rückfall (nur intern)
 *
 * Alle Routen arbeiten nur am eigenen Konto (request.benutzer.sub) und sind für jede
 * Rolle offen – auch JAV/SBV und den Admin ohne Inhaltszugriff (middleware/auth.ts).
 */

import { FastifyInstance, FastifyRequest } from "fastify";
import { AuditAktion } from "@prisma/client";
import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import prisma from "../lib/prisma.js";
import { authenticate } from "../middleware/auth.js";
import { verifyPassword } from "../lib/password.js";
import { istEmailAdresse } from "../lib/emailAdresse.js";
import { sendeEmailGeaendertHinweis } from "../lib/mailer.js";
import { anmeldeTokenErneuern } from "../lib/anmeldeToken.js";
import { aktivMelden, artenFuerRolle, BENACHRICHTIGUNG_LABEL, stufeLesen } from "../lib/benachrichtigung.js";
import {
  anmeldeCodePruefen, einrichtungAbschliessen, einrichtungStarten, istPflicht,
  neueWiederherstellungscodes, wiederherstellungSicherstellen, ZWEI_FAKTOR_LEEREN, zweiFaktorRichtlinie,
} from "../lib/zweiFaktor.js";
import {
  anzahl as sicherheitsschluesselAnzahl, liste as sicherheitsschluesselListe,
  loeschen as sicherheitsschluesselLoeschen, registrierungAbschliessen, registrierungStart,
  vorhanden as sicherheitsschluesselVorhanden,
} from "../lib/sicherheitsschluessel.js";
import { radiusBereit, radiusCodePruefen } from "../lib/radiusZweiFaktor.js";

const audit = (request: FastifyRequest, aktion: AuditAktion, details: Record<string, unknown> = {}) =>
  prisma.auditLog.create({
    data: {
      benutzerId: request.benutzer.sub, aktion, ip: request.ip,
      userAgent: request.headers["user-agent"] ?? null, details: JSON.parse(JSON.stringify(details)),
    },
  });

// preValidation statt preHandler: Unangemeldete bekommen 401, nicht 400 vom Schema.
// Je Route statt app.addHook, damit die Rollentests den Hook an der Route sehen.
const login = { preValidation: [authenticate] };

const nurPasswort = {
  body: { type: "object", required: ["passwort"], properties: { passwort: { type: "string", minLength: 1 } } },
};
const nurCode = {
  body: { type: "object", required: ["code"], properties: { code: { type: "string", minLength: 1, maxLength: 20 } } },
};

export async function kontoRouten(app: FastifyInstance): Promise<void> {

  async function passwortStimmt(request: FastifyRequest, passwort: string): Promise<boolean> {
    const b = await prisma.benutzer.findUnique({ where: { id: request.benutzer.sub }, select: { passwortHash: true } });
    return !!b && verifyPassword(passwort, b.passwortHash);
  }

  // ── GET / ──────────────────────────────────────────────────────
  app.get("/", login, async (request, reply) => {
    const b = await prisma.benutzer.findUnique({
      where:  { id: request.benutzer.sub },
      select: {
        id: true, name: true, email: true, einladungEmail: true, rolle: true,
        letzterLogin: true, erstelltAm: true, zweiFaktorAktiv: true, zweiFaktorWiederherstellung: true, radiusAktiv: true,
      },
    });
    if (!b) return reply.status(404).send({ fehler: "Benutzer nicht gefunden" });
    const richtlinie = await zweiFaktorRichtlinie();
    const { zweiFaktorWiederherstellung, zweiFaktorAktiv, radiusAktiv, ...profil } = b;
    return reply.send({
      ...profil,
      zweiFaktor: {
        modus:         richtlinie.modus,
        aktiv:         zweiFaktorAktiv && richtlinie.modus !== "aus",
        pflicht:       richtlinie.pflichtRollen.includes(b.rolle),
        restCodes:     zweiFaktorWiederherstellung.length,
        // Gleichrangige Alternativen zur Authenticator-App – zählen für sich schon als "Pflicht erfüllt"
        sicherheitsschluesselVorhanden: await sicherheitsschluesselVorhanden(b.id),
        radiusVerfuegbar: await radiusBereit(),
        radiusAktiv,
      },
    });
  });

  // ── Benachrichtigungen (lib/benachrichtigung.ts) ───────────────
  app.get("/benachrichtigungen", login, async (request, reply) => {
    const b = await prisma.benutzer.findUnique({
      where:  { id: request.benutzer.sub },
      select: { rolle: true, benachrichtigungen: true },
    });
    if (!b) return reply.status(404).send({ fehler: "Benutzer nicht gefunden" });
    return reply.send({
      mailVerfuegbar: !!process.env.SMTP_HOST,
      arten: artenFuerRolle(b.rolle).map(art => ({
        art, label: BENACHRICHTIGUNG_LABEL[art], stufe: stufeLesen(b.benachrichtigungen, art),
      })),
    });
  });

  app.put<{ Body: { stufen: Record<string, string> } }>(
    "/benachrichtigungen",
    {
      ...login,
      schema: {
        body: {
          type: "object", required: ["stufen"],
          properties: {
            stufen: { type: "object", additionalProperties: { type: "string", enum: ["AUS", "SYSTEM", "EMAIL"] } },
          },
        },
      },
    },
    async (request, reply) => {
      const b = await prisma.benutzer.findUnique({ where: { id: request.benutzer.sub }, select: { rolle: true } });
      if (!b) return reply.status(404).send({ fehler: "Benutzer nicht gefunden" });
      const erlaubt = artenFuerRolle(b.rolle) as string[];
      const stufen = Object.fromEntries(Object.entries(request.body.stufen).filter(([art]) => erlaubt.includes(art)));
      await prisma.benutzer.update({ where: { id: request.benutzer.sub }, data: { benachrichtigungen: stufen } });
      return reply.send({ ok: true });
    }
  );

  app.post("/aktiv", login, async (request, reply) => {
    await aktivMelden(request.benutzer.sub);
    return reply.status(204).send();
  });

  // ── PATCH /einladung-email ─────────────────────────────────────
  app.patch<{ Body: { einladungEmail: string | null } }>(
    "/einladung-email",
    {
      ...login,
      schema: {
        body: {
          type: "object", required: ["einladungEmail"],
          properties: { einladungEmail: { type: ["string", "null"], maxLength: 254 } },
        },
      },
    },
    async (request, reply) => {
      const wert = request.body.einladungEmail?.trim().toLowerCase() || null;
      if (wert && !istEmailAdresse(wert)) return reply.status(400).send({ fehler: "Keine gültige E-Mail-Adresse" });
      await prisma.benutzer.update({ where: { id: request.benutzer.sub }, data: { einladungEmail: wert } });
      await audit(request, AuditAktion.EMAIL_GEAENDERT, { einladungEmail: wert });
      return reply.send({ einladungEmail: wert });
    }
  );

  // ── PATCH /email – Anmelde-E-Mail ──────────────────────────────
  // Sie ist Benutzername und Ziel von „Passwort vergessen“. Darum nur mit Passwort,
  // und die alte Adresse bekommt einen Hinweis – sonst könnte jemand an einem offenen
  // Rechner die Adresse umbiegen und sich das Konto per Reset-Link holen.
  app.patch<{ Body: { email: string; passwort: string } }>(
    "/email",
    {
      ...login,
      config: { rateLimit: { max: 10, timeWindow: "10 minutes" } },
      schema: {
        body: {
          type: "object", required: ["email", "passwort"],
          properties: { email: { type: "string", minLength: 3, maxLength: 254 }, passwort: { type: "string", minLength: 1 } },
        },
      },
    },
    async (request, reply) => {
      const neu = request.body.email.trim().toLowerCase();
      if (!istEmailAdresse(neu)) return reply.status(400).send({ fehler: "Keine gültige E-Mail-Adresse" });
      if (!(await passwortStimmt(request, request.body.passwort))) {
        return reply.status(400).send({ fehler: "Passwort ist falsch" });
      }

      const ich = await prisma.benutzer.findUnique({ where: { id: request.benutzer.sub }, select: { name: true, email: true } });
      if (!ich) return reply.status(404).send({ fehler: "Benutzer nicht gefunden" });
      if (neu === ich.email) return reply.send({ email: neu });

      // Anmeldung geht auch mit dem Teil vor dem "@" – der muss eindeutig bleiben
      const lokal = neu.split("@")[0];
      const belegt = await prisma.benutzer.findFirst({
        where:  { id: { not: request.benutzer.sub }, OR: [{ email: neu }, { email: { startsWith: `${lokal}@` } }] },
        select: { id: true },
      });
      if (belegt) {
        return reply.status(409).send({ fehler: "Diese Adresse (oder der Name vor dem @) ist schon an einem anderen Konto vergeben" });
      }

      await prisma.benutzer.update({ where: { id: request.benutzer.sub }, data: { email: neu } });
      await audit(request, AuditAktion.EMAIL_GEAENDERT, { alt: ich.email, neu });
      try {
        await sendeEmailGeaendertHinweis(ich.email, ich.name, neu);
      } catch (err) {
        request.log.warn({ err }, "Hinweis an die alte E-Mail-Adresse nicht versendet");
      }
      return reply.send({ email: neu });
    }
  );

  // ── GET /anmeldungen ───────────────────────────────────────────
  app.get("/anmeldungen", login, async (request, reply) => {
    const eintraege = await prisma.auditLog.findMany({
      where:   { benutzerId: request.benutzer.sub, aktion: AuditAktion.LOGIN },
      orderBy: { zeitpunkt: "desc" },
      take:    15,
      select:  { zeitpunkt: true, ip: true, userAgent: true, details: true },
    });
    return reply.send(eintraege.map(e => ({
      zeitpunkt: e.zeitpunkt,
      ip:        e.ip,
      userAgent: e.userAgent,
      erfolg:    (e.details as { erfolg?: boolean } | null)?.erfolg !== false,
    })));
  });

  // ── POST /abmelden-ueberall ────────────────────────────────────
  app.post("/abmelden-ueberall", login, async (request, reply) => {
    const b = await prisma.benutzer.update({
      where:  { id: request.benutzer.sub },
      data:   { tokenVersion: { increment: 1 } },
      select: { id: true, email: true, rolle: true, tokenVersion: true },
    });
    await audit(request, AuditAktion.LOGOUT, { ueberall: true });
    return reply.send({ token: await anmeldeTokenErneuern(request, reply, b) });
  });

  // ── Zwei-Faktor-Anmeldung ──────────────────────────────────────
  app.post<{ Body: { passwort: string } }>(
    "/zwei-faktor/start",
    { ...login, config: { rateLimit: { max: 10, timeWindow: "10 minutes" } }, schema: nurPasswort },
    async (request, reply) => {
      if ((await zweiFaktorRichtlinie()).modus === "aus") {
        return reply.status(403).send({ fehler: "Die Zwei-Faktor-Anmeldung ist in dieser Installation ausgeschaltet" });
      }
      if (!(await passwortStimmt(request, request.body.passwort))) {
        return reply.status(400).send({ fehler: "Passwort ist falsch" });
      }
      const b = await prisma.benutzer.findUnique({ where: { id: request.benutzer.sub }, select: { email: true, zweiFaktorAktiv: true } });
      if (b?.zweiFaktorAktiv) return reply.status(409).send({ fehler: "Ist schon eingerichtet" });
      return reply.send(await einrichtungStarten(request.benutzer.sub, b!.email));
    }
  );

  app.post<{ Body: { code: string } }>(
    "/zwei-faktor/bestaetigen",
    { ...login, config: { rateLimit: { max: 10, timeWindow: "10 minutes" } }, schema: nurCode },
    async (request, reply) => {
      const fertig = await einrichtungAbschliessen(request.benutzer.sub, request.body.code);
      if (!fertig) return reply.status(400).send({ fehler: "Code falsch – bitte den aktuellen Code aus der App eingeben" });
      await audit(request, AuditAktion.ZWEI_FAKTOR_EINGERICHTET);
      return reply.send({
        wiederherstellungscodes: fertig.wiederherstellungscodes,
        token: await anmeldeTokenErneuern(request, reply, fertig.benutzer), // andere Sitzungen sind beendet
      });
    }
  );

  app.post<{ Body: { code: string } }>(
    "/zwei-faktor/neue-codes",
    { ...login, config: { rateLimit: { max: 10, timeWindow: "10 minutes" } }, schema: nurCode },
    async (request, reply) => {
      // Nur mit dem Code aus der App – ein alter Wiederherstellungscode reicht hier nicht
      if (!/^\s*\d{3}\s*\d{3}\s*$/.test(request.body.code) || !(await anmeldeCodePruefen(request.benutzer.sub, request.body.code)).ok) {
        return reply.status(400).send({ fehler: "Code falsch oder schon verwendet" });
      }
      const codes = neueWiederherstellungscodes();
      await prisma.benutzer.update({ where: { id: request.benutzer.sub }, data: { zweiFaktorWiederherstellung: codes.hashes } });
      await audit(request, AuditAktion.ZWEI_FAKTOR_EINGERICHTET, { neueWiederherstellungscodes: true });
      return reply.send({ wiederherstellungscodes: codes.klartext });
    }
  );

  // Schaltet nur die Authenticator-App ab. Ein noch vorhandener Sicherheitsschlüssel
  // bleibt stehen und schützt das Konto weiter – erst ohne jeden Faktor verfallen auch
  // die Wiederherstellungscodes (sie sichern ja beide Methoden gleichermaßen ab).
  app.delete<{ Body: { passwort: string } }>(
    "/zwei-faktor",
    { ...login, config: { rateLimit: { max: 10, timeWindow: "10 minutes" } }, schema: nurPasswort },
    async (request, reply) => {
      const hatSchluessel = await sicherheitsschluesselVorhanden(request.benutzer.sub);
      if (!hatSchluessel && await istPflicht(request.benutzer.rolle)) {
        return reply.status(403).send({ fehler: "Für deine Rolle ist ein zweiter Faktor Pflicht – dein letzter wäre dann weg" });
      }
      if (!(await passwortStimmt(request, request.body.passwort))) {
        return reply.status(400).send({ fehler: "Passwort ist falsch" });
      }
      await prisma.benutzer.update({
        where: { id: request.benutzer.sub },
        data:  { ...ZWEI_FAKTOR_LEEREN, ...(hatSchluessel ? {} : { zweiFaktorWiederherstellung: [] }) },
      });
      await audit(request, AuditAktion.ZWEI_FAKTOR_DEAKTIVIERT);
      return reply.send({ ok: true });
    }
  );

  // ── Sicherheitsschlüssel (WebAuthn/FIDO2) ──────────────────────
  app.get("/sicherheitsschluessel", login, async (request, reply) => {
    return reply.send(await sicherheitsschluesselListe(request.benutzer.sub));
  });

  app.post<{ Body: { passwort: string } }>(
    "/sicherheitsschluessel/start",
    { ...login, config: { rateLimit: { max: 10, timeWindow: "10 minutes" } }, schema: nurPasswort },
    async (request, reply) => {
      const b = await prisma.benutzer.findUnique({ where: { id: request.benutzer.sub }, select: { email: true, name: true } });
      if (!b) return reply.status(404).send({ fehler: "Benutzer nicht gefunden" });
      if (!(await passwortStimmt(request, request.body.passwort))) {
        return reply.status(400).send({ fehler: "Passwort ist falsch" });
      }
      return reply.send(await registrierungStart(request.benutzer.sub, b.email, b.name));
    }
  );

  app.post<{ Body: { antwort: RegistrationResponseJSON; name: string } }>(
    "/sicherheitsschluessel/abschliessen",
    {
      ...login,
      config: { rateLimit: { max: 10, timeWindow: "10 minutes" } },
      schema: {
        body: {
          type: "object", required: ["antwort", "name"],
          properties: { antwort: { type: "object" }, name: { type: "string", minLength: 1, maxLength: 60 } },
        },
      },
    },
    async (request, reply) => {
      const schluessel = await registrierungAbschliessen(request.benutzer.sub, request.body.antwort, request.body.name);
      if (!schluessel) return reply.status(400).send({ fehler: "Registrierung fehlgeschlagen oder abgelaufen – bitte erneut versuchen" });
      await audit(request, AuditAktion.SICHERHEITSSCHLUESSEL_HINZUGEFUEGT, { name: schluessel.name });

      // Erster Faktor überhaupt (keine Authenticator-App, noch keine Codes): wie bei deren
      // Einrichtung alte Sitzungen ohne zweiten Faktor beenden und frische Codes mitgeben.
      const wiederherstellungscodes = await wiederherstellungSicherstellen(request.benutzer.sub);
      if (!wiederherstellungscodes) return reply.send({ ...schluessel, wiederherstellungscodes: null });
      const aktualisiert = await prisma.benutzer.update({
        where: { id: request.benutzer.sub }, data: { tokenVersion: { increment: 1 } },
        select: { id: true, email: true, rolle: true, tokenVersion: true },
      });
      return reply.send({ ...schluessel, wiederherstellungscodes, token: await anmeldeTokenErneuern(request, reply, aktualisiert) });
    }
  );

  app.delete<{ Params: { id: string } }>(
    "/sicherheitsschluessel/:id",
    login,
    async (request, reply) => {
      const b = await prisma.benutzer.findUnique({ where: { id: request.benutzer.sub }, select: { zweiFaktorAktiv: true, rolle: true } });
      if (!b) return reply.status(404).send({ fehler: "Benutzer nicht gefunden" });
      const letzterFaktor = !b.zweiFaktorAktiv && (await sicherheitsschluesselAnzahl(request.benutzer.sub)) <= 1;
      if (letzterFaktor && await istPflicht(b.rolle)) {
        return reply.status(403).send({ fehler: "Für deine Rolle ist ein zweiter Faktor Pflicht – das ist dein letzter" });
      }
      const entfernt = await sicherheitsschluesselLoeschen(request.benutzer.sub, request.params.id);
      if (!entfernt) return reply.status(404).send({ fehler: "Schlüssel nicht gefunden" });
      if (letzterFaktor) {
        await prisma.benutzer.update({ where: { id: request.benutzer.sub }, data: { zweiFaktorWiederherstellung: [] } });
      }
      await audit(request, AuditAktion.SICHERHEITSSCHLUESSEL_ENTFERNT);
      return reply.send({ ok: true });
    }
  );

  // ── RADIUS (Firmen-Token, z. B. WatchGuard AuthPoint, siehe lib/radiusZweiFaktor.ts) ──
  // Kein Registrierungsschritt wie bei App/Schlüssel: der Token existiert schon beim
  // Server der Firma. Hier wird nur einmalig mit einem echten Code bestätigt, dass er
  // für diese Person wirklich funktioniert, bevor er als Faktor zählt.
  app.post<{ Body: { passwort: string; code: string } }>(
    "/radius/aktivieren",
    {
      ...login,
      config: { rateLimit: { max: 10, timeWindow: "10 minutes" } },
      schema: {
        body: {
          type: "object", required: ["passwort", "code"],
          properties: { passwort: { type: "string", minLength: 1 }, code: { type: "string", minLength: 1, maxLength: 20 } },
        },
      },
    },
    async (request, reply) => {
      if (!(await radiusBereit())) return reply.status(403).send({ fehler: "RADIUS ist in dieser Installation nicht eingerichtet" });
      const b = await prisma.benutzer.findUnique({ where: { id: request.benutzer.sub }, select: { email: true, radiusAktiv: true } });
      if (!b) return reply.status(404).send({ fehler: "Benutzer nicht gefunden" });
      if (b.radiusAktiv) return reply.status(409).send({ fehler: "Ist schon aktiviert" });
      if (!(await passwortStimmt(request, request.body.passwort))) {
        return reply.status(400).send({ fehler: "Passwort ist falsch" });
      }
      if (!(await radiusCodePruefen(b.email, request.body.code))) {
        return reply.status(400).send({ fehler: "Code vom RADIUS-Server nicht angenommen" });
      }
      await prisma.benutzer.update({ where: { id: request.benutzer.sub }, data: { radiusAktiv: true } });
      await audit(request, AuditAktion.RADIUS_AKTIVIERT);

      // Erster Faktor überhaupt (keine App, keine Schlüssel): wie bei deren Einrichtung alte
      // Sitzungen ohne zweiten Faktor beenden und frische Wiederherstellungscodes mitgeben.
      const wiederherstellungscodes = await wiederherstellungSicherstellen(request.benutzer.sub);
      if (!wiederherstellungscodes) return reply.send({ ok: true, wiederherstellungscodes: null });
      const aktualisiert = await prisma.benutzer.update({
        where: { id: request.benutzer.sub }, data: { tokenVersion: { increment: 1 } },
        select: { id: true, email: true, rolle: true, tokenVersion: true },
      });
      return reply.send({ ok: true, wiederherstellungscodes, token: await anmeldeTokenErneuern(request, reply, aktualisiert) });
    }
  );

  app.delete<{ Body: { passwort: string } }>(
    "/radius",
    { ...login, config: { rateLimit: { max: 10, timeWindow: "10 minutes" } }, schema: nurPasswort },
    async (request, reply) => {
      const b = await prisma.benutzer.findUnique({ where: { id: request.benutzer.sub }, select: { zweiFaktorAktiv: true, rolle: true } });
      if (!b) return reply.status(404).send({ fehler: "Benutzer nicht gefunden" });
      const hatSchluessel = await sicherheitsschluesselVorhanden(request.benutzer.sub);
      if (!b.zweiFaktorAktiv && !hatSchluessel && await istPflicht(b.rolle)) {
        return reply.status(403).send({ fehler: "Für deine Rolle ist ein zweiter Faktor Pflicht – das ist dein letzter" });
      }
      if (!(await passwortStimmt(request, request.body.passwort))) {
        return reply.status(400).send({ fehler: "Passwort ist falsch" });
      }
      await prisma.benutzer.update({ where: { id: request.benutzer.sub }, data: { radiusAktiv: false } });
      await audit(request, AuditAktion.RADIUS_DEAKTIVIERT);
      return reply.send({ ok: true });
    }
  );
}
