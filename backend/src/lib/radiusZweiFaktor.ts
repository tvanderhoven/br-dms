/**
 * RADIUS-Zwei-Faktor-Anmeldung (PAP, RFC 2865) – dritte, gleichrangige Alternative
 * zur Authenticator-App und zum Sicherheitsschlüssel für Betriebe, die ihre
 * Beschäftigten schon über einen RADIUS-Server mit zeitbasierten Firmen-Token
 * ausstatten (z. B. WatchGuard AuthPoint). BR-DMS speichert dafür kein eigenes
 * Geheimnis – der Code wird live beim konfigurierten Server geprüft, BR-DMS ist
 * nur RADIUS-Client.
 *
 * Bewusst ohne eigene RADIUS-Bibliothek: Das Protokoll ist ein einzelnes UDP-Paket
 * mit PAP-verschlüsseltem Passwort und eine Antwort, deren Echtheit über denselben
 * MD5-Mechanismus geprüft wird – beides node:crypto, beides fester Teil des
 * RADIUS-Protokolls (RFC 2865), keine eigene Krypto-Entscheidung.
 *
 * Konfiguration unter Einstellungen → Sicherheit (nur Admin):
 *   sicherheit.radius_aktiv   – "ja"/"nein", globaler Schalter
 *   sicherheit.radius_host    – Hostname/IP des RADIUS-Servers
 *   sicherheit.radius_port    – UDP-Port, Standard 1812
 *   sicherheit.radius_secret  – Shared Secret, verschlüsselt abgelegt (ENCRYPTION_KEY)
 *
 * Je Person wird es einmalig unter „Mein Konto“ mit einem echten Code bestätigt
 * (Feld radiusAktiv am Benutzer) – erst dann zählt es als eingerichteter Faktor.
 * So verlässt sich niemand auf einen Server, der in Wahrheit nicht erreichbar ist.
 */

import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from "node:crypto";
import dgram from "node:dgram";
import prisma from "./prisma.js";

export const RADIUS_AKTIV  = "sicherheit.radius_aktiv";
export const RADIUS_HOST   = "sicherheit.radius_host";
export const RADIUS_PORT   = "sicherheit.radius_port";
export const RADIUS_SECRET = "sicherheit.radius_secret";

const STANDARD_PORT = 1812;
const TIMEOUT_MS = 4000;

export interface RadiusKonfiguration {
  aktiv: boolean;
  host:  string | null;
  port:  number;
  secretGesetzt: boolean; // das Secret selbst wird nie nach außen gegeben
}

/** Öffentliche Sicht auf die Konfiguration (GET /einstellungen/radius) – ohne Secret */
export async function radiusKonfiguration(): Promise<RadiusKonfiguration> {
  const e = await prisma.systemEinstellung.findMany({
    where: { schluessel: { in: [RADIUS_AKTIV, RADIUS_HOST, RADIUS_PORT, RADIUS_SECRET] } },
  });
  const wert = (k: string) => e.find(x => x.schluessel === k)?.wert ?? null;
  return {
    aktiv:         wert(RADIUS_AKTIV) === "ja",
    host:          wert(RADIUS_HOST),
    port:          Number(wert(RADIUS_PORT)) || STANDARD_PORT,
    secretGesetzt: !!wert(RADIUS_SECRET),
  };
}

/** Ist RADIUS vollständig eingerichtet und eingeschaltet – als Faktor überhaupt nutzbar? */
export async function radiusBereit(): Promise<boolean> {
  const k = await radiusKonfiguration();
  return k.aktiv && !!k.host && k.secretGesetzt;
}

// ── Secret verschlüsselt speichern (AES-256-GCM, Schlüssel aus ENCRYPTION_KEY) ──
// Anders als in lib/zweiFaktor.ts (dort je Benutzer) ist das hier ein einziges,
// installationsweites Secret – fester Kontext-String statt Benutzer-ID.

function schluessel(): Buffer {
  const master = Buffer.from(process.env.ENCRYPTION_KEY ?? "", "hex");
  if (master.length !== 32) throw new Error("ENCRYPTION_KEY fehlt oder hat nicht 64 Hex-Zeichen");
  return scryptSync(master, "radius-zwei-faktor-secret", 32, { N: 2048, r: 8, p: 1 });
}

