-- Migration: RADIUS als dritte, gleichrangige Zwei-Faktor-Alternative (Firmen-Token,
-- z. B. WatchGuard AuthPoint) neben Authenticator-App und Sicherheitsschlüssel, siehe
-- lib/radiusZweiFaktor.ts. Serverdaten liegen in den Systemeinstellungen, kein eigenes
-- Feld dafür nötig.

ALTER TYPE "AuditAktion" ADD VALUE 'RADIUS_AKTIVIERT';
ALTER TYPE "AuditAktion" ADD VALUE 'RADIUS_DEAKTIVIERT';

ALTER TABLE "benutzer" ADD COLUMN "radius_aktiv" BOOLEAN NOT NULL DEFAULT false;
