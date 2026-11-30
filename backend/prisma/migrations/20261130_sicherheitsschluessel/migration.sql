-- Migration: Sicherheitsschlüssel (WebAuthn/FIDO2) als zusätzlicher zweiter Faktor
-- neben der Authenticator-App, siehe lib/sicherheitsschluessel.ts.

ALTER TYPE "AuditAktion" ADD VALUE 'SICHERHEITSSCHLUESSEL_HINZUGEFUEGT';
ALTER TYPE "AuditAktion" ADD VALUE 'SICHERHEITSSCHLUESSEL_ENTFERNT';

-- Zwischenzeitliche Challenge einer laufenden Registrierung/Anmeldung (Einmalgebrauch)
ALTER TABLE "benutzer" ADD COLUMN "webauthn_challenge" TEXT;

CREATE TABLE "sicherheitsschluessel" (
  "id"                  TEXT NOT NULL PRIMARY KEY,
  "benutzer_id"         TEXT NOT NULL,
  "name"                TEXT NOT NULL,
  "credential_id"       TEXT NOT NULL,
  "public_key"          BYTEA NOT NULL,
  "counter"             INTEGER NOT NULL DEFAULT 0,
  "erstellt_am"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "zuletzt_genutzt_am"  TIMESTAMP(3),

  CONSTRAINT "sicherheitsschluessel_credential_id_key" UNIQUE ("credential_id"),
  CONSTRAINT "sicherheitsschluessel_benutzer_id_fkey"
    FOREIGN KEY ("benutzer_id") REFERENCES "benutzer" ("id") ON DELETE CASCADE
);

CREATE INDEX "sicherheitsschluessel_benutzer_id_idx" ON "sicherheitsschluessel"("benutzer_id");
