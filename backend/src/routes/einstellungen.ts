/**
 * Einstellungen – Aufbewahrungsregeln
 * GET  /api/einstellungen/aufbewahrung  – alle Regeln (mit Standardwerten als Fallback)
 * PUT  /api/einstellungen/aufbewahrung/:kategorie – anlegen oder aktualisieren
 * GET  /api/einstellungen/sicherheit    – Inaktivitäts-Timeout in Minuten (0 = aus)
 * PUT  /api/einstellungen/sicherheit    – Inaktivitäts-Timeout setzen (nur ADMIN)
 * GET  /api/einstellungen/backups       – Übersicht der backup.sh-Sicherungen (Anzahl, Alter, Größe)
 * GET  /api/einstellungen/admin-zugriff – darf der Admin Inhalte sehen?
 * PUT  /api/einstellungen/admin-zugriff – festlegen (nur VORSITZ/STELLVERTRETER)
 * GET  /api/einstellungen/update        – Hinweis auf ein neues Major/Minor-Release (VORSITZ, STELLVERTRETER, ADMIN)
 * GET  /api/einstellungen/feiertage     – Bundesland + Zusatzfeiertage für die Fristberechnung
 * PUT  /api/einstellungen/feiertage     – festlegen (VORSITZ)
 * GET  /api/einstellungen/eingang-mails – Adresse für die Empfangsbestätigung (HR)
 * PUT  /api/einstellungen/eingang-mails – Adresse speichern (VORSITZ)
 * GET  /api/einstellungen/themen-loeschfrist – Jahre nach „abgeschlossen“, bis eine Themenakte gelöscht wird
 * PUT  /api/einstellungen/themen-loeschfrist – festlegen (VORSITZ; 0 = nie automatisch)
 * GET  /api/einstellungen/audit-loeschfrist – Jahre, bis ein Audit-Log-Eintrag gelöscht wird (VORSITZ)
 * PUT  /api/einstellungen/audit-loeschfrist – festlegen (VORSITZ; 0 = nie automatisch)
 * GET  /api/einstellungen/gehaltstabelle-zweiter-faktor – Gehaltstabelle nur mit zweitem Faktor?
 * PUT  /api/einstellungen/gehaltstabelle-zweiter-faktor – festlegen (VORSITZ, auch ADMIN per Rang)
 * GET  /api/einstellungen/radius – RADIUS-Server für den dritten Zweit-Faktor (ohne Secret)
 * PUT  /api/einstellungen/radius – festlegen (nur ADMIN)
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import fs from "node:fs/promises";
import path from "node:path";
import prisma from "../lib/prisma.js";
import { istEmailAdresse } from "../lib/emailAdresse.js";
import { authenticate } from "../middleware/auth.js";
import { erfordert } from "../middleware/rbac.js";
import { Kategorie, Role, Geschlecht, AuditAktion } from "@prisma/client";
import { adminHatInhaltszugriff, ADMIN_INHALTSZUGRIFF } from "../lib/adminZugriff.js";
import { ALLE_KATEGORIEN, STANDARD_AUFBEWAHRUNG_TAGE } from "../lib/kategorien.js";
import { MAIL_ABSENDER_NAME, MAIL_ABSENDER_ADRESSE } from "../lib/mailer.js";
import { VIDEO_GAESTE_LINK, VIDEO_STANDARD_LINK, istEinwahlLink, videoLinks, videoRegeln } from "../lib/videoSitzung.js";
import { signaturenLaden, signaturenPruefen, signaturenSpeichern } from "../lib/signaturen.js";
import { THEMEN_LOESCHFRIST_JAHRE, THEMEN_LOESCHFRIST_STANDARD } from "../lib/themenakte.js";
import { AUDIT_LOESCHFRIST_JAHRE, AUDIT_LOESCHFRIST_STANDARD } from "../lib/auditRetention.js";
import { EINLADUNG_DETAIL, einladungDetailStandard, istEinladungDetail } from "../lib/einladungDetail.js";
import { ermittleBackupSaetze } from "../lib/backups.js";
import { zweiFaktorRichtlinie, ZWEI_FAKTOR_MODUS, ZWEI_FAKTOR_PFLICHT } from "../lib/zweiFaktor.js";
import { radiusKonfiguration, radiusSecretVerschluesseln, RADIUS_AKTIV, RADIUS_HOST, RADIUS_PORT, RADIUS_SECRET } from "../lib/radiusZweiFaktor.js";
import { gehaltstabelleBrauchtZweitenFaktor, GEHALTSTABELLE_ZWEITER_FAKTOR } from "../lib/gehaltstabelleZugriff.js";
import { BackupWorker } from "../workers/backup.worker.js";
import { updateHinweis, installierteVersion } from "../lib/updateCheck.js";
import { BUNDESLAENDER, ZUSATZ_FEIERTAGE, feiertage, istBundesland, istZusatzFeiertag } from "../lib/feiertage.js";
import { FRISTEN_BUNDESLAND, FRISTEN_ZUSATZ_FEIERTAGE, ladeFeiertagsKalender } from "../lib/fristKalender.js";
import { EINGANG_HR_ADRESSE, hrAdresse } from "../lib/empfangsbestaetigung.js";

const STORAGE = process.env.STORAGE_PATH ?? "/data/storage";
const LOGO_VERZ = path.join(STORAGE, "logo");

// ── Protokoll-Layout Defaults ─────────────────────────────────────
const PROTOKOLL_DEFAULTS = {
  kopfzeile:            "Betriebsrat",
  unterzeile:           "Internes Dokumentenmanagementsystem",
  farbe:                "#1e40af",
  fusszeile:            "BR-DMS – Vertraulich",
  unterschrift_vorsitz: "Vorsitzende/r des Betriebsrats",
  unterschrift_zeuge:   "Betriebsratsmitglied (Protokollzeugin/-zeuge)",
  unterschrift_ort:     "",
  kopfzeile_layout:     "logo_links",
  fusszeile_layout:     "text_links",
} as const;

type ProtokollKey = keyof typeof PROTOKOLL_DEFAULTS;
const PROTOKOLL_KEYS = Object.keys(PROTOKOLL_DEFAULTS) as ProtokollKey[];



/** Signaturen samt Standard je Mailart (nicht „standard“ nennen: das ist hier die Standard-Absenderadresse) */
async function signaturenAntwort() {
  const { signaturen, standard } = await signaturenLaden();
  return { signaturen, signaturStandard: standard };
}

