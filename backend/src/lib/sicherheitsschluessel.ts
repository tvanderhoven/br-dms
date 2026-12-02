/**
 * Sicherheitsschlüssel (WebAuthn/FIDO2) – gleichrangige Alternative zur Authenticator-App
 * (lib/zweiFaktor.ts), z. B. ein YubiKey. Wer kein privates Handy dafür nutzen will, braucht
 * nur den Schlüssel; beide zusammen geht auch. Wiederherstellungscodes sichern in jedem Fall
 * ab (routes rufen dafür zweiFaktor.ts: wiederherstellungSicherstellen).
 *
 * Relying-Party-Domain und erlaubte Herkunft kommen aus APP_URL (ohnehin Pflicht-Env-Var,
 * siehe app.ts/CORS) – keine eigene Einstellung nötig. Eine IP-Adresse als APP_URL geht
 * nicht: der WebAuthn-Standard verlangt einen echten Domainnamen als Relying-Party-ID.
 */

import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticationResponseJSON, type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import prisma from "./prisma.js";

const RP_NAME = "BR-DMS";

function rpIdUndOrigin(): { rpId: string; origin: string } {
  const appUrl = process.env.APP_URL;
  if (!appUrl) throw new Error("APP_URL fehlt – wird für Sicherheitsschlüssel als Relying-Party-Domain gebraucht");
  const url = new URL(appUrl);
  if (/^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)) {
    throw new Error("Sicherheitsschlüssel funktionieren nicht über eine IP-Adresse – APP_URL muss ein Domainname sein (z. B. https://br-nas)");
  }
  return { rpId: url.hostname, origin: url.origin };
}

/** Einmal-Challenge dieses Benutzers setzen bzw. verbrauchen (Registrierung und Login teilen sich das Feld) */
function challengeSetzen(benutzerId: string, challenge: string | null) {
  return prisma.benutzer.update({ where: { id: benutzerId }, data: { webauthnChallenge: challenge } });
}

// ── Registrierung (unter „Mein Konto“, nur mit aktiver 2FA) ─────────

export async function registrierungStart(benutzerId: string, email: string, anzeigename: string) {
  const { rpId } = rpIdUndOrigin();
  const vorhandene = await prisma.sicherheitsschluessel.findMany({ where: { benutzerId }, select: { credentialId: true } });

  const optionen = await generateRegistrationOptions({
    rpName:   RP_NAME,
    rpID:     rpId,
    userName: email,
    userDisplayName: anzeigename,
    attestationType: "none",
    excludeCredentials: vorhandene.map(v => ({ id: v.credentialId })),
    authenticatorSelection: { residentKey: "discouraged", userVerification: "preferred" },
  });
  await challengeSetzen(benutzerId, optionen.challenge);
  return optionen;
}

/** null = Challenge abgelaufen/fehlt oder Antwort ungültig */
export async function registrierungAbschliessen(benutzerId: string, antwort: RegistrationResponseJSON, name: string) {
  const { rpId, origin } = rpIdUndOrigin();
  const b = await prisma.benutzer.findUnique({ where: { id: benutzerId }, select: { webauthnChallenge: true } });
  if (!b?.webauthnChallenge) return null;
  await challengeSetzen(benutzerId, null); // Einmalgebrauch, egal was unten passiert

  let ergebnis;
  try {
    ergebnis = await verifyRegistrationResponse({
      response: antwort,
      expectedChallenge: b.webauthnChallenge,
      expectedOrigin: origin,
      expectedRPID: rpId,
      // Wie beim Login (siehe loginAbschliessen): Passwort ist bereits geprüft, der
      // Schlüssel zählt hier nur als Besitzfaktor, keine PIN/Biometrie nötig.
      requireUserVerification: false,
    });
  } catch {
    return null;
  }
  if (!ergebnis.verified) return null;

  const { credential } = ergebnis.registrationInfo;
  return prisma.sicherheitsschluessel.create({
    data: {
      benutzerId,
      name:         name.trim() || "Sicherheitsschlüssel",
      credentialId: credential.id,
      publicKey:    Buffer.from(credential.publicKey),
      counter:      credential.counter,
    },
    select: { id: true, name: true, erstelltAm: true },
  });
}

// ── Login (zweiter Faktor, Alternative zum Code aus der App) ────────

/** null = kein Schlüssel registriert */
export async function loginStart(benutzerId: string) {
  const vorhandene = await prisma.sicherheitsschluessel.findMany({ where: { benutzerId }, select: { credentialId: true } });
  if (vorhandene.length === 0) return null;
  const { rpId } = rpIdUndOrigin();

  const optionen = await generateAuthenticationOptions({
    rpID: rpId,
    allowCredentials: vorhandene.map(v => ({ id: v.credentialId })),
    // Passwort kam schon davor – hier zählt nur, dass der Schlüssel es ist, keine PIN/Biometrie nötig
    userVerification: "discouraged",
  });
  await challengeSetzen(benutzerId, optionen.challenge);
  return optionen;
}

export async function loginAbschliessen(benutzerId: string, antwort: AuthenticationResponseJSON): Promise<boolean> {
  const { rpId, origin } = rpIdUndOrigin();
  const b = await prisma.benutzer.findUnique({ where: { id: benutzerId }, select: { webauthnChallenge: true } });
  if (!b?.webauthnChallenge) return false;
  await challengeSetzen(benutzerId, null);

  const schluessel = await prisma.sicherheitsschluessel.findFirst({ where: { benutzerId, credentialId: antwort.id } });
  if (!schluessel) return false;

  let ergebnis;
  try {
    ergebnis = await verifyAuthenticationResponse({
      response: antwort,
      expectedChallenge: b.webauthnChallenge,
      expectedOrigin: origin,
      expectedRPID: rpId,
      credential: { id: schluessel.credentialId, publicKey: schluessel.publicKey, counter: schluessel.counter },
      requireUserVerification: false,
    });
  } catch {
    return false;
  }
  if (!ergebnis.verified) return false;

  await prisma.sicherheitsschluessel.update({
    where: { id: schluessel.id },
    data:  { counter: ergebnis.authenticationInfo.newCounter, zuletztGenutztAm: new Date() },
  });
  return true;
}

// ── Verwalten (Mein Konto + Admin) ───────────────────────────────────

export function liste(benutzerId: string) {
  return prisma.sicherheitsschluessel.findMany({
    where:   { benutzerId },
    orderBy: { erstelltAm: "asc" },
    select:  { id: true, name: true, erstelltAm: true, zuletztGenutztAm: true },
  });
}

/** false = kein Schlüssel mit dieser ID bei diesem Benutzer (schon gelöscht oder falsche Zuordnung) */
export async function loeschen(benutzerId: string, id: string): Promise<boolean> {
  const { count } = await prisma.sicherheitsschluessel.deleteMany({ where: { id, benutzerId } });
  return count === 1;
}

/** Admin-Reset der 2FA (routes/benutzer.ts) nimmt auch alle Schlüssel mit – ohne die App dahinter sind sie wertlos */
export function alleLoeschen(benutzerId: string) {
  return prisma.sicherheitsschluessel.deleteMany({ where: { benutzerId } });
}

export function anzahl(benutzerId: string): Promise<number> {
  return prisma.sicherheitsschluessel.count({ where: { benutzerId } });
}

export async function vorhanden(benutzerId: string): Promise<boolean> {
  return (await anzahl(benutzerId)) > 0;
}