export function radiusSecretVerschluesseln(secret: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", schluessel(), iv);
  const daten = Buffer.concat([c.update(secret, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), daten].map(b => b.toString("base64")).join(".");
}

function radiusSecretEntschluesseln(gespeichert: string): string {
  const [iv, tag, daten] = gespeichert.split(".").map(t => Buffer.from(t, "base64"));
  const d = createDecipheriv("aes-256-gcm", schluessel(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(daten), d.final()]).toString("utf8");
}

async function geheimSecret(): Promise<string | null> {
  const e = await prisma.systemEinstellung.findUnique({ where: { schluessel: RADIUS_SECRET } });
  if (!e?.wert) return null;
  return radiusSecretEntschluesseln(e.wert);
}

/** Teil der E-Mail vor dem "@" – so meldet sich die Person auch am RADIUS-Server an */
export function radiusBenutzername(email: string): string {
  return email.split("@")[0].toLowerCase();
}

// ── RADIUS Access-Request (RFC 2865), PAP ──────────────────────────

const CODE_ACCESS_REQUEST = 1;
const CODE_ACCESS_ACCEPT  = 2;
const ATTR_USER_NAME      = 1;
const ATTR_USER_PASSWORD  = 2;

function md5(...teile: Buffer[]): Buffer {
  const h = createHash("md5");
  for (const t of teile) h.update(t);
  return h.digest();
}

/**
 * PAP-Verschlüsselung des Codes (RFC 2865 Abschnitt 5.2): Blockweise mit dem Secret
 * verkettete MD5-Hashes, XOR auf die (mit Nullbytes auf 16 aufgefüllte) Eingabe.
 */
function papVerschluesseln(eingabe: string, secret: Buffer, requestAuthenticator: Buffer): Buffer {
  const laenge = Math.ceil(eingabe.length / 16) * 16 || 16;
  const klartext = Buffer.alloc(laenge);
  klartext.write(eingabe, "utf8");

  const ausgabe = Buffer.alloc(laenge);
  let vorherigerBlock = requestAuthenticator;
  for (let i = 0; i < laenge; i += 16) {
    const b = md5(secret, vorherigerBlock);
    for (let j = 0; j < 16; j++) ausgabe[i + j] = klartext[i + j] ^ b[j];
    vorherigerBlock = ausgabe.subarray(i, i + 16);
  }
  return ausgabe;
}

function attribut(typ: number, wert: Buffer): Buffer {
  return Buffer.concat([Buffer.from([typ, wert.length + 2]), wert]);
}

/**
 * Prüft einen Token-Code am konfigurierten RADIUS-Server (Access-Request/-Accept).
 * true = angenommen. false bei Reject, falscher/fehlender Konfiguration, Timeout
 * oder Netzwerkfehler – aus Benutzersicht in jedem Fall "Code falsch".
 */
export async function radiusCodePruefen(email: string, code: string): Promise<boolean> {
  const k = await radiusKonfiguration();
  if (!k.aktiv || !k.host) return false;
  const geheim = await geheimSecret();
  if (!geheim) return false;

  const secret = Buffer.from(geheim, "utf8");
  const requestAuthenticator = randomBytes(16);
  const kennung = randomBytes(1)[0];

  const attribute = Buffer.concat([
    attribut(ATTR_USER_NAME, Buffer.from(radiusBenutzername(email), "utf8")),
    attribut(ATTR_USER_PASSWORD, papVerschluesseln(code.trim(), secret, requestAuthenticator)),
  ]);
  const laenge = 20 + attribute.length;
  const paket = Buffer.concat([
    Buffer.from([CODE_ACCESS_REQUEST, kennung, laenge >> 8, laenge & 0xff]),
    requestAuthenticator,
    attribute,
  ]);

  return new Promise<boolean>((resolve) => {
    const socket = dgram.createSocket("udp4");
    let erledigt = false;

    const fertig = (ergebnis: boolean) => {
      if (erledigt) return;
      erledigt = true;
      clearTimeout(timer);
      socket.close();
      resolve(ergebnis);
    };

    const timer = setTimeout(() => fertig(false), TIMEOUT_MS);

    socket.on("error", () => fertig(false));

    socket.on("message", (antwort: Buffer) => {
      if (antwort.length < 20 || antwort[1] !== kennung) return; // nicht die Antwort auf unsere Anfrage
      const antwortAuthenticator = antwort.subarray(4, 20);
      const rest = antwort.subarray(20);
      // Antwort-Authenticator prüfen (RFC 2865 Abschnitt 3): bestätigt, dass die Antwort
      // wirklich vom Server mit dem richtigen Secret stammt und nicht gefälscht ist
      const erwartet = md5(antwort.subarray(0, 4), requestAuthenticator, rest, secret);
      if (!erwartet.equals(antwortAuthenticator)) return fertig(false);
      fertig(antwort[0] === CODE_ACCESS_ACCEPT);
    });

    socket.send(paket, k.port, k.host!, (err) => { if (err) fertig(false); });
  });
}