export async function einstellungenRouten(app: FastifyInstance): Promise<void> {

  // ── GET /update ───────────────────────────────────────────────────
  // Liest nur den Cache des täglichen Update-Checks – keine Anfrage nach außen pro Seitenaufruf
  app.get(
    "/update",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const hinweis = await updateHinweis().catch(() => null);
      return reply.send({ installiert: installierteVersion(), hinweis });
    }
  );

  // ── GET /aufbewahrung ─────────────────────────────────────────────
  app.get(
    "/aufbewahrung",
    // Lesen ab MITGLIED: der Bearbeiten-Dialog schlägt damit das Löschdatum nach Kategorie vor
    { preHandler: [authenticate, erfordert(Role.MITGLIED)] },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const regeln = await prisma.aufbewahrungsregel.findMany();
      const regelMap = new Map(regeln.map(r => [r.kategorie, r]));

      const ergebnis = ALLE_KATEGORIEN.map(k => {
        const r = regelMap.get(k);
        return {
          kategorie:      k,
          tage:           r?.tage           ?? STANDARD_AUFBEWAHRUNG_TAGE[k],
          rechtsgrundlage: r?.rechtsgrundlage ?? null,
          beschreibung:   r?.beschreibung   ?? null,
          istStandard:    !r,
        };
      });

      return reply.send(ergebnis);
    }
  );

  // ── PUT /aufbewahrung/:kategorie ──────────────────────────────────
  app.put<{
    Params: { kategorie: string };
    Body: { tage: number; rechtsgrundlage?: string; beschreibung?: string };
  }>(
    "/aufbewahrung/:kategorie",
    { preHandler: [authenticate, erfordert(Role.ADMIN)] },
    async (request, reply) => {
      const { kategorie } = request.params;
      const { tage, rechtsgrundlage, beschreibung } = request.body;

      if (!ALLE_KATEGORIEN.includes(kategorie as Kategorie)) {
        return reply.status(400).send({ fehler: "Unbekannte Kategorie" });
      }
      if (!Number.isInteger(tage) || tage < 1) {
        return reply.status(400).send({ fehler: "tage muss eine positive Ganzzahl sein" });
      }

      const regel = await prisma.aufbewahrungsregel.upsert({
        where:  { kategorie: kategorie as Kategorie },
        update: { tage, rechtsgrundlage: rechtsgrundlage ?? null, beschreibung: beschreibung ?? null },
        create: { kategorie: kategorie as Kategorie, tage, rechtsgrundlage: rechtsgrundlage ?? null, beschreibung: beschreibung ?? null },
      });

      return reply.send(regel);
    }
  );

  // ── GET /protokoll ────────────────────────────────────────────────
  app.get(
    "/protokoll",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const einstellungen = await prisma.systemEinstellung.findMany({
        where: { schluessel: { startsWith: "protokoll." } },
      });
      const map = new Map(einstellungen.map(e => [e.schluessel.replace("protokoll.", ""), e.wert]));

      const result: Record<string, string | null> = {};
      for (const key of PROTOKOLL_KEYS) {
        result[key] = map.get(key) ?? PROTOKOLL_DEFAULTS[key];
      }
      result.hat_logo = map.has("logo_pfad") ? "true" : "false";

      return reply.send(result);
    }
  );

  // ── PUT /protokoll ────────────────────────────────────────────────
  app.put<{ Body: Partial<Record<ProtokollKey, string>> }>(
    "/protokoll",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request, reply) => {
      const body = request.body;

      if (body.farbe && !/^#[0-9a-fA-F]{6}$/.test(body.farbe)) {
        return reply.status(400).send({ fehler: "Ungültige Farbe (Hex-Format: #rrggbb)" });
      }

      for (const key of PROTOKOLL_KEYS) {
        if (body[key] !== undefined) {
          await prisma.systemEinstellung.upsert({
            where:  { schluessel: `protokoll.${key}` },
            update: { wert: body[key] as string },
            create: { schluessel: `protokoll.${key}`, wert: body[key] as string },
          });
        }
      }

      return reply.send({ ok: true });
    }
  );

  // ── POST /protokoll/logo ──────────────────────────────────────────
  app.post(
    "/protokoll/logo",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request, reply) => {
      const data = await request.file();
      if (!data) return reply.status(400).send({ fehler: "Keine Datei" });

      const erlaubt: Record<string, string> = {
        "image/png":  "png",
        "image/jpeg": "jpg",
        "image/jpg":  "jpg",
      };
      const ext = erlaubt[data.mimetype];
      if (!ext) return reply.status(400).send({ fehler: "Nur PNG oder JPG erlaubt" });

      const chunks: Buffer[] = [];
      for await (const chunk of data.file) chunks.push(chunk);
      const buffer = Buffer.concat(chunks);

      if (buffer.length > 2 * 1024 * 1024) {
        return reply.status(400).send({ fehler: "Logo darf max. 2 MB groß sein" });
      }

      await fs.mkdir(LOGO_VERZ, { recursive: true });

      // altes Logo löschen
      const alt = await prisma.systemEinstellung.findUnique({ where: { schluessel: "protokoll.logo_pfad" } });
      if (alt?.wert) await fs.unlink(alt.wert).catch(() => {});

      const dateiPfad = path.join(LOGO_VERZ, `logo.${ext}`);
      await fs.writeFile(dateiPfad, buffer);

      await prisma.systemEinstellung.upsert({
        where:  { schluessel: "protokoll.logo_pfad" },
        update: { wert: dateiPfad },
        create: { schluessel: "protokoll.logo_pfad", wert: dateiPfad },
      });

      return reply.send({ ok: true });
    }
  );

  // ── DELETE /protokoll/logo ────────────────────────────────────────
  app.delete(
    "/protokoll/logo",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (_request, reply) => {
      const einstellung = await prisma.systemEinstellung.findUnique({
        where: { schluessel: "protokoll.logo_pfad" },
      });
      if (einstellung?.wert) await fs.unlink(einstellung.wert).catch(() => {});
      await prisma.systemEinstellung.deleteMany({ where: { schluessel: "protokoll.logo_pfad" } });
      return reply.send({ ok: true });
    }
  );

  // ── GET /protokoll/logo ───────────────────────────────────────────
  app.get(
    "/protokoll/logo",
    {},
    async (_request, reply) => {
      const einstellung = await prisma.systemEinstellung.findUnique({
        where: { schluessel: "protokoll.logo_pfad" },
      });
      if (!einstellung?.wert) return reply.status(404).send({ fehler: "Kein Logo hinterlegt" });

      try {
        const buffer   = await fs.readFile(einstellung.wert);
        const mimeType = einstellung.wert.endsWith(".png") ? "image/png" : "image/jpeg";
        return reply.header("Content-Type", mimeType).send(buffer);
      } catch {
        return reply.status(404).send({ fehler: "Logo-Datei nicht gefunden" });
      }
    }
  );

  // ── Design-Einstellungen ────────────────────────────────────────────
  const DESIGN_DEFAULTS = {
    sidebar_farbe:   "#222327",
    akzent_farbe:    "#222327",
    text_farbe:      "#222327",
    hintergrund:     "#f3f3f4",
    schrift_groesse: "16",
    dark_mode:       "auto",
  } as const;

  type DesignKey = keyof typeof DESIGN_DEFAULTS;
  const DESIGN_KEYS = Object.keys(DESIGN_DEFAULTS) as DesignKey[];

  // Bewusst ohne Login: enthält nur Farben/Schriftgröße und wird schon auf
  // Login- und Kummerkasten-Seite gebraucht, damit dort dasselbe Design gilt.
  app.get(
    "/design",
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const einstellungen = await prisma.systemEinstellung.findMany({
        where: { schluessel: { startsWith: "design." } },
      });
      const map = new Map(einstellungen.map(e => [e.schluessel.replace("design.", ""), e.wert]));

      const result: Record<string, string> = {};
      for (const key of DESIGN_KEYS) {
        result[key] = map.get(key) ?? DESIGN_DEFAULTS[key];
      }
      return reply.send(result);
    }
  );

  app.put<{ Body: Partial<Record<DesignKey, string>> }>(
    "/design",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request, reply) => {
      const body = request.body;

      if (body.sidebar_farbe && !/^#[0-9a-fA-F]{6}$/.test(body.sidebar_farbe)) {
        return reply.status(400).send({ fehler: "Ungültige Sidebar-Farbe (Hex: #rrggbb)" });
      }
      if (body.akzent_farbe && !/^#[0-9a-fA-F]{6}$/.test(body.akzent_farbe)) {
        return reply.status(400).send({ fehler: "Ungültige Akzent-Farbe (Hex: #rrggbb)" });
      }
      if (body.text_farbe && !/^#[0-9a-fA-F]{6}$/.test(body.text_farbe)) {
        return reply.status(400).send({ fehler: "Ungültige Text-Farbe (Hex: #rrggbb)" });
      }
      if (body.hintergrund && !/^#[0-9a-fA-F]{6}$/.test(body.hintergrund)) {
        return reply.status(400).send({ fehler: "Ungültige Hintergrund-Farbe (Hex: #rrggbb)" });
      }
      if (body.schrift_groesse) {
        const s = parseInt(body.schrift_groesse, 10);
        if (!Number.isInteger(s) || s < 12 || s > 24) {
          return reply.status(400).send({ fehler: "schrift_groesse muss zwischen 12 und 24 liegen" });
        }
      }
      if (body.dark_mode && !["auto", "light", "dark"].includes(body.dark_mode)) {
        return reply.status(400).send({ fehler: "dark_mode muss auto, light oder dark sein" });
      }

      for (const key of DESIGN_KEYS) {
        if (body[key] !== undefined) {
          await prisma.systemEinstellung.upsert({
            where:  { schluessel: `design.${key}` },
            update: { wert: body[key] as string },
            create: { schluessel: `design.${key}`, wert: body[key] as string },
          });
        }
      }

      return reply.send({ ok: true });
    }
  );

  // ── Sicherheit: automatisches Abmelden bei Inaktivität ─────────────
  // 0 = deaktiviert. GET ist für alle eingeloggten Benutzer (der Client
  // braucht den Wert, um den Inaktivitäts-Timer zu stellen), PUT nur ADMIN.
  const SICHERHEIT_DEFAULT_MINUTEN = 30;

  app.get(
    "/sicherheit",
    { preHandler: [authenticate] },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const einstellung = await prisma.systemEinstellung.findUnique({
        where: { schluessel: "sicherheit.inaktivitaet_minuten" },
      });
      const inaktivitaetMinuten = einstellung ? parseInt(einstellung.wert, 10) : SICHERHEIT_DEFAULT_MINUTEN;
      return reply.send({ inaktivitaetMinuten });
    }
  );

  app.put<{ Body: { inaktivitaetMinuten: number } }>(
    "/sicherheit",
    { preHandler: [authenticate, erfordert(Role.ADMIN)] },
    async (request, reply) => {
      const { inaktivitaetMinuten } = request.body;
      if (!Number.isInteger(inaktivitaetMinuten) || inaktivitaetMinuten < 0 || inaktivitaetMinuten > 480) {
        return reply.status(400).send({ fehler: "inaktivitaetMinuten muss zwischen 0 (deaktiviert) und 480 liegen" });
      }

      await prisma.systemEinstellung.upsert({
        where:  { schluessel: "sicherheit.inaktivitaet_minuten" },
        update: { wert: String(inaktivitaetMinuten) },
        create: { schluessel: "sicherheit.inaktivitaet_minuten", wert: String(inaktivitaetMinuten) },
      });

      return reply.send({ ok: true, inaktivitaetMinuten });
    }
  );

  // ── Zwei-Faktor-Anmeldung (siehe lib/zweiFaktor.ts) ────────────────
  // Lesen alle (Login-Hinweise, „Mein Konto“), ändern nur ADMIN – wie das Inaktivitäts-Timeout.
  app.get(
    "/zwei-faktor",
    { preHandler: [authenticate] },
    async (_request, reply) => reply.send(await zweiFaktorRichtlinie())
  );

  app.put<{ Body: { modus: string; pflichtRollen: string[] } }>(
    "/zwei-faktor",
    {
      preValidation: [authenticate, erfordert(Role.ADMIN)],
      schema: {
        body: {
          type: "object", required: ["modus", "pflichtRollen"],
          properties: {
            modus:         { type: "string", enum: ["aus", "freiwillig"] },
            pflichtRollen: { type: "array", items: { type: "string", enum: Object.values(Role) }, uniqueItems: true },
          },
        },
      },
    },
    async (request, reply) => {
      const { modus, pflichtRollen } = request.body;
      for (const [schluessel, wert] of [[ZWEI_FAKTOR_MODUS, modus], [ZWEI_FAKTOR_PFLICHT, JSON.stringify(pflichtRollen)]]) {
        await prisma.systemEinstellung.upsert({ where: { schluessel }, update: { wert }, create: { schluessel, wert } });
      }
      await prisma.auditLog.create({
        data: { benutzerId: request.benutzer.sub, aktion: AuditAktion.EINSTELLUNG_GEAENDERT, ip: request.ip, details: { zweiFaktor: { modus, pflichtRollen } } },
      });
      return reply.send(await zweiFaktorRichtlinie());
    }
  );

  // ── RADIUS als dritter Zweit-Faktor (Firmen-Token, siehe lib/radiusZweiFaktor.ts) ──
  // Lesen alle (Login-Hinweise, „Mein Konto“), ändern nur ADMIN – wie bei /zwei-faktor.
  // Das Secret kommt nie zurück, nur ob eins hinterlegt ist.
  app.get(
    "/radius",
    { preHandler: [authenticate] },
    async (_request, reply) => reply.send(await radiusKonfiguration())
  );

  app.put<{ Body: { aktiv: boolean; host: string; port: number; secret?: string } }>(
    "/radius",
    {
      preValidation: [authenticate, erfordert(Role.ADMIN)],
      schema: {
        body: {
          type: "object", required: ["aktiv", "host", "port"],
          properties: {
            aktiv:  { type: "boolean" },
            host:   { type: "string", maxLength: 255 },
            port:   { type: "integer", minimum: 1, maximum: 65535 },
            secret: { type: "string", maxLength: 255 }, // fehlt = bestehendes Secret behalten
          },
        },
      },
    },
    async (request, reply) => {
      const { aktiv, host, port, secret } = request.body;
      const host_ = host.trim();
      if (aktiv && !host_) return reply.status(400).send({ fehler: "Ohne Serveradresse kann RADIUS nicht eingeschaltet werden" });
      if (aktiv && !secret?.trim() && !(await radiusKonfiguration()).secretGesetzt) {
        return reply.status(400).send({ fehler: "Ohne Shared Secret kann RADIUS nicht eingeschaltet werden" });
      }

      const eintraege: [string, string][] = [[RADIUS_AKTIV, aktiv ? "ja" : "nein"], [RADIUS_HOST, host_], [RADIUS_PORT, String(port)]];
      if (secret?.trim()) eintraege.push([RADIUS_SECRET, radiusSecretVerschluesseln(secret.trim())]);
      for (const [schluessel, wert] of eintraege) {
        await prisma.systemEinstellung.upsert({ where: { schluessel }, update: { wert }, create: { schluessel, wert } });
      }
      await prisma.auditLog.create({
        data: { benutzerId: request.benutzer.sub, aktion: AuditAktion.EINSTELLUNG_GEAENDERT, ip: request.ip, details: { radius: { aktiv, host: host_, port, secretGeaendert: !!secret?.trim() } } },
      });
      return reply.send(await radiusKonfiguration());
    }
  );

  // ── Gehaltstabelle nur mit zweitem Faktor (siehe lib/gehaltstabelleZugriff.ts) ──
  // Lesen alle (Gehaltstabellen-Seite muss wissen, ob sie warnen soll), ändern
  // Vorsitz/Stellvertretung/Admin – anders als die allgemeine 2FA-Pflicht oben,
  // die nur der Admin einstellt, weil es hier um eine einzelne Fachseite geht.
  app.get(
    "/gehaltstabelle-zweiter-faktor",
    { preHandler: [authenticate] },
    async (_request, reply) => reply.send({ aktiv: await gehaltstabelleBrauchtZweitenFaktor() })
  );

  app.put<{ Body: { aktiv: boolean } }>(
    "/gehaltstabelle-zweiter-faktor",
    {
      preValidation: [authenticate, erfordert(Role.VORSITZ)],
      schema: { body: { type: "object", required: ["aktiv"], properties: { aktiv: { type: "boolean" } } } },
    },
    async (request, reply) => {
      const { aktiv } = request.body;
      await prisma.systemEinstellung.upsert({
        where:  { schluessel: GEHALTSTABELLE_ZWEITER_FAKTOR },
        update: { wert: String(aktiv) },
        create: { schluessel: GEHALTSTABELLE_ZWEITER_FAKTOR, wert: String(aktiv) },
      });
      await prisma.auditLog.create({
        data: {
          benutzerId: request.benutzer.sub,
          aktion:     AuditAktion.EINSTELLUNG_GEAENDERT,
          ip:         request.ip,
          userAgent:  request.headers["user-agent"] ?? null,
          details:    { einstellung: GEHALTSTABELLE_ZWEITER_FAKTOR, wert: aktiv },
        },
      });
      return reply.send({ aktiv });
    }
  );

  // ── Inhaltszugriff des Admins (siehe lib/adminZugriff.ts) ─────────
  // Lesen darf jeder (der Admin soll sehen, wie er eingestellt ist),
  // ändern nur Vorsitz und Stellvertretung – ausdrücklich nicht der Admin.
  app.get(
    "/admin-zugriff",
    { preHandler: [authenticate] },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      return reply.send({ inhaltszugriff: await adminHatInhaltszugriff() });
    }
  );

  app.put<{ Body: { inhaltszugriff: boolean } }>(
    "/admin-zugriff",
    { preHandler: [authenticate] },
    async (request, reply) => {
      const { rolle } = request.benutzer;
      if (rolle !== Role.VORSITZ && rolle !== Role.STELLVERTRETER) {
        return reply.status(403).send({ fehler: "Nur Vorsitz und Stellvertretung können den Zugriff des Admins festlegen" });
      }
      const { inhaltszugriff } = request.body;
      if (typeof inhaltszugriff !== "boolean") {
        return reply.status(400).send({ fehler: "inhaltszugriff muss true oder false sein" });
      }

      await prisma.systemEinstellung.upsert({
        where:  { schluessel: ADMIN_INHALTSZUGRIFF },
        update: { wert: String(inhaltszugriff) },
        create: { schluessel: ADMIN_INHALTSZUGRIFF, wert: String(inhaltszugriff) },
      });
      await prisma.auditLog.create({
        data: {
          benutzerId: request.benutzer.sub,
          aktion:     AuditAktion.EINSTELLUNG_GEAENDERT,
          ip:         request.ip,
          userAgent:  request.headers["user-agent"] ?? null,
          details:    { einstellung: ADMIN_INHALTSZUGRIFF, wert: inhaltszugriff },
        },
      });

      return reply.send({ inhaltszugriff });
    }
  );

  // ── Mail-Absender (lib/mailer.ts → absender()) ──────────────────────
  app.get(
    "/mail",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const e = await prisma.systemEinstellung.findMany({
        where: { schluessel: { in: [MAIL_ABSENDER_NAME, MAIL_ABSENDER_ADRESSE] } },
      });
      const wert = (k: string) => e.find(x => x.schluessel === k)?.wert ?? "";
      return reply.send({
        absenderName:    wert(MAIL_ABSENDER_NAME),
        absenderAdresse: wert(MAIL_ABSENDER_ADRESSE),
        ...(await signaturenAntwort()),
        standard:        process.env.SMTP_FROM || "",   // gilt, solange keine Adresse eingetragen ist
        smtpAktiv:       !!process.env.SMTP_HOST,
        einladungDetail: await einladungDetailStandard(),
      });
    }
  );

  app.put<{ Body: { absenderName?: string; absenderAdresse?: string; signaturen?: unknown; signaturStandard?: unknown; einladungDetail?: string } }>(
    "/mail",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request, reply) => {
      const name    = (request.body.absenderName ?? "").trim();
      const adresse = (request.body.absenderAdresse ?? "").trim().toLowerCase();
      if (adresse && !istEmailAdresse(adresse)) {
        return reply.status(400).send({ fehler: "Ungültige Absenderadresse" });
      }
      const { einladungDetail } = request.body;
      if (einladungDetail !== undefined && !istEinladungDetail(einladungDetail)) {
        return reply.status(400).send({ fehler: "Unbekannte Detailstufe für die Einladungsmail" });
      }
      // Signaturen nur setzen, wenn mitgeschickt
      let signaturDaten: ReturnType<typeof signaturenPruefen> | null = null;
      if (request.body.signaturen !== undefined) {
        try { signaturDaten = signaturenPruefen(request.body.signaturen, request.body.signaturStandard); }
        catch (err) { return reply.status(400).send({ fehler: err instanceof Error ? err.message : "Ungültige Signaturen" }); }
      }
      for (const [schluessel, wert] of [[MAIL_ABSENDER_NAME, name], [MAIL_ABSENDER_ADRESSE, adresse]] as const) {
        await prisma.systemEinstellung.upsert({ where: { schluessel }, update: { wert }, create: { schluessel, wert } });
      }
      // Nur setzen, wenn mitgeschickt – ältere Formulare kennen das Feld nicht
      if (einladungDetail !== undefined) {
        await prisma.systemEinstellung.upsert({ where: { schluessel: EINLADUNG_DETAIL }, update: { wert: einladungDetail }, create: { schluessel: EINLADUNG_DETAIL, wert: einladungDetail } });
      }
      if (signaturDaten) await signaturenSpeichern(signaturDaten.signaturen, signaturDaten.standard);
      return reply.send({ absenderName: name, absenderAdresse: adresse, ...(await signaturenAntwort()), einladungDetail: await einladungDetailStandard() });
    }
  );

  // ── Standard-Einwahllinks für Videositzungen ───────────────────────
  // Sitzungslink: Vorbelegung, wenn eine Sitzung auf Zuschaltung/Video gestellt wird (nur wenn die
  // Geschäftsordnung es erlaubt). Gästelink: eigener Raum für Gäste, nie der Sitzungslink.
  app.get(
    "/video",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (_request: FastifyRequest, reply: FastifyReply) =>
      reply.send({ ...(await videoLinks()), goErlaubt: (await videoRegeln()).erlaubt }),
  );

  app.put<{ Body: { sitzungLink?: string; gaesteLink?: string } }>(
    "/video",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request, reply) => {
      const neu = { [VIDEO_STANDARD_LINK]: (request.body?.sitzungLink ?? "").trim(), [VIDEO_GAESTE_LINK]: (request.body?.gaesteLink ?? "").trim() };
      for (const wert of Object.values(neu)) {
        if (wert && !istEinwahlLink(wert)) return reply.status(400).send({ fehler: "Der Einwahllink muss mit http:// oder https:// beginnen" });
      }
      if (neu[VIDEO_STANDARD_LINK] && neu[VIDEO_STANDARD_LINK] === neu[VIDEO_GAESTE_LINK]) {
        return reply.status(400).send({ fehler: "Der Gästelink muss ein anderer Raum sein als der Sitzungslink, sonst hören Gäste die ganze Sitzung mit" });
      }
      for (const [schluessel, wert] of Object.entries(neu)) {
        await prisma.systemEinstellung.upsert({ where: { schluessel }, update: { wert }, create: { schluessel, wert } });
      }
      return reply.send({ ...(await videoLinks()), goErlaubt: (await videoRegeln()).erlaubt });
    },
  );

  // Für die Versanddialoge (Einladung, Gäste, Empfangsbestätigung): Signaturen zur Auswahl
  app.get(
    "/signaturen",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (_request: FastifyRequest, reply: FastifyReply) => reply.send(await signaturenAntwort()),
  );

  // ── GET /backups – Übersicht der backup.sh-Sicherungen (nur lesend) ─
  // backup.sh legt je Lauf ein Paar db_<ts>.sql.gz + storage_<ts>.tar.gz an, mit BACKUP_KEY jeweils mit Endung .enc.
  app.get(
    "/backups",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const { pfadLesbar, saetze } = await ermittleBackupSaetze();
      return reply.send({
        pfadLesbar,
        anzahl: saetze.length,
        saetze: saetze.map(s => ({ ...s, zeitpunkt: s.zeitpunkt.toISOString() })),
      });
    }
  );

  // ── POST /backup-status-testen – Wochen-Status-Mail sofort auslösen ─
  app.post(
    "/backup-status-testen",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const ergebnis = await new BackupWorker().run();
      return reply.send(ergebnis);
    }
  );

  // ── Wahlquote: Minderheitengeschlecht + Mindestsitze (§15 Abs. 2 BetrVG) ──
  // Basis für den automatischen Ersatzmitglieder-Nachrück-Vorschlag (siehe
  // lib/ersatzVorschlag.ts). Werte kommen 1:1 aus dem Wahlprotokoll der
  // letzten BR-Wahl – keine Berechnung hier. null/0 = nicht konfiguriert,
  // dann wird beim Nachrücken keine Quote geprüft.
  app.get(
    "/wahlquote",
    { preHandler: [authenticate, erfordert(Role.MITGLIED)] },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const einstellungen = await prisma.systemEinstellung.findMany({
        where: { schluessel: { in: ["wahl.minderheitengeschlecht", "wahl.mindestsitze_minderheit"] } },
      });
      const map = new Map(einstellungen.map(e => [e.schluessel, e.wert]));

      const geschlechtWert = map.get("wahl.minderheitengeschlecht");
      const mindestsitzeMinderheit = parseInt(map.get("wahl.mindestsitze_minderheit") ?? "0", 10);

      return reply.send({
        minderheitengeschlecht: (geschlechtWert || null) as Geschlecht | null,
        mindestsitzeMinderheit: Number.isNaN(mindestsitzeMinderheit) ? 0 : mindestsitzeMinderheit,
      });
    }
  );

  app.put<{ Body: { minderheitengeschlecht: Geschlecht | null; mindestsitzeMinderheit: number } }>(
    "/wahlquote",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request, reply) => {
      const { minderheitengeschlecht, mindestsitzeMinderheit } = request.body;

      if (minderheitengeschlecht !== null && !Object.values(Geschlecht).includes(minderheitengeschlecht)) {
        return reply.status(400).send({ fehler: "Ungültiges Geschlecht" });
      }
      if (!Number.isInteger(mindestsitzeMinderheit) || mindestsitzeMinderheit < 0) {
        return reply.status(400).send({ fehler: "mindestsitzeMinderheit muss eine Ganzzahl >= 0 sein" });
      }

      await prisma.systemEinstellung.upsert({
        where:  { schluessel: "wahl.minderheitengeschlecht" },
        update: { wert: minderheitengeschlecht ?? "" },
        create: { schluessel: "wahl.minderheitengeschlecht", wert: minderheitengeschlecht ?? "" },
      });
      await prisma.systemEinstellung.upsert({
        where:  { schluessel: "wahl.mindestsitze_minderheit" },
        update: { wert: String(mindestsitzeMinderheit) },
        create: { schluessel: "wahl.mindestsitze_minderheit", wert: String(mindestsitzeMinderheit) },
      });

      return reply.send({ ok: true, minderheitengeschlecht, mindestsitzeMinderheit });
    }
  );

  // ── Fristen-Erinnerungsmail: täglich 7 Uhr an Vorsitz/Stellvertretung ──
  // Schaltet nur den automatischen Cron-Lauf ab (workers/fristen.worker.ts); der
  // "Jetzt testen"-Knopf funktioniert bewusst weiterhin, auch wenn hier deaktiviert.
  app.get(
    "/fristen-erinnerung",
    { preHandler: [authenticate, erfordert(Role.MITGLIED)] },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const einstellung = await prisma.systemEinstellung.findUnique({
        where: { schluessel: "fristen.erinnerungsmail_aktiv" },
      });
      return reply.send({ aktiv: einstellung?.wert !== "false" });
    }
  );

  app.put<{ Body: { aktiv: boolean } }>(
    "/fristen-erinnerung",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request, reply) => {
      const { aktiv } = request.body;
      await prisma.systemEinstellung.upsert({
        where:  { schluessel: "fristen.erinnerungsmail_aktiv" },
        update: { wert: aktiv ? "true" : "false" },
        create: { schluessel: "fristen.erinnerungsmail_aktiv", wert: aktiv ? "true" : "false" },
      });
      return reply.send({ ok: true, aktiv });
    }
  );

  // ── Empfänger der Empfangsbestätigung (lib/empfangsbestaetigung.ts) ──
  // Die Meldungen über neue Eingänge stellt jede Person unter "Mein Konto" ein (lib/eingangMeldung.ts)
  app.get(
    "/eingang-mails",
    { preHandler: [authenticate, erfordert(Role.MITGLIED)] },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      return reply.send({
        hrAdresse:  await hrAdresse(),
        smtpAktiv:  !!process.env.SMTP_HOST,
      });
    }
  );

  app.put<{ Body: { hrAdresse?: string } }>(
    "/eingang-mails",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request, reply) => {
      const body = request.body ?? {};
      if (typeof body.hrAdresse === "string") {
        const adresse = body.hrAdresse.trim().toLowerCase();
        if (adresse && !istEmailAdresse(adresse)) return reply.status(400).send({ fehler: "Ungültige HR-Adresse" });
        await prisma.systemEinstellung.upsert({
          where:  { schluessel: EINGANG_HR_ADRESSE },
          update: { wert: adresse },
          create: { schluessel: EINGANG_HR_ADRESSE, wert: adresse },
        });
      }
      return reply.send({ hrAdresse: await hrAdresse() });
    }
  );

  // ── Löschfrist abgeschlossener Themenakten (lib/themenakte.ts, Lösch-Worker 02:00) ──
  const themenLoeschfrist = async () => {
    const e = await prisma.systemEinstellung.findUnique({ where: { schluessel: THEMEN_LOESCHFRIST_JAHRE } });
    const n = e ? Number(e.wert) : THEMEN_LOESCHFRIST_STANDARD;
    return Number.isInteger(n) && n >= 0 ? n : THEMEN_LOESCHFRIST_STANDARD;
  };

  app.get(
    "/themen-loeschfrist",
    { preHandler: [authenticate, erfordert(Role.MITGLIED)] },
    async (_request: FastifyRequest, reply: FastifyReply) => reply.send({ jahre: await themenLoeschfrist() })
  );

  app.put<{ Body: { jahre: number } }>(
    "/themen-loeschfrist",
    {
      preValidation: [authenticate, erfordert(Role.VORSITZ)],
      schema: { body: { type: "object", required: ["jahre"], properties: { jahre: { type: "integer", minimum: 0, maximum: 30 } } } },
    },
    async (request, reply) => {
      await prisma.systemEinstellung.upsert({
        where:  { schluessel: THEMEN_LOESCHFRIST_JAHRE },
        update: { wert: String(request.body.jahre) },
        create: { schluessel: THEMEN_LOESCHFRIST_JAHRE, wert: String(request.body.jahre) },
      });
      return reply.send({ jahre: await themenLoeschfrist() });
    }
  );

  // ── Löschfrist des Audit-Logs (lib/auditRetention.ts, Lösch-Worker 02:00) ──
  // Nur VORSITZ (nicht schon MITGLIED wie bei der Themenakten-Frist): das Audit-Log
  // selbst ist ebenfalls VORSITZ vorbehalten (siehe routes/audit.ts).
  const auditLoeschfrist = async () => {
    const e = await prisma.systemEinstellung.findUnique({ where: { schluessel: AUDIT_LOESCHFRIST_JAHRE } });
    const n = e ? Number(e.wert) : AUDIT_LOESCHFRIST_STANDARD;
    return Number.isInteger(n) && n >= 0 ? n : AUDIT_LOESCHFRIST_STANDARD;
  };

  app.get(
    "/audit-loeschfrist",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (_request: FastifyRequest, reply: FastifyReply) => reply.send({ jahre: await auditLoeschfrist() })
  );

  app.put<{ Body: { jahre: number } }>(
    "/audit-loeschfrist",
    {
      preValidation: [authenticate, erfordert(Role.VORSITZ)],
      schema: { body: { type: "object", required: ["jahre"], properties: { jahre: { type: "integer", minimum: 0, maximum: 30 } } } },
    },
    async (request, reply) => {
      await prisma.systemEinstellung.upsert({
        where:  { schluessel: AUDIT_LOESCHFRIST_JAHRE },
        update: { wert: String(request.body.jahre) },
        create: { schluessel: AUDIT_LOESCHFRIST_JAHRE, wert: String(request.body.jahre) },
      });
      return reply.send({ jahre: await auditLoeschfrist() });
    }
  );

  // ── Feiertage für die Fristberechnung (§ 193 BGB, lib/fristRechner.ts) ──
  // Ohne Bundesland zählen nur bundesweite Feiertage – Fristen enden dann
  // schlimmstenfalls einen Tag zu früh, nie zu spät.
  app.get(
    "/feiertage",
    { preHandler: [authenticate, erfordert(Role.MITGLIED)] },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const kalender = await ladeFeiertagsKalender();
      const jahr = new Date().getFullYear();
      return reply.send({
        bundesland:      kalender.bundesland,
        zusatz:          kalender.zusatz ?? [],
        bundeslaender:   BUNDESLAENDER,
        zusatzFeiertage: ZUSATZ_FEIERTAGE,
        // Vorschau für die Einstellungsseite: dieses und nächstes Jahr
        vorschau: [
          ...feiertage(jahr, kalender.bundesland, kalender.zusatz),
          ...feiertage(jahr + 1, kalender.bundesland, kalender.zusatz),
        ],
      });
    }
  );

  app.put<{ Body: { bundesland?: string | null; zusatz?: string[] } }>(
    "/feiertage",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (request, reply) => {
      const land = request.body.bundesland ?? "";
      if (land && !istBundesland(land)) return reply.status(400).send({ fehler: "Unbekanntes Bundesland" });
      const zusatz = request.body.zusatz ?? [];
      if (!Array.isArray(zusatz) || !zusatz.every(istZusatzFeiertag)) {
        return reply.status(400).send({ fehler: "Unbekannter Zusatzfeiertag" });
      }
      for (const [schluessel, wert] of [[FRISTEN_BUNDESLAND, land], [FRISTEN_ZUSATZ_FEIERTAGE, zusatz.join(",")]] as const) {
        await prisma.systemEinstellung.upsert({ where: { schluessel }, update: { wert }, create: { schluessel, wert } });
      }
      await prisma.auditLog.create({
        data: {
          benutzerId: request.benutzer.sub,
          aktion:     AuditAktion.EINSTELLUNG_GEAENDERT,
          ip:         request.ip,
          userAgent:  request.headers["user-agent"] ?? null,
          details:    { einstellung: FRISTEN_BUNDESLAND, wert: land || null, zusatz },
        },
      });
      return reply.send({ bundesland: land || null, zusatz });
    }
  );

  // ── GET /system ───────────────────────────────────────────────────
  app.get(
    "/system",
    { preHandler: [authenticate, erfordert(Role.VORSITZ)] },
    async (_request, reply) => {
      return reply.send({
        watchFolderPfad:  process.env.WATCH_INBOX_PATH || process.env.WATCH_FOLDER || "/data/watch_inbox",
        watchFolderAktiv: process.env.WATCH_FOLDER_ENABLED === "true",
      });
    }
  );

  // ── Module (Admin-Ein/Ausschalter) ─────────────────────────────────
  // Steuert, ob optionale Module (Personalverwaltung, Betriebsvereinbarungen,
  // Wissensarchiv, Ressourcen, Themensammlung) in der Oberfläche sichtbar sind.
  // Gedacht für Installationen bei anderen Betriebsräten, die nicht alle Module wollen.
  const MODULE_DEFAULTS = {
    personalverwaltung:     "true",
    betriebsvereinbarungen: "true",
    wissensarchiv:          "true",
    ressourcen:             "true",
    themensammlung:         "true",
    gremien:                "true",
    kosten:                 "true",
  } as const;

  type ModuleKey = keyof typeof MODULE_DEFAULTS;
  const MODULE_KEYS = Object.keys(MODULE_DEFAULTS) as ModuleKey[];

  // GET ist bewusst nur "authenticate" (nicht VORSITZ+), da jeder eingeloggte
  // Benutzer wissen muss, welche Module in der Sidebar erscheinen sollen.
  app.get(
    "/module",
    { preHandler: [authenticate] },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const einstellungen = await prisma.systemEinstellung.findMany({
        where: { schluessel: { startsWith: "module." } },
      });
      const map = new Map(einstellungen.map(e => [e.schluessel.replace("module.", ""), e.wert]));

      const result: Record<string, boolean> = {};
      for (const key of MODULE_KEYS) {
        result[key] = (map.get(key) ?? MODULE_DEFAULTS[key]) === "true";
      }
      return reply.send(result);
    }
  );

  app.put<{ Body: Partial<Record<ModuleKey, boolean>> }>(
    "/module",
    { preHandler: [authenticate, erfordert(Role.ADMIN)] },
    async (request, reply) => {
      const body = request.body;

      for (const key of MODULE_KEYS) {
        if (body[key] !== undefined) {
          await prisma.systemEinstellung.upsert({
            where:  { schluessel: `module.${key}` },
            update: { wert: body[key] ? "true" : "false" },
            create: { schluessel: `module.${key}`, wert: body[key] ? "true" : "false" },
          });
        }
      }

      return reply.send({ ok: true });
    }
  );
}
