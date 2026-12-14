/**
 * API-Client – zentraler Fetch-Wrapper mit JWT
 */

import type {
  AuthenticationResponseJSON, PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON, RegistrationResponseJSON,
} from "@simplewebauthn/browser";

const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

function token(): string | null {
  return localStorage.getItem("brdms_token");
}

// Verhindert mehrfache gleichzeitige Redirects bei parallelen 401-Antworten
let redirectingToLogin = false;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(init.body && !(init.body instanceof FormData)
      ? { "Content-Type": "application/json" }
      : {}),
    ...(token() ? { Authorization: `Bearer ${token()}` } : {}),
  };

  const res = await fetch(`${BASE}${path}`, { ...init, headers: { ...headers, ...init.headers as Record<string, string> } });

  // 401 beim Login heißt "falsche Zugangsdaten", nicht "Sitzung abgelaufen" –
  // dort fällt es unten durch und zeigt die Fehlermeldung des Backends.
  if (res.status === 401 && path !== "/api/auth/login") {
    localStorage.removeItem("brdms_token");
    if (window.location.pathname !== "/login" && !redirectingToLogin) {
      redirectingToLogin = true;
      window.location.href = "/login";
    }
    throw new Error("Sitzung abgelaufen");
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.fehler ?? `HTTP ${res.status}`);
  return data as T;
}

/** Login-Zwischenschritte: ohne Bearer-Token, Fehler (auch 401) als Meldung statt Abmelden */
async function anmeldeSchritt<T>(path: string, body: object): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.fehler ?? `HTTP ${res.status}`);
  return data as T;
}

export type EinberufungsantragTyp = "ARBEITGEBER" | "MITGLIEDER";

export interface Einberufungsantrag {
  id: string;
  antragstellerTyp: EinberufungsantragTyp;
  grund: string;
  zugangAm: string | null;
  erstelltAm: string;
  erfasstVon: { name: string };
  sitzung: { id: string; titel: string; sitzungsdatum: string } | null;
  unterzeichner: { benutzerId: string; unterzeichnetAm: string; benutzer: { name: string } }[];
  fristen: { id: string; faelligAm: string; status: string }[];
}

// ── Abwesenheitskalender (Backend: routes/abwesenheiten.ts, lib/verfuegbarkeit.ts) ──
export type AbwesenheitsGrund = "URLAUB" | "KRANKHEIT" | "SCHULUNG" | "DIENSTREISE" | "SONSTIGES";

export const ABWESENHEITS_GRUND_LABEL: Record<AbwesenheitsGrund, string> = {
  URLAUB: "Urlaub", KRANKHEIT: "Krankheit", SCHULUNG: "Schulung", DIENSTREISE: "Dienstreise", SONSTIGES: "Sonstiges",
};

export interface AbwesenheitEintrag {
  id: string;
  von: string;   // "2026-10-20T00:00:00.000Z"
  bis: string;
  grund: AbwesenheitsGrund | null;   // null = Grund nicht sichtbar (nur Person selbst und Vorsitz)
  benutzer: { id: string; name: string; rolle: Rolle };
  darfBearbeiten: boolean;
}

export interface AbwesenheitenStand {
  eintraege: AbwesenheitEintrag[];
  sitzungen: { id: string; titel: string; sitzungsdatum: string; status: SitzungStatus }[];
  darfFuerAndere: boolean;
}

export interface AbwesenheitEingabe {
  benutzerId?: string;
  von: string;
  bis: string;
  grund: AbwesenheitsGrund;
}

export interface Verfuegbarkeit {
  tag: string;
  mitglieder: {
    benutzerId: string; name: string; rolle: Rolle;
    abwesend: boolean; grund: AbwesenheitsGrund | null; bis: string | null;
    ladung: "ANWESEND" | "ABWESEND_ENTSCHULDIGT" | "ABWESEND_UNENTSCHULDIGT" | "ERSATZ_FUER" | null;
  }[];
  ersatzPlan: { fuer: { id: string; name: string }; ersatz: { id: string; name: string } | null }[];
  konflikte: { id: string; name: string }[];
  offeneAenderungen: number;
  prognose: { sollStaerke: number; mindestens: number; ohneNeuenErsatz: number; mitErsatz: number; beschlussfaehig: boolean };
}

export interface EinberufungsantragListe {
  antraege: Einberufungsantrag[];
  sollStaerke: number;
  mindestUnterzeichner: number;
}

export interface Amtszeit {
  von:   string | null;
  bis:   string | null;
  label: string;
}

// ── Auth ──────────────────────────────────────────────────────────
export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: unknown) => request<T>(path, { method: "POST", body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) => request<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  suche: (q: string) => request<SuchErgebnis>(`/api/suche?q=${encodeURIComponent(q)}`),

  gesetze: {
    status:        () => request<GesetzStatus[]>("/api/gesetze/status"),
    aktualisieren: () => request<{ ergebnisse: GesetzAktualisierenErgebnis[] }>(
      "/api/gesetze/aktualisieren", { method: "POST" },
    ),
    workerTesten: () => request<{
      ergebnisse: GesetzAktualisierenErgebnis[];
      relevanteAenderungen: { gesetz: string; paragraphen: string[] }[];
      benachrichtigt: string[];
    }>("/api/gesetze/worker-testen", { method: "POST" }),
    einzel: (id: string) => request<GesetzParagraph>(`/api/gesetze/${id}`),
  },

  auth: {
    login: (email: string, passwort: string, eingeloggtBleiben = true) =>
      request<LoginAntwort>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, passwort, eingeloggtBleiben }),
      }),
    // Zweiter Schritt mit dem Zwischen-Token aus login(). 401 heißt hier „abgelaufen“,
    // nicht „abgemeldet“ – darum anmeldeSchritt() statt request() (kein Sprung zur Login-Seite)
    zweiterFaktor: (zwischenToken: string, code: string) =>
      anmeldeSchritt<{ token: string; restCodes?: number }>("/api/auth/login/zweiter-faktor", { zwischenToken, code }),
    einrichtenStart: (zwischenToken: string) =>
      anmeldeSchritt<ZweiFaktorEinrichtung>("/api/auth/login/einrichten/start", { zwischenToken }),
    einrichtenBestaetigen: (zwischenToken: string, code: string) =>
      anmeldeSchritt<{ token: string; wiederherstellungscodes: string[] }>("/api/auth/login/einrichten/bestaetigen", { zwischenToken, code }),
    // Pflicht-Einrichtung, Alternative zur App: Sicherheitsschlüssel registrieren
    einrichtenSicherheitsschluesselStart: (zwischenToken: string) =>
      anmeldeSchritt<PublicKeyCredentialCreationOptionsJSON>("/api/auth/login/einrichten/sicherheitsschluessel/start", { zwischenToken }),
    einrichtenSicherheitsschluesselAbschliessen: (zwischenToken: string, antwort: RegistrationResponseJSON, name: string) =>
      anmeldeSchritt<{ token: string; wiederherstellungscodes: string[] }>("/api/auth/login/einrichten/sicherheitsschluessel/abschliessen", { zwischenToken, antwort, name }),
    // Alternative zum Code aus der App: Sicherheitsschlüssel (WebAuthn)
    sicherheitsschluesselStart: (zwischenToken: string) =>
      anmeldeSchritt<PublicKeyCredentialRequestOptionsJSON>("/api/auth/login/sicherheitsschluessel/start", { zwischenToken }),
    sicherheitsschluesselAbschliessen: (zwischenToken: string, antwort: AuthenticationResponseJSON) =>
      anmeldeSchritt<{ token: string }>("/api/auth/login/sicherheitsschluessel/abschliessen", { zwischenToken, antwort }),
    // Weitere Alternative zum Code aus der App: Code vom RADIUS-Server (Firmen-Token)
    radius: (zwischenToken: string, code: string) =>
      anmeldeSchritt<{ token: string; restCodes?: number }>("/api/auth/login/radius", { zwischenToken, code }),
    // Pflicht-Einrichtung, weitere Alternative: kein eigener Start-Schritt nötig
    einrichtenRadiusBestaetigen: (zwischenToken: string, code: string) =>
      anmeldeSchritt<{ token: string; wiederherstellungscodes: string[] }>("/api/auth/login/einrichten/radius/bestaetigen", { zwischenToken, code }),
    me: () => request<Benutzer>("/api/auth/me"),
    /** Macht serverseitig alle Tokens dieses Benutzers ungültig (auch auf anderen Rechnern) */
    logout: () => request<{ nachricht: string }>("/api/auth/logout", { method: "POST" }),
    /** Der alte Token ist danach ungültig – der neue aus der Antwort wird gleich gespeichert */
    passwortAendern: async (aktuellesPasswort: string, neuesPasswort: string) => {
      const res = await request<{ nachricht: string; token: string }>("/api/auth/passwort", {
        method: "PATCH",
        body: JSON.stringify({ aktuellesPasswort, neuesPasswort }),
      });
      localStorage.setItem("brdms_token", res.token);
      return res;
    },
  },

  konto: {
    laden: () => request<MeinKonto>("/api/konto"),
    einladungEmail: (einladungEmail: string | null) =>
      request<{ einladungEmail: string | null }>("/api/konto/einladung-email", { method: "PATCH", body: JSON.stringify({ einladungEmail }) }),
    email: (email: string, passwort: string) =>
      request<{ email: string }>("/api/konto/email", { method: "PATCH", body: JSON.stringify({ email, passwort }) }),
    anmeldungen: () => request<Anmeldung[]>("/api/konto/anmeldungen"),
    /** Beendet alle anderen Sitzungen; diese bekommt einen neuen Token */
    abmeldenUeberall: async () => {
      const res = await request<{ token: string }>("/api/konto/abmelden-ueberall", { method: "POST" });
      localStorage.setItem("brdms_token", res.token);
    },
    zweiFaktorStart: (passwort: string) =>
      request<ZweiFaktorEinrichtung>("/api/konto/zwei-faktor/start", { method: "POST", body: JSON.stringify({ passwort }) }),
    zweiFaktorBestaetigen: async (code: string) => {
      const res = await request<{ token: string; wiederherstellungscodes: string[] }>("/api/konto/zwei-faktor/bestaetigen", { method: "POST", body: JSON.stringify({ code }) });
      localStorage.setItem("brdms_token", res.token);
      return res.wiederherstellungscodes;
    },
    neueCodes: (code: string) =>
      request<{ wiederherstellungscodes: string[] }>("/api/konto/zwei-faktor/neue-codes", { method: "POST", body: JSON.stringify({ code }) }),
    zweiFaktorAbschalten: (passwort: string) =>
      request<{ ok: boolean }>("/api/konto/zwei-faktor", { method: "DELETE", body: JSON.stringify({ passwort }) }),
    sicherheitsschluessel: {
      liste: () => request<Sicherheitsschluessel[]>("/api/konto/sicherheitsschluessel"),
      registrierenStart: (passwort: string) =>
        request<PublicKeyCredentialCreationOptionsJSON>("/api/konto/sicherheitsschluessel/start", { method: "POST", body: JSON.stringify({ passwort }) }),
      // Erster Faktor überhaupt (noch keine Wiederherstellungscodes): liefert welche
      // plus einen neuen Token mit, weil andere Sitzungen ohne zweiten Faktor enden
      registrierenAbschliessen: async (antwort: RegistrationResponseJSON, name: string) => {
        const res = await request<Sicherheitsschluessel & { wiederherstellungscodes: string[] | null; token?: string }>(
          "/api/konto/sicherheitsschluessel/abschliessen", { method: "POST", body: JSON.stringify({ antwort, name }) },
        );
        if (res.token) localStorage.setItem("brdms_token", res.token);
        return res;
      },
      loeschen: (id: string) =>
        request<{ ok: boolean }>(`/api/konto/sicherheitsschluessel/${id}`, { method: "DELETE" }),
    },
    // RADIUS/Firmen-Token (z. B. WatchGuard AuthPoint) – kein eigenes Geheimnis hier,
    // der Code wird live gegen den Server geprüft (siehe lib/radiusZweiFaktor.ts)
    radiusAktivieren: async (passwort: string, code: string) => {
      const res = await request<{ ok: boolean; wiederherstellungscodes: string[] | null; token?: string }>(
        "/api/konto/radius/aktivieren", { method: "POST", body: JSON.stringify({ passwort, code }) },
      );
      if (res.token) localStorage.setItem("brdms_token", res.token);
      return res;
    },
    radiusAbschalten: (passwort: string) =>
      request<{ ok: boolean }>("/api/konto/radius", { method: "DELETE", body: JSON.stringify({ passwort }) }),
    benachrichtigungen: () => request<BenachrichtigungEinstellungen>("/api/konto/benachrichtigungen"),
    benachrichtigungenSpeichern: (stufen: Partial<Record<BenachrichtigungArt, BenachrichtigungStufe>>) =>
      request<{ ok: boolean }>("/api/konto/benachrichtigungen", { method: "PUT", body: JSON.stringify({ stufen }) }),
    /** "Zuletzt aktiv" – nur intern für den Mail-Rückfall, für niemanden sichtbar */
    aktiv: () => request<void>("/api/konto/aktiv", { method: "POST" }),
  },

  dokumente: {
    liste: () => request<Dokument[]>("/api/dokumente"),
    einzel: (id: string) => request<Dokument>(`/api/dokumente/${id}`),
    upload: (formData: FormData) =>
      request<Dokument>("/api/dokumente", { method: "POST", body: formData }),
    aktualisieren: (id: string, data: Partial<Pick<Dokument, "alias" | "tags" | "kategorie" | "aktenzeichen" | "beschreibung" | "vertraulich" | "vertraulichFuerMitglieder" | "deleteAt" | "wiedervorlageAm" | "ordnerId">>) =>
      request<Dokument>(`/api/dokumente/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    loeschen: (id: string) =>
      request<{ nachricht: string }>(`/api/dokumente/${id}`, { method: "DELETE" }),
    downloadUrl: (id: string) => `${BASE}/api/dokumente/${id}/download`,
    vorschauUrl: (id: string) => `${BASE}/api/dokumente/${id}/vorschau`,

    inbox: () => request<Dokument[]>("/api/dokumente/inbox"),
    inboxGelesenMarkieren: (id: string) =>
      request<{ ok: boolean }>(`/api/dokumente/${id}/inbox-gelesen`, { method: "PATCH" }),
    suche: (q: string, kategorie?: string) =>
      request<Dokument[]>(`/api/dokumente/suche?q=${encodeURIComponent(q)}${kategorie ? `&kategorie=${kategorie}` : ""}`),
    verknuepfungen: (id: string) =>
      request<DokumentVerknuepfungen>(`/api/dokumente/${id}/verknuepfungen`),

    aktionSitzungTop: (id: string, data: { sitzungId: string; topTitel: string; topId?: string; fristDatum?: string }) =>
      request<{ topId: string }>(`/api/dokumente/${id}/aktionen/sitzung-top`, { method: "POST", body: JSON.stringify(data) }),
    aktionWissensarchiv: (id: string, data: { tags?: string[]; kategorie?: string }) =>
      request<Dokument>(`/api/dokumente/${id}/aktionen/wissensarchiv`, { method: "POST", body: JSON.stringify(data) }),
    aktionAufgabe: (id: string, data: { titel: string; zugewiesenAnId?: string; prioritaet?: string; faelligAm?: string }) =>
      request<{ id: string }>(`/api/dokumente/${id}/aktionen/aufgabe`, { method: "POST", body: JSON.stringify(data) }),
    aktionErledigt: (id: string) =>
      request<{ ok: boolean }>(`/api/dokumente/${id}/aktionen/erledigt`, { method: "POST", body: JSON.stringify({}) }),
    zugang: (id: string, zugangAm?: string, kuendigungsArt?: KuendigungsArt | null) => {
      const q = new URLSearchParams();
      if (zugangAm) q.set("zugangAm", zugangAm);
      if (kuendigungsArt) q.set("kuendigungsArt", kuendigungsArt);
      return request<ZugangInfo>(`/api/dokumente/${id}/zugang${q.toString() ? `?${q}` : ""}`);
    },
    zugangBestaetigen: (id: string, data: { zugangAm: string; kuendigungsArt?: KuendigungsArt | null; unterlagenVollstaendig?: boolean | null }) =>
      request<{ ok: boolean }>(`/api/dokumente/${id}/zugang`, { method: "POST", body: JSON.stringify(data) }),
    sitzungsvorschlag: (id: string) => request<Sitzungsvorschlag>(`/api/dokumente/${id}/sitzungsvorschlag`),
    empfangsbestaetigung: (id: string) => request<EmpfangsbestaetigungEntwurf>(`/api/dokumente/${id}/empfangsbestaetigung`),
    empfangsbestaetigungSenden: (id: string, data: { an: string; betreff: string; text: string }) =>
      request<{ gesendetAm: string; gesendetAn: string }>(`/api/dokumente/${id}/empfangsbestaetigung`, { method: "POST", body: JSON.stringify(data) }),

    versionen: (id: string) => request<DokumentVersion[]>(`/api/dokumente/${id}/versionen`),
    versionHochladen: (id: string, formData: FormData) =>
      request<DokumentVersion>(`/api/dokumente/${id}/versionen`, { method: "POST", body: formData }),
    versionDownloadUrl: (id: string, vid: string) => `${BASE}/api/dokumente/${id}/versionen/${vid}/download`,

    // E-Mails (.eml/.msg)
    email: (id: string) => request<EmailAnsicht>(`/api/dokumente/${id}/email`),
    emailAnhangUrl: (id: string, nr: number) => `${BASE}/api/dokumente/${id}/email/anhaenge/${nr}`,
    emailAnhangAblegen: (id: string, nr: number) =>
      request<Dokument>(`/api/dokumente/${id}/email/anhaenge/${nr}/ablegen`, { method: "POST", body: JSON.stringify({}) }),

    vorgang: (id: string) => request<AnhoerungVorgangAntwort>(`/api/dokumente/${id}/vorgang`),
    vorgangAktualisieren: (id: string, data: Partial<{
      status: AnhoerungStatus;
      stellungnahmeArt: AnhoerungArt | null;
      stellungnahmeGruende: string[];
      stellungnahmeText: string | null;
    }>) => request<AnhoerungsVorgang>(`/api/dokumente/${id}/vorgang`, { method: "PATCH", body: JSON.stringify(data) }),
    vorgangAusBeschluss: (id: string, beschlussId: string) =>
      request<AnhoerungsVorgang>(`/api/dokumente/${id}/vorgang/aus-beschluss`, { method: "POST", body: JSON.stringify({ beschlussId }) }),
    vorgangEntwurfUrl: (id: string) => `${BASE}/api/dokumente/${id}/vorgang/entwurf`,
    vorgangVersenden: (id: string, versandDatum?: string) =>
      request<{ vorgang: AnhoerungsVorgang; versandDokumentId: string; fristenErledigt: number }>(
        `/api/dokumente/${id}/vorgang/versenden`, { method: "POST", body: JSON.stringify({ versandDatum }) },
      ),
  },

  // Ordnerbaum der Dokumentablage (Backend: routes/ordner.ts)
  ordner: {
    liste:         () => request<Ordner[]>("/api/ordner"),
    anlegen:       (name: string, elternId: string | null) =>
      request<Ordner>("/api/ordner", { method: "POST", body: JSON.stringify({ name, elternId }) }),
    aktualisieren: (id: string, data: { name?: string; elternId?: string | null }) =>
      request<Ordner>(`/api/ordner/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    loeschen:      (id: string) => request<{ nachricht: string }>(`/api/ordner/${id}`, { method: "DELETE" }),
  },

  // Wartende Scans aus dem Watch-Folder-Unterordner "protokoll_scan" (Backend: routes/scanEingang.ts)
  scanEingang: {
    liste:     () => request<ScanEingangEintrag[]>("/api/scan-eingang"),
    dateiUrl:  (id: string) => `${BASE}/api/scan-eingang/${id}/datei`,
    zuordnen:  (id: string, sitzungId: string, typen: SitzungScanTyp[]) =>
      request<{ ok: boolean }>(`/api/scan-eingang/${id}/zuordnen`, { method: "POST", body: JSON.stringify({ sitzungId, typen }) }),
    verwerfen: (id: string) => request<{ nachricht: string }>(`/api/scan-eingang/${id}`, { method: "DELETE" }),
  },

  aufgaben: {
    liste:       () => request<Aufgabe[]>("/api/aufgaben"),
    erstellen:   (data: AufgabeErstellen) => request<Aufgabe>("/api/aufgaben", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: Partial<Omit<AufgabeErstellen, "topId" | "kanbanStatus"> & { erledigt: boolean; topId: string | null; kanbanStatus: KanbanStatus | null }>) =>
      request<Aufgabe>(`/api/aufgaben/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    loeschen:    (id: string) => request<{ nachricht: string }>(`/api/aufgaben/${id}`, { method: "DELETE" }),
  },

  themenakte: {
    liste:      () => request<ThemaListeEintrag[]>("/api/themenakte"),
    einzel:     (id: string) => request<ThemaDetail>(`/api/themenakte/${id}`),
    erstellen:  (data: { titel: string; beschreibung?: string; status?: ThemaStatus; vertraulichkeit?: ThemaVertraulichkeit }) =>
      request<{ id: string; titel: string }>("/api/themenakte", { method: "POST", body: JSON.stringify(data) }),
    aendern:    (id: string, data: Partial<{
      titel: string; beschreibung: string | null; status: ThemaStatus; naechsterSchritt: string | null; naechsterTermin: string | null;
      beteiligte: { benutzerId: string; zustaendig: boolean }[]; vertraulichkeit: ThemaVertraulichkeit; nurTeam: boolean;
    }>) => request<{ ok: boolean }>(`/api/themenakte/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    loeschen:   (id: string) => request<{ ok: boolean }>(`/api/themenakte/${id}`, { method: "DELETE" }),
    verlauf:    (id: string) => request<ThemaVerlauf>(`/api/themenakte/${id}/verlauf`),
    beitrag:    (id: string, data: { art: ThemaEintragArt; inhalt: string; inhaltJson: object | null; bezugId?: string | null }) =>
      request<{ id: string }>(`/api/themenakte/${id}/eintraege`, { method: "POST", body: JSON.stringify(data) }),
    anheften:   (id: string, eid: string, angeheftet: boolean) =>
      request<{ ok: boolean }>(`/api/themenakte/${id}/eintraege/${eid}`, { method: "PATCH", body: JSON.stringify({ angeheftet }) }),
    verknuepfen: (id: string, typ: ThemaVerknuepfung, zielId: string) =>
      request<{ ok: boolean }>(`/api/themenakte/${id}/verknuepfungen`, { method: "POST", body: JSON.stringify({ typ, zielId }) }),
    loesen:     (id: string, typ: ThemaVerknuepfung, zielId: string) =>
      request<{ ok: boolean }>(`/api/themenakte/${id}/verknuepfungen/${typ}/${zielId}`, { method: "DELETE" }),
    chronikUrl: (id: string) => `${BASE}/api/themenakte/${id}/chronik`,
    loeschfrist:          () => request<{ jahre: number }>("/api/einstellungen/themen-loeschfrist"),
    loeschfristSpeichern: (jahre: number) =>
      request<{ jahre: number }>("/api/einstellungen/themen-loeschfrist", { method: "PUT", body: JSON.stringify({ jahre }) }),
  },

  sitzungen: {
    liste: () => request<SitzungListItem[]>("/api/sitzungen"),
    einzel: (id: string) => request<Sitzung>(`/api/sitzungen/${id}`),
    erstellen: (data: { titel: string; sitzungsdatum: string; ort?: string; sitzungstyp?: string; notizen?: string; vorlageId?: string; gremiumId?: string | null }) =>
      request<Sitzung>("/api/sitzungen", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: Partial<{ titel: string; sitzungsdatum: string; ort: string; sitzungstyp: string; notizen: string; teilnehmerzahl: number | null; gremiumId: string | null; protokollfuehrerId: string | null; form: SitzungForm; einwahlLink: string | null; widerspruchBis: string | null }>) =>
      request<Sitzung>(`/api/sitzungen/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    // Sitzung per Video/Telefon (§ 30 Abs. 2, Backend: routes/videoSitzung.ts)
    video: (id: string) => request<VideoStand>(`/api/sitzungen/${id}/video`),
    widersprechen: (id: string) => request<unknown>(`/api/sitzungen/${id}/widerspruch`, { method: "POST" }),
    widerspruchZuruecknehmen: (id: string) => request<unknown>(`/api/sitzungen/${id}/widerspruch`, { method: "DELETE" }),
    teilnahmeBestaetigen: (id: string) => request<{ bestaetigtAm: string }>(`/api/sitzungen/${id}/teilnahme-bestaetigen`, { method: "POST" }),
    // Gäste je TOP (Backend: routes/gaeste.ts)
    gastHinzufuegen: (id: string, topId: string, data: GastEingabe) =>
      request<TopGast>(`/api/sitzungen/${id}/tops/${topId}/gaeste`, { method: "POST", body: JSON.stringify(data) }),
    gastAktualisieren: (id: string, topId: string, gastId: string, data: Partial<GastEingabe & { anwesend: boolean }>) =>
      request<TopGast>(`/api/sitzungen/${id}/tops/${topId}/gaeste/${gastId}`, { method: "PATCH", body: JSON.stringify(data) }),
    gastLoeschen: (id: string, topId: string, gastId: string) =>
      request<{ nachricht: string }>(`/api/sitzungen/${id}/tops/${topId}/gaeste/${gastId}`, { method: "DELETE" }),
    gastEinladen: (id: string, topId: string, gastId: string, zusatz: string, signaturId?: string, einwahlLink?: string) =>
      request<TopGast>(`/api/sitzungen/${id}/tops/${topId}/gaeste/${gastId}/einladen`, { method: "POST", body: JSON.stringify({ zusatz, signaturId, einwahlLink }) }),
    absagen: (id: string) =>
      request<{ nachricht: string }>(`/api/sitzungen/${id}`, { method: "DELETE" }),
    fixieren: (id: string) =>
      request<Sitzung>(`/api/sitzungen/${id}/fixieren`, { method: "POST" }),
    einladungSenden: (id: string) =>
      request<{ nachricht: string }>(`/api/sitzungen/${id}/einladung`, { method: "POST" }),
    protokollStarten: (id: string) =>
      request<Sitzung>(`/api/sitzungen/${id}/protokoll`, { method: "POST" }),
    finalisieren: (id: string) =>
      request<Sitzung>(`/api/sitzungen/${id}/finalisieren`, { method: "POST" }),
    abschliessen: (id: string) =>
      request<Sitzung>(`/api/sitzungen/${id}/abschliessen`, { method: "POST" }),
    sitzungspaketUrl: (id: string) => `${BASE}/api/sitzungen/${id}/sitzungspaket`,
    topHinzufuegen: (id: string, data: { titel: string; inhalt?: string; inhaltsJson?: object; vertraulich?: boolean; einladungTitel?: string | null; externAusgeschlossen?: boolean; themaId?: string }) =>
      request<TOP>(`/api/sitzungen/${id}/tops`, { method: "POST", body: JSON.stringify(data) }),
    topAktualisieren: (id: string, topId: string, data: Partial<{ titel: string; inhalt: string; inhaltsJson: object; ergebnis: string; ergebnisJson: object; topStatus: TopStatus; vertraulich: boolean; einladungTitel: string | null; externAusgeschlossen: boolean }>) =>
      request<TOP>(`/api/sitzungen/${id}/tops/${topId}`, { method: "PATCH", body: JSON.stringify(data) }),
    topLoeschen: (id: string, topId: string) =>
      request<{ nachricht: string }>(`/api/sitzungen/${id}/tops/${topId}`, { method: "DELETE" }),
    topReihenfolge: (id: string, topIds: string[]) =>
      request<{ ok: boolean }>(`/api/sitzungen/${id}/tops/reihenfolge`, { method: "PUT", body: JSON.stringify({ topIds }) }),
    anwesenheitslisteUrl: (id: string) => `${BASE}/api/sitzungen/${id}/anwesenheitsliste`,
    unterschriftenseiteUrl: (id: string) => `${BASE}/api/sitzungen/${id}/unterschriftenseite`,
    scanHochladen: (id: string, formData: FormData) =>
      request<{ ok: boolean }>(`/api/sitzungen/${id}/scans`, { method: "POST", body: formData }),
    scanLoeschen: (id: string, typ: SitzungScanTyp) =>
      request<{ nachricht: string }>(`/api/sitzungen/${id}/scans/${typ}`, { method: "DELETE" }),
    scanDownloadUrl: (id: string, typ: SitzungScanTyp) => `${BASE}/api/sitzungen/${id}/scans/${typ}/download`,
    einladung: (id: string) => request<EinladungStand>(`/api/sitzungen/${id}/einladung`),
    einladungVersenden: (id: string, benutzerIds: string[] | undefined, zusatz: string, detail: EinladungDetail, signaturId?: string) =>
      request<{ gesendet: number; fehlgeschlagen: number }>(`/api/sitzungen/${id}/einladung/versenden`, {
        method: "POST", body: JSON.stringify({ ...(benutzerIds ? { benutzerIds } : {}), zusatz, detail, signaturId }),
      }),
    ladungPruefung: (id: string) => request<LadungPruefung>(`/api/sitzungen/${id}/ladung-pruefung`),
    topAuszugUrl: (sitzungId: string, topId: string) => `${BASE}/api/sitzungen/${sitzungId}/tops/${topId}/auszug`,
    dokumentVerknuepfen: (id: string, topId: string, dokumentId: string, hinweis?: string) =>
      request<TopDokumentInfo>(`/api/sitzungen/${id}/tops/${topId}/dokumente`, {
        method: "POST",
        body: JSON.stringify({ dokumentId, hinweis }),
      }),
    dokumentEntknuepfen: (id: string, topId: string, dokumentId: string) =>
      request<{ nachricht: string }>(`/api/sitzungen/${id}/tops/${topId}/dokumente/${dokumentId}`, { method: "DELETE" }),
    spontanTop: (id: string, titel: string) =>
      request<TOP>(`/api/sitzungen/${id}/spontan-top`, { method: "POST", body: JSON.stringify({ titel }) }),
    pdfNeuGenerieren: (id: string, versionNummer: string) =>
      request<{ nachricht: string }>(`/api/sitzungen/${id}/pdf/${versionNummer}`, { method: "POST" }),
    ersatzVorschlag: (id: string, abwesenderId: string) =>
      request<{
        vorschlag: { id: string; name: string } | null;
        warnung: string | null;
        alternative: { id: string; name: string } | null;
      }>(`/api/sitzungen/${id}/ersatz-vorschlag?abwesenderId=${encodeURIComponent(abwesenderId)}`),
    verfuegbarkeit: (id: string) => request<Verfuegbarkeit>(`/api/sitzungen/${id}/verfuegbarkeit`),
    kalenderUebernehmen: (id: string) =>
      request<{ verhindert: number; kommt: number; ersatz: number; ohneErsatz: string[] }>(
        `/api/sitzungen/${id}/verfuegbarkeit/uebernehmen`, { method: "POST" }),
  },

  abwesenheiten: {
    zeitraum: (von: string, bis: string) =>
      request<AbwesenheitenStand>(`/api/abwesenheiten?von=${von}&bis=${bis}`),
    anlegen: (a: AbwesenheitEingabe) =>
      request<{ id: string }>("/api/abwesenheiten", { method: "POST", body: JSON.stringify(a) }),
    aendern: (id: string, a: AbwesenheitEingabe) =>
      request<{ id: string }>(`/api/abwesenheiten/${id}`, { method: "PUT", body: JSON.stringify(a) }),
    loeschen: (id: string) => request<{ nachricht: string }>(`/api/abwesenheiten/${id}`, { method: "DELETE" }),
  },

  aktivitaet: {
    liste: () => request<Aktivitaet[]>("/api/aktivitaet"),
  },

  watchfolder: {
    log: () => request<WatchfolderLogEintrag[]>("/api/watchfolder/log"),
  },

  audit: {
    liste: (params: { seite?: number; benutzerId?: string; aktion?: string; von?: string; bis?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.seite)      q.set("seite",      String(params.seite));
      if (params.benutzerId) q.set("benutzerId", params.benutzerId);
      if (params.aktion)     q.set("aktion",     params.aktion);
      if (params.von)        q.set("von",        params.von);
      if (params.bis)        q.set("bis",        params.bis);
      return request<AuditSeite>(`/api/audit?${q.toString()}`);
    },
  },

  ressourcen: {
    liste:         () => request<Ressource[]>("/api/ressourcen"),
    erstellen:     (data: RessourceErstellen) => request<Ressource>("/api/ressourcen", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: Partial<RessourceErstellen>) => request<Ressource>(`/api/ressourcen/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    loeschen:      (id: string) => request<{ ok: boolean }>(`/api/ressourcen/${id}`, { method: "DELETE" }),
  },

  mitarbeiter: {
    liste:         () => request<Mitarbeiter[]>("/api/mitarbeiter"),
    erstellen:     (data: { vorname: string; nachname: string; abteilungId?: string; pnr?: string; eintritt?: string; austritt?: string; standort?: string; geburtsdatum?: string; geschlecht?: Geschlecht | null; beschaeftigungsart?: Beschaeftigungsart }) =>
      request<Mitarbeiter>("/api/mitarbeiter", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: Partial<{ vorname: string; nachname: string; abteilungId: string | null; pnr: string; eintritt: string; austritt: string; standort: string | null; geburtsdatum: string; geschlecht: Geschlecht | null; gehaltIgnorieren: boolean; beschaeftigungsart: Beschaeftigungsart; vertragsZeitmodellId: string | null }>) =>
      request<Mitarbeiter>(`/api/mitarbeiter/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    loeschen:      (id: string) => request<{ ok: boolean }>(`/api/mitarbeiter/${id}`, { method: "DELETE" }),
    standortBatch: (ids: string[], standort: string | null) =>
      request<{ aktualisiert: number }>("/api/mitarbeiter/standort-batch", { method: "PATCH", body: JSON.stringify({ ids, standort }) }),
    importieren: (datei: File, dryRun: boolean) => {
      const formData = new FormData();
      formData.append("file", datei);
      return request<MitarbeiterImportZusammenfassung>(
        `/api/mitarbeiter/import?dryRun=${dryRun ? "true" : "false"}`,
        { method: "POST", body: formData }
      );
    },
  },

  abteilungen: {
    liste:     () => request<Abteilung[]>("/api/abteilungen"),
    erstellen: (name: string) => request<Abteilung>("/api/abteilungen", { method: "POST", body: JSON.stringify({ name }) }),
  },

  gehaltstabelle: {
    liste: (params: { abteilungId?: string; mitarbeiterId?: string; von?: string; bis?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.abteilungId)   q.set("abteilungId",   params.abteilungId);
      if (params.mitarbeiterId) q.set("mitarbeiterId", params.mitarbeiterId);
      if (params.von)           q.set("von",           params.von);
      if (params.bis)           q.set("bis",           params.bis);
      return request<GehaltsstufenEintrag[]>(`/api/gehaltstabelle?${q.toString()}`);
    },
    erstellen: (data: GehaltsstufenEintragErstellen) =>
      request<GehaltsstufenEintrag>("/api/gehaltstabelle", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: Partial<Pick<GehaltsstufenEintragErstellen, "gruppe" | "stufe" | "gehaltAt" | "gueltigAb" | "bemerkung">>) =>
      request<GehaltsstufenEintrag>(`/api/gehaltstabelle/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    loeschen: (id: string) => request<{ ok: boolean }>(`/api/gehaltstabelle/${id}`, { method: "DELETE" }),
    // Bewusst kein Daten-Export – nur die leere Kopfzeile fürs CSV-Import-Format
    vorlageUrl: () => `${BASE}/api/gehaltstabelle/vorlage`,
    import: (datei: File, dryRun: boolean) => {
      const formData = new FormData();
      formData.append("file", datei);
      return request<GehaltstabelleImportZusammenfassung>(
        `/api/gehaltstabelle/import?dryRun=${dryRun ? "true" : "false"}`,
        { method: "POST", body: formData }
      );
    },
    alleLoeschen: () =>
      request<{ ok: boolean; geloescht: { eintraege: number; mitarbeiter: number; abteilungen: number } }>(
        "/api/gehaltstabelle/alle", { method: "DELETE" }
      ),
    eintraegeLoeschen: () =>
      request<{ ok: boolean; geloescht: { eintraege: number } }>(
        "/api/gehaltstabelle/eintraege", { method: "DELETE" }
      ),
  },

  // Stammdaten: die in dieser Installation verfügbaren Zeitmodell-Bezeichnungen
  // (nicht zu verwechseln mit api.zeitmodell – das ist die Zeitraum-Historie).
  zeitmodelle: {
    liste: () => request<Zeitmodell[]>("/api/zeitmodelle"),
    erstellen: (data: { bezeichnung: string; wochenstunden?: number | null; sortierung?: number; standard?: boolean }) =>
      request<Zeitmodell>("/api/zeitmodelle", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: Partial<{ bezeichnung: string; wochenstunden: number | null; sortierung: number; aktiv: boolean; standard: boolean }>) =>
      request<Zeitmodell>(`/api/zeitmodelle/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  },

  // Entgeltsystem der Eingruppierung (Backend: routes/entgelt.ts)
  entgelt: {
    liste: () => request<EntgeltsystemAntwort>("/api/entgelt"),
    gruppeAnlegen: (data: { bezeichnung: string; stufen?: number[] }) =>
      request<Entgeltgruppe>("/api/entgelt/gruppen", { method: "POST", body: JSON.stringify(data) }),
    gruppeAendern: (id: string, data: Partial<{ bezeichnung: string; sortierung: number; aktiv: boolean; stufen: number[] }>) =>
      request<Entgeltgruppe>(`/api/entgelt/gruppen/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    gruppeLoeschen: (id: string) => request<{ ok: boolean }>(`/api/entgelt/gruppen/${id}`, { method: "DELETE" }),
    stufeAnlegen: (data: { bezeichnung: string }) =>
      request<Entgeltstufe>("/api/entgelt/stufen", { method: "POST", body: JSON.stringify(data) }),
    stufeAendern: (id: string, data: Partial<{ bezeichnung: string; sortierung: number; aktiv: boolean }>) =>
      request<Entgeltstufe>(`/api/entgelt/stufen/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    stufeLoeschen: (id: string) => request<{ ok: boolean }>(`/api/entgelt/stufen/${id}`, { method: "DELETE" }),
    vorlageUebernehmen: (schluessel: string) =>
      request<{ gruppen: Entgeltgruppe[]; stufen: Entgeltstufe[] }>("/api/entgelt/vorlage", { method: "POST", body: JSON.stringify({ schluessel }) }),
  },

  zeitmodell: {
    liste: (params: { mitarbeiterId?: string; abteilungId?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.mitarbeiterId) q.set("mitarbeiterId", params.mitarbeiterId);
      if (params.abteilungId)   q.set("abteilungId",   params.abteilungId);
      return request<ZeitmodellEintrag[]>(`/api/zeitmodell?${q.toString()}`);
    },
    laufenBaldAb: (tage = 30) => request<ZeitmodellEintrag[]>(`/api/zeitmodell/laufen-bald-ab?tage=${tage}`),
    erstellen: (data: ZeitmodellEintragErstellen) =>
      request<ZeitmodellEintrag>("/api/zeitmodell", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: Partial<Pick<ZeitmodellEintragErstellen, "zeitmodellId" | "gueltigVon" | "gueltigBis" | "bemerkung">>) =>
      request<ZeitmodellEintrag>(`/api/zeitmodell/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    loeschen: (id: string) => request<{ ok: boolean }>(`/api/zeitmodell/${id}`, { method: "DELETE" }),
  },

  ueberstunden: {
    liste: (params: { mitarbeiterId?: string; abteilungId?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.mitarbeiterId) q.set("mitarbeiterId", params.mitarbeiterId);
      if (params.abteilungId)   q.set("abteilungId",   params.abteilungId);
      return request<UeberstundenEintrag[]>(`/api/ueberstunden?${q.toString()}`);
    },
    laufenBaldAb: (tage = 30) => request<UeberstundenEintrag[]>(`/api/ueberstunden/laufen-bald-ab?tage=${tage}`),
    erstellen: (data: UeberstundenEintragErstellen) =>
      request<UeberstundenEintrag>("/api/ueberstunden", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: Partial<Pick<UeberstundenEintragErstellen, "regelung" | "gueltigVon" | "gueltigBis" | "bemerkung">>) =>
      request<UeberstundenEintrag>(`/api/ueberstunden/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    loeschen: (id: string) => request<{ ok: boolean }>(`/api/ueberstunden/${id}`, { method: "DELETE" }),
  },

  betriebsvereinbarungen: {
    liste: (params: { status?: string; von?: string; bis?: string; q?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.status) q.set("status", params.status);
      if (params.von)    q.set("von",    params.von);
      if (params.bis)    q.set("bis",    params.bis);
      if (params.q)      q.set("q",      params.q);
      return request<Betriebsvereinbarung[]>(`/api/betriebsvereinbarungen?${q.toString()}`);
    },
    erstellen: (data: BetriebsvereinbarungErstellen) =>
      request<Betriebsvereinbarung>("/api/betriebsvereinbarungen", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: Partial<BetriebsvereinbarungErstellen>) =>
      request<Betriebsvereinbarung>(`/api/betriebsvereinbarungen/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    loeschen: (id: string) => request<{ ok: boolean }>(`/api/betriebsvereinbarungen/${id}`, { method: "DELETE" }),
  },

  geschaeftsordnung: {
    liste:         () => request<Geschaeftsordnung[]>("/api/geschaeftsordnung"),
    erstellen:     (data: GeschaeftsordnungErstellen) => request<Geschaeftsordnung>("/api/geschaeftsordnung", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: Partial<GeschaeftsordnungErstellen>) => request<Geschaeftsordnung>(`/api/geschaeftsordnung/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    loeschen:      (id: string) => request<{ ok: boolean }>(`/api/geschaeftsordnung/${id}`, { method: "DELETE" }),
    dokumentHinzufuegen: (id: string, dokumentId: string) => request<Geschaeftsordnung>(`/api/geschaeftsordnung/${id}/dokumente`, { method: "POST", body: JSON.stringify({ dokumentId }) }),
    dokumentEntfernen:   (id: string, dokumentId: string) => request<Geschaeftsordnung>(`/api/geschaeftsordnung/${id}/dokumente/${dokumentId}`, { method: "DELETE" }),
  },

  gremien: {
    liste:         (aktiv?: boolean) => request<Gremium[]>(`/api/gremien${aktiv !== undefined ? `?aktiv=${aktiv}` : ""}`),
    erstellen:     (data: GremiumErstellen) => request<Gremium>("/api/gremien", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: Partial<GremiumErstellen>) => request<Gremium>(`/api/gremien/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    loeschen:      (id: string) => request<{ ok: boolean }>(`/api/gremien/${id}`, { method: "DELETE" }),
    mitglieder:          (id: string) => request<GremiumMitglied[]>(`/api/gremien/${id}/mitglieder`),
    mitgliedHinzufuegen: (id: string, benutzerId: string) =>
      request<{ ok: boolean }>(`/api/gremien/${id}/mitglieder`, { method: "POST", body: JSON.stringify({ benutzerId }) }),
    mitgliedEntfernen:   (id: string, benutzerId: string) =>
      request<{ ok: boolean }>(`/api/gremien/${id}/mitglieder/${benutzerId}`, { method: "DELETE" }),
  },

  fremdprotokolle: {
    liste:         (gremiumId?: string) => request<Fremdprotokoll[]>(`/api/fremdprotokolle${gremiumId ? `?gremiumId=${gremiumId}` : ""}`),
    hochladen:     (formData: FormData) => request<Fremdprotokoll>("/api/fremdprotokolle", { method: "POST", body: formData }),
    aktualisieren: (id: string, data: Partial<{ titel: string; datum: string; bemerkung: string | null; vertraulich: boolean; gremiumId: string }>) =>
      request<Fremdprotokoll>(`/api/fremdprotokolle/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    loeschen:      (id: string) => request<{ ok: boolean }>(`/api/fremdprotokolle/${id}`, { method: "DELETE" }),
    downloadUrl:   (id: string) => `${BASE}/api/fremdprotokolle/${id}/download`,
  },

  kosten: {
    jahr: (jahr: number) => request<KostenJahr>(`/api/kosten?jahr=${jahr}`),
    anlegen: (p: KostenEingabe) => request<KostenPosten>("/api/kosten", { method: "POST", body: JSON.stringify(p) }),
    aendern: (id: string, p: Partial<KostenEingabe>) =>
      request<KostenPosten>(`/api/kosten/${id}`, { method: "PUT", body: JSON.stringify(p) }),
    loeschen: (id: string) => request<{ ok: boolean }>(`/api/kosten/${id}`, { method: "DELETE" }),
    brSchulungen: (qualifikationIds: string[]) =>
      request<{ ok: boolean }>("/api/kosten/br-schulungen", { method: "PATCH", body: JSON.stringify({ qualifikationIds }) }),
    csvUrl: (jahr: number) => `${BASE}/api/kosten/export.csv?jahr=${jahr}`,
    pdfUrl: (jahr: number) => `${BASE}/api/kosten/export.pdf?jahr=${jahr}`,
  },

  qualifikationen: {
    liste: () => request<Qualifikation[]>("/api/qualifikationen"),
    erstellen: (data: { name: string; beschreibung?: string; gueltigkeitsdauerMonate?: number | null }) =>
      request<Qualifikation>("/api/qualifikationen", { method: "POST", body: JSON.stringify(data) }),
  },

  schulungen: {
    liste: (params: { qualifikationId?: string; status?: string; von?: string; bis?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.qualifikationId) q.set("qualifikationId", params.qualifikationId);
      if (params.status)          q.set("status",          params.status);
      if (params.von)             q.set("von",             params.von);
      if (params.bis)             q.set("bis",             params.bis);
      return request<Schulungstermin[]>(`/api/schulungen?${q.toString()}`);
    },
    matrix: () => request<QualifikationsMatrix>("/api/schulungen/matrix"),
    erstellen: (data: SchulungsterminErstellen) =>
      request<Schulungstermin>("/api/schulungen", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: Partial<Omit<SchulungsterminErstellen, "teilnehmerIds">>) =>
      request<Schulungstermin>(`/api/schulungen/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    loeschen: (id: string) => request<{ ok: boolean }>(`/api/schulungen/${id}`, { method: "DELETE" }),
    teilnehmerHinzufuegen: (id: string, mitarbeiterId: string, teilgenommen?: boolean) =>
      request<Schulungstermin>(`/api/schulungen/${id}/teilnehmer`, { method: "POST", body: JSON.stringify({ mitarbeiterId, teilgenommen }) }),
    teilnahmeAendern: (id: string, mitarbeiterId: string, teilgenommen: boolean) =>
      request<Schulungstermin>(`/api/schulungen/${id}/teilnehmer/${mitarbeiterId}`, { method: "PATCH", body: JSON.stringify({ teilgenommen }) }),
    teilnehmerEntfernen: (id: string, mitarbeiterId: string) =>
      request<Schulungstermin>(`/api/schulungen/${id}/teilnehmer/${mitarbeiterId}`, { method: "DELETE" }),
  },

  wissen: {
    liste:         () => request<WissensEintrag[]>("/api/wissen"),
    suche:         (q: string) => request<WissensEintrag[]>(`/api/wissen/suche?q=${encodeURIComponent(q)}`),
    erstellen:     (data: WissensEintragErstellen) => request<WissensEintrag>("/api/wissen", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: Partial<WissensEintragErstellen>) => request<WissensEintrag>(`/api/wissen/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    loeschen:      (id: string) => request<{ ok: boolean }>(`/api/wissen/${id}`, { method: "DELETE" }),
  },

  vorlagen: {
    liste:         () => request<SitzungsVorlage[]>("/api/vorlagen"),
    erstellen:     (data: { name: string; beschreibung?: string }) => request<SitzungsVorlage>("/api/vorlagen", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: { name?: string; beschreibung?: string }) => request<SitzungsVorlage>(`/api/vorlagen/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    loeschen:      (id: string) => request<{ ok: boolean }>(`/api/vorlagen/${id}`, { method: "DELETE" }),
    topHinzufuegen: (id: string, data: { titel: string; inhalt?: string; inhaltsJson?: object | null }) => request<VorlageTOP>(`/api/vorlagen/${id}/tops`, { method: "POST", body: JSON.stringify(data) }),
    topAktualisieren: (id: string, topId: string, data: { titel?: string; inhalt?: string; inhaltsJson?: object | null; reihenfolge?: number }) => request<VorlageTOP>(`/api/vorlagen/${id}/tops/${topId}`, { method: "PATCH", body: JSON.stringify(data) }),
    topLoeschen:   (id: string, topId: string) => request<{ ok: boolean }>(`/api/vorlagen/${id}/tops/${topId}`, { method: "DELETE" }),
  },

  themen: {
    liste: (params: { von?: string; bis?: string; stichwort?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.von)       q.set("von",       params.von);
      if (params.bis)       q.set("bis",       params.bis);
      if (params.stichwort) q.set("stichwort", params.stichwort);
      return request<ThemenEintrag[]>(`/api/themen?${q}`);
    },
  },

  einstellungen: {
    aufbewahrung: () => request<Aufbewahrungsregel[]>("/api/einstellungen/aufbewahrung"),
    aufbewahrungSpeichern: (kategorie: string, data: { tage: number; rechtsgrundlage?: string; beschreibung?: string }) =>
      request<Aufbewahrungsregel>(`/api/einstellungen/aufbewahrung/${kategorie}`, { method: "PUT", body: JSON.stringify(data) }),
    protokoll: () => request<ProtokollEinstellungen>("/api/einstellungen/protokoll"),
    protokollSpeichern: (data: Partial<Omit<ProtokollEinstellungen, "hat_logo">>) =>
      request<{ ok: boolean }>("/api/einstellungen/protokoll", { method: "PUT", body: JSON.stringify(data) }),
    logoHochladen: (formData: FormData) =>
      request<{ ok: boolean }>("/api/einstellungen/protokoll/logo", { method: "POST", body: formData }),
    logoLoeschen: () =>
      request<{ ok: boolean }>("/api/einstellungen/protokoll/logo", { method: "DELETE" }),
    logoUrl: () => `${BASE}/api/einstellungen/protokoll/logo`,
    design: () => request<DesignEinstellungen>("/api/einstellungen/design"),
    designSpeichern: (data: Partial<DesignEinstellungen>) =>
      request<{ ok: boolean }>("/api/einstellungen/design", { method: "PUT", body: JSON.stringify(data) }),
    system: () => request<{ watchFolderPfad: string; watchFolderAktiv: boolean }>("/api/einstellungen/system"),
    fristenErinnerung: () => request<{ aktiv: boolean }>("/api/einstellungen/fristen-erinnerung"),
    fristenErinnerungSpeichern: (aktiv: boolean) =>
      request<{ ok: boolean }>("/api/einstellungen/fristen-erinnerung", { method: "PUT", body: JSON.stringify({ aktiv }) }),
    eingangMails: () => request<EingangMailsEinstellung>("/api/einstellungen/eingang-mails"),
    eingangMailsSpeichern: (data: { hrAdresse?: string }) =>
      request<Omit<EingangMailsEinstellung, "smtpAktiv">>("/api/einstellungen/eingang-mails", { method: "PUT", body: JSON.stringify(data) }),
    feiertage: () => request<FeiertagsEinstellung>("/api/einstellungen/feiertage"),
    feiertageSpeichern: (bundesland: string | null, zusatz: string[]) =>
      request<{ bundesland: string | null; zusatz: string[] }>("/api/einstellungen/feiertage", { method: "PUT", body: JSON.stringify({ bundesland, zusatz }) }),
    module: () => request<Record<ModuleKey, boolean>>("/api/einstellungen/module"),
    moduleSpeichern: (data: Partial<Record<ModuleKey, boolean>>) =>
      request<{ ok: boolean }>("/api/einstellungen/module", { method: "PUT", body: JSON.stringify(data) }),
    auditLoeschfrist: () => request<{ jahre: number }>("/api/einstellungen/audit-loeschfrist"),
    auditLoeschfristSpeichern: (jahre: number) =>
      request<{ jahre: number }>("/api/einstellungen/audit-loeschfrist", { method: "PUT", body: JSON.stringify({ jahre }) }),
    sicherheit: () => request<{ inaktivitaetMinuten: number }>("/api/einstellungen/sicherheit"),
    update: () => request<{
      installiert: string | null;
      hinweis: { version: string; name: string | null; url: string; veroeffentlichtAm: string | null } | null;
    }>("/api/einstellungen/update"),
    zweiFaktor: () => request<ZweiFaktorRichtlinie>("/api/einstellungen/zwei-faktor"),
    zweiFaktorSpeichern: (r: ZweiFaktorRichtlinie) =>
      request<ZweiFaktorRichtlinie>("/api/einstellungen/zwei-faktor", { method: "PUT", body: JSON.stringify(r) }),
    radius: () => request<RadiusKonfiguration>("/api/einstellungen/radius"),
    radiusSpeichern: (daten: { aktiv: boolean; host: string; port: number; secret?: string }) =>
      request<RadiusKonfiguration>("/api/einstellungen/radius", { method: "PUT", body: JSON.stringify(daten) }),
    gehaltstabelleZweiterFaktor: () => request<{ aktiv: boolean }>("/api/einstellungen/gehaltstabelle-zweiter-faktor"),
    gehaltstabelleZweiterFaktorSpeichern: (aktiv: boolean) =>
      request<{ aktiv: boolean }>("/api/einstellungen/gehaltstabelle-zweiter-faktor", { method: "PUT", body: JSON.stringify({ aktiv }) }),
    sicherheitSpeichern: (inaktivitaetMinuten: number) =>
      request<{ ok: boolean; inaktivitaetMinuten: number }>("/api/einstellungen/sicherheit", { method: "PUT", body: JSON.stringify({ inaktivitaetMinuten }) }),
    backups: () => request<{
      pfadLesbar: boolean;
      anzahl: number;
      saetze: { zeitpunkt: string; groesseBytes: number; vollstaendig: boolean; verschluesselt: boolean; version: string | null; commit: string | null }[];
    }>("/api/einstellungen/backups"),
    backupStatusTesten: () => request<{
      anzahl: number;
      warnung: string | null;
      empfaengerAnzahl: number;
      gesendetAn: string[];
      fehlgeschlagenAn: { email: string; fehler: string }[];
    }>("/api/einstellungen/backup-status-testen", { method: "POST" }),
    adminZugriff: () => request<{ inhaltszugriff: boolean }>("/api/einstellungen/admin-zugriff"),
    adminZugriffSpeichern: (inhaltszugriff: boolean) =>
      request<{ inhaltszugriff: boolean }>("/api/einstellungen/admin-zugriff", { method: "PUT", body: JSON.stringify({ inhaltszugriff }) }),
    wahlquote: () => request<{ minderheitengeschlecht: Geschlecht | null; mindestsitzeMinderheit: number }>("/api/einstellungen/wahlquote"),
    wahlquoteSpeichern: (data: { minderheitengeschlecht: Geschlecht | null; mindestsitzeMinderheit: number }) =>
      request<{ ok: boolean }>("/api/einstellungen/wahlquote", { method: "PUT", body: JSON.stringify(data) }),
    mail: () => request<{ absenderName: string; absenderAdresse: string; signaturen: Signatur[]; signaturStandard: SignaturStandard; standard: string; smtpAktiv: boolean; einladungDetail: EinladungDetail }>("/api/einstellungen/mail"),
    mailSpeichern: (data: { absenderName: string; absenderAdresse: string; signaturen: Signatur[]; signaturStandard: SignaturStandard; einladungDetail?: EinladungDetail }) =>
      request<{ absenderName: string; absenderAdresse: string; signaturen: Signatur[]; signaturStandard: SignaturStandard; einladungDetail: EinladungDetail }>("/api/einstellungen/mail", { method: "PUT", body: JSON.stringify(data) }),
    signaturen: () => request<{ signaturen: Signatur[]; signaturStandard: SignaturStandard }>("/api/einstellungen/signaturen"),
    video: () => request<VideoLinks>("/api/einstellungen/video"),
    videoSpeichern: (data: { sitzungLink: string; gaesteLink: string }) =>
      request<VideoLinks>("/api/einstellungen/video", { method: "PUT", body: JSON.stringify(data) }),
  },

  wahlen: {
    liste:         () => request<Wahl[]>("/api/wahlen"),
    erstellen:     (data: WahlEingabe & { mitVorhaben?: boolean }) =>
      request<Wahl>("/api/wahlen", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: Partial<WahlEingabe & { dualStudierendeAlsAzubis: boolean; ausgeschlossen: string[] }>) =>
      request<Wahl>(`/api/wahlen/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    loeschen:      (id: string) => request<{ ok: boolean }>(`/api/wahlen/${id}`, { method: "DELETE" }),
    waehlerliste:  (id: string) => request<Waehlerliste>(`/api/wahlen/${id}/waehlerliste`),
    waehlerlistePdfUrl: (id: string) => `${BASE}/api/wahlen/${id}/waehlerliste.pdf`,
    waehlerlisteCsvUrl: (id: string) => `${BASE}/api/wahlen/${id}/waehlerliste.csv`,
    ergebnisVorschau: (id: string, data: ErgebnisEingabe) =>
      request<ErgebnisPlan>(`/api/wahlen/${id}/ergebnis?vorschau=true`, { method: "POST", body: JSON.stringify(data) }),
    ergebnisUebernehmen: (id: string, data: ErgebnisEingabe) =>
      request<{ plan: ErgebnisPlan; wahl: Wahl }>(`/api/wahlen/${id}/ergebnis?vorschau=false`, { method: "POST", body: JSON.stringify(data) }),
  },

  fristen: {
    liste: (params: { von?: string; bis?: string; status?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.von)    q.set("von",    params.von);
      if (params.bis)    q.set("bis",    params.bis);
      if (params.status) q.set("status", params.status);
      return request<FristMitDokument[]>(`/api/fristen?${q}`);
    },
    erinnerungTesten: () => request<{
      fristenAnzahl: number;
      empfaengerAnzahl: number;
      gesendetAn: string[];
      fehlgeschlagenAn: { email: string; fehler: string }[];
    }>("/api/fristen/erinnerung-testen", { method: "POST" }),
    erstellen: (data: { bezeichnung?: string; faelligAm: string; typ?: string; dokumentId?: string; notiz?: string }) =>
      request<FristMitDokument>("/api/fristen", { method: "POST", body: JSON.stringify(data) }),
    aktualisieren: (id: string, data: { bezeichnung?: string; faelligAm?: string; notiz?: string; erledigt?: boolean }) =>
      request<FristMitDokument>(`/api/fristen/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    loeschen: (id: string) => request<{ ok: boolean }>(`/api/fristen/${id}`, { method: "DELETE" }),
  },

  einberufungsantraege: {
    liste: () => request<EinberufungsantragListe>("/api/einberufungsantraege"),
    arbeitgeber: (data: { grund: string; zugangAm?: string }) =>
      request<Einberufungsantrag>("/api/einberufungsantraege/arbeitgeber", { method: "POST", body: JSON.stringify(data) }),
    mitglieder: (data: { grund: string }) =>
      request<Einberufungsantrag>("/api/einberufungsantraege/mitglieder", { method: "POST", body: JSON.stringify(data) }),
    unterzeichnen: (id: string) =>
      request<Einberufungsantrag>(`/api/einberufungsantraege/${id}/unterzeichnen`, { method: "POST" }),
    unterschriftZurueckziehen: (id: string) =>
      request<Einberufungsantrag>(`/api/einberufungsantraege/${id}/unterzeichnen`, { method: "DELETE" }),
    verknuepfen: (id: string, sitzungId: string | null) =>
      request<Einberufungsantrag>(`/api/einberufungsantraege/${id}`, { method: "PATCH", body: JSON.stringify({ sitzungId }) }),
    loeschen: (id: string) => request<{ nachricht: string }>(`/api/einberufungsantraege/${id}`, { method: "DELETE" }),
  },

  ablauf: {
    testen: () => request<{
      eintraegeAnzahl: number;
      empfaengerAnzahl: number;
      gesendetAn: string[];
      fehlgeschlagenAn: { email: string; fehler: string }[];
    }>("/api/ablauf/testen", { method: "POST" }),
  },

  kummerkasten: {
    // Öffentlich, kein Login nötig – wird von der Public-Seite genutzt
    einreichen: (data: { nachricht: string; absenderName?: string; webseite?: string }) =>
      request<{ ok: boolean; ticketCode?: string }>("/api/kummerkasten", { method: "POST", body: JSON.stringify(data) }),
    // Öffentlich: Verlauf zum Ticket-Code – Code im Body, nie in der URL
    ticket: (code: string) =>
      request<KummerkastenTicket>("/api/kummerkasten/ticket", { method: "POST", body: JSON.stringify({ code }) }),
    // Öffentlich: Rückfrage des Einreichers; liefert den aktualisierten Verlauf
    ticketNachricht: (code: string, text: string) =>
      request<KummerkastenTicket>("/api/kummerkasten/ticket/nachricht", { method: "POST", body: JSON.stringify({ code, text }) }),
    liste: () => request<KummerkastenEintrag[]>("/api/kummerkasten"),
    aktualisieren: (id: string, data: Partial<{ status: KummerkastenStatus; notiz: string | null }>) =>
      request<KummerkastenEintrag>(`/api/kummerkasten/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    // BR antwortet dem Einreicher; liefert den aktualisierten Eintrag
    antworten: (id: string, text: string) =>
      request<KummerkastenEintrag>(`/api/kummerkasten/${id}/nachrichten`, { method: "POST", body: JSON.stringify({ text }) }),
    loeschen: (id: string) => request<{ ok: boolean }>(`/api/kummerkasten/${id}`, { method: "DELETE" }),
  },

  beschluesse: {
    register: (params: { sitzungId?: string; von?: string; bis?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.sitzungId) q.set("sitzungId", params.sitzungId);
      if (params.von)       q.set("von",       params.von);
      if (params.bis)       q.set("bis",       params.bis);
      return request<BeschlussRegisterEintrag[]>(`/api/beschluesse?${q}`);
    },
  },

  export: {
    amtsuebergabeUrl: () => `${BASE}/api/export/amtsuebergabe`,
    amtszeiten: () => request<Amtszeit[]>("/api/export/amtszeiten"),
    protokolleArchivUrl: (von: string | null, bis: string | null) => {
      const params = new URLSearchParams();
      if (von) params.set("von", von);
      if (bis) params.set("bis", bis);
      const query = params.toString();
      return `${BASE}/api/export/amtsuebergabe/protokolle${query ? `?${query}` : ""}`;
    },
  },

  nachrichten: {
    liste:       () => request<Nachricht[]>("/api/nachrichten"),
    gesendet:    () => request<NachrichtGesendet[]>("/api/nachrichten/gesendet"),
    senden:      (data: NachrichtSenden) => request<Nachricht>("/api/nachrichten", { method: "POST", body: JSON.stringify(data) }),
    alsGelesen:  (id: string) => request<Nachricht>(`/api/nachrichten/${id}/gelesen`, { method: "PATCH", body: "{}" }),
    loeschen:    (id: string) => request<{ nachricht: string }>(`/api/nachrichten/${id}`, { method: "DELETE" }),
    ungelesen:   () => request<Nachricht[]>("/api/nachrichten").then(l => l.filter(n => !n.gelesen)),
  },
};

// ── Typen ─────────────────────────────────────────────────────────
/** Standard-Einwahllinks (Einstellungen → System); goErlaubt = Geschäftsordnung lässt Video/Zuschaltung zu */
export interface VideoLinks { sitzungLink: string; gaesteLink: string; goErlaubt: boolean }

/** Mail-Signatur (Einstellungen → System, Backend: lib/signaturen.ts) */
export interface Signatur { id: string; name: string; text: string }
export type SignaturArt = "einladung" | "gast" | "empfang";
export type SignaturStandard = Record<SignaturArt, string>;   // Signatur-ID, "" = keine

export interface Aktivitaet {
  id:   string;
  art:  "SITZUNG" | "THEMA" | "THEMA_BEITRAG" | "KOMMENTAR" | "DOKUMENT" | "AUFGABE" | "BV";
  zeit: string;
  von:  string | null;
  text: string;
  ziel: string;
  link: string | null;
}

export interface ProtokollEinstellungen {
  kopfzeile:            string;
  unterzeile:           string;
  farbe:                string;
  fusszeile:            string;
  unterschrift_vorsitz: string;
  unterschrift_zeuge:   string;
  unterschrift_ort:     string; // Ort vor dem Datum an den Unterschriftslinien, leer = nur Datum
  kopfzeile_layout:     string; // "logo_links" | "logo_rechts" | "balken"
  fusszeile_layout:     string; // "text_links" | "text_rechts"
  hat_logo:             string; // "true" | "false"
}

export type Rolle = "VORSITZ" | "STELLVERTRETER" | "MITGLIED" | "ERSATZMITGLIED" | "ADMIN" | "JAV" | "SBV" | "EXTERN";
export type Prioritaet = "HOCH" | "MITTEL" | "NIEDRIG";
export type Sichtbarkeit = "PRIVAT" | "OEFFENTLICH";
export type AufgabeTyp = "PROJEKT" | "AUFGABE";
export type KanbanStatus = "BACKLOG" | "IN_BEARBEITUNG" | "ERLEDIGT";
export type AufgabenStatus = "NEU" | "IN_BEARBEITUNG" | "AUF_HOLD" | "ERLEDIGT";
export type KummerkastenStatus = "NEU" | "IN_BEARBEITUNG" | "ERLEDIGT";

export type KummerkastenAbsender = "EINREICHER" | "BETRIEBSRAT";

/** Eine Blase im Verlauf; bearbeitetVon (wer im BR geschrieben hat) sieht nur der BR, nie der Einreicher */
export interface KummerkastenNachricht {
  id?: string;
  absender: KummerkastenAbsender;
  text: string;
  erstelltAm: string;
  bearbeitetVon?: { id: string; name: string } | null;
}

export interface KummerkastenEintrag {
  id: string;
  nachricht: string;
  absenderName?: string | null;
  status: KummerkastenStatus;
  notiz?: string | null;
  /** Verlauf ohne die ursprüngliche Nachricht (die steht oben in "nachricht") */
  nachrichten: KummerkastenNachricht[];
  hatRueckkanal?: boolean;
  /** Der Einreicher hat zuletzt geschrieben – der BR ist am Zug */
  offeneRueckfrage?: boolean;
  bearbeitetVon?: { id: string; name: string } | null;
  bearbeitetAm?: string | null;
  erstelltAm: string;
}

/** Öffentliche Sicht per Ticket-Code: der komplette Verlauf, erste Blase ist die ursprüngliche Nachricht */
export interface KummerkastenTicket {
  status: KummerkastenStatus;
  erstelltAm: string;
  nachrichten: KummerkastenNachricht[];
}

// ── Themenakte (Backend: routes/themenakte.ts, lib/themenakte.ts) ──
export type ThemaStatus = "OFFEN" | "IN_VERHANDLUNG" | "RUHT" | "ABGESCHLOSSEN";
export type ThemaVertraulichkeit = "ALLE" | "BETRIEBSRAT" | "VORSITZ";
export type ThemaEintragArt = "NOTIZ" | "GESPRAECHSVERMERK" | "IDEE_FRAGE" | "RECHERCHE";
export type ThemaVerknuepfung = "DOKUMENT" | "TOP" | "AUFGABE" | "BV";

export const THEMA_STATUS_LABEL: Record<ThemaStatus, string> = {
  OFFEN: "Offen", IN_VERHANDLUNG: "In Verhandlung", RUHT: "Ruht", ABGESCHLOSSEN: "Abgeschlossen",
};
export const THEMA_VERTRAULICHKEIT_LABEL: Record<ThemaVertraulichkeit, string> = {
  ALLE: "Alle (auch Ersatzmitglieder)", BETRIEBSRAT: "Nur ordentliche Mitglieder", VORSITZ: "Nur Vorsitz und Stellvertretung",
};
export const THEMA_EINTRAG_LABEL: Record<ThemaEintragArt, string> = {
  NOTIZ: "Notiz", GESPRAECHSVERMERK: "Gesprächsvermerk", IDEE_FRAGE: "Idee / Frage", RECHERCHE: "Recherche",
};

export interface ThemaBeteiligung { zustaendig: boolean; benutzer: { id: string; name: string } }

export interface ThemaListeEintrag {
  id: string; titel: string; beschreibung: string | null; status: ThemaStatus;
  vertraulichkeit: ThemaVertraulichkeit; nurTeam: boolean;
  naechsterSchritt: string | null; naechsterTermin: string | null;
  erstelltAm: string; letzteAktivitaet: string;
  beteiligte: ThemaBeteiligung[];
  _count: { eintraege: number };
}

export interface ThemaDetail extends Omit<ThemaListeEintrag, "_count" | "letzteAktivitaet"> {
  erstelltVon: { id: string; name: string };
  dokumente: { id: string; titel: string; alias: string | null; kategorie: string; vertraulich: boolean; erstelltAm: string }[];
  tops: { id: string; nummer: number; titel: string; vertraulich: boolean; sitzung: { id: string; titel: string; sitzungsdatum: string; status: SitzungStatus } }[];
  aufgaben: { id: string; titel: string; erledigt: boolean; faelligAm: string | null; zugewiesenAn: { id: string; name: string } | null }[];
  betriebsvereinbarungen: { id: string; titel: string; status: string; abschlussdatum: string }[];
  rechte: { schreiben: boolean; verwalten: boolean };
}

export interface ThemaBeitrag {
  id: string; art: ThemaEintragArt; inhalt: string; inhaltJson: object | null; angeheftet: boolean; erstelltAm: string;
  autor: { id: string; name: string };
  bezug: { id: string; art: ThemaEintragArt; erstelltAm: string; autor: { id: string; name: string } } | null;
  _count: { kommentare: number };
}

export interface ThemaAutoEintrag {
  automatisch: true; zeit: string; art: "DOKUMENT" | "FRIST" | "TOP" | "BESCHLUSS" | "AUFGABE" | "BV"; text: string; link: string | null;
}

export interface ThemaVerlauf { beitraege: ThemaBeitrag[]; automatisch: ThemaAutoEintrag[] }

export interface Aufgabe {
  id: string;
  titel: string;
  beschreibung?: string;
  beschreibungJson?: object | null;
  typ: AufgabeTyp;
  prioritaet: Prioritaet;
  startDatum?: string;
  endDatum?: string;
  faelligAm?: string;
  farbe?: string;
  erledigt: boolean;
  erledigtAm?: string;
  sichtbarkeit: Sichtbarkeit;
  oberProjektId?: string;
  oberProjekt?: { id: string; titel: string; farbe?: string };
  erstelltVon: { id: string; name: string; email: string };
  zugewiesenAn?: { id: string; name: string; email: string };
  kanbanStatus?: KanbanStatus | null;
  aufgabenStatus?: AufgabenStatus;
  topId?: string | null;
  top?: { id: string; nummer: number; titel: string; sitzung: { id: string; titel: string } } | null;
  erstelltAm: string;
  aktualisiertAm: string;
}

export interface AufgabeErstellen {
  titel: string;
  beschreibung?: string;
  beschreibungJson?: object | null;
  typ?: AufgabeTyp;
  prioritaet?: Prioritaet;
  startDatum?: string;
  endDatum?: string;
  faelligAm?: string;
  farbe?: string;
  zugewiesenAnId?: string;
  sichtbarkeit?: Sichtbarkeit;
  oberProjektId?: string;
  aufgabenStatus?: AufgabenStatus;
  kanbanStatus?: KanbanStatus;
  topId?: string;
}

export type Geschlecht = "MAENNLICH" | "WEIBLICH";

export const ROLLE_LABEL: Record<Rolle, string> = {
  VORSITZ: "Vorsitz", STELLVERTRETER: "Stellv. Vorsitz", MITGLIED: "Mitglied",
  ERSATZMITGLIED: "Ersatzmitglied", ADMIN: "Admin", JAV: "JAV", SBV: "SBV", EXTERN: "Extern",
};

export type LoginAntwort =
  | { token: string; benutzer: Benutzer; zweiterFaktor?: undefined; einrichtungNoetig?: undefined }
  | { zweiterFaktor: true; zwischenToken: string; token?: undefined; sicherheitsschluesselVerfuegbar: boolean; authenticatorAppAktiv: boolean; radiusAktiv: boolean }
  | { einrichtungNoetig: true; zwischenToken: string; token?: undefined; zweiterFaktor?: undefined; radiusVerfuegbar: boolean };

export interface ZweiFaktorEinrichtung { geheimnis: string; qrCode: string }
export interface ZweiFaktorRichtlinie { modus: "aus" | "freiwillig"; pflichtRollen: Rolle[] }
export interface Sicherheitsschluessel { id: string; name: string; erstelltAm: string; zuletztGenutztAm: string | null }
export interface RadiusKonfiguration { aktiv: boolean; host: string | null; port: number; secretGesetzt: boolean }

export interface MeinKonto {
  id: string; name: string; email: string; einladungEmail: string | null; rolle: Rolle;
  letzterLogin: string | null; erstelltAm: string;
  zweiFaktor: {
    modus: "aus" | "freiwillig"; aktiv: boolean; pflicht: boolean; restCodes: number;
    sicherheitsschluesselVorhanden: boolean; radiusVerfuegbar: boolean; radiusAktiv: boolean;
  };
}

export interface Anmeldung { zeitpunkt: string; ip: string | null; userAgent: string | null; erfolg: boolean }

export interface Benutzer {
  id: string; name: string; email: string; rolle: Rolle;
  zweiFaktorAktiv?: boolean;      // nur für Vorsitz/Stellvertretung/Admin geliefert
  radiusAktiv?: boolean;          // dito – WatchGuard-/RADIUS-Token aktiviert
  sicherheitsschluesselAnzahl?: number; // dito – Anzahl registrierter Hardware-Dongles
  aktiv: boolean; letzterLogin?: string; istVertretungFuer?: string;
  geschlecht?: Geschlecht | null; wahlReihenfolge?: number | null;
  ohneInhaltszugriff?: boolean;   // nur aus /api/auth/me: Admin ohne Zugriff auf Inhalte
  einladungEmail?: string | null; // Zweitadresse für Einladungen, leer = Hauptadresse
  protokollfuehrung?: boolean;    // Haken „Protokollführung“: darf protokollieren
  verschwiegenheitBestaetigtAm?: string | null;  // nur für die Leitung geliefert (externe Protokollführung)
  verschwiegenheitDateiname?: string | null;
}

export type Kategorie =
  | "ANHOERUNG_99" | "ANHOERUNG_102" | "ABMAHNUNG"
  | "BEWERBUNG" | "BEWERBUNG_ALTERNATIV"
  | "ZEITMODELL_87"
  | "BETRIEBSVEREINBARUNG" | "ARBEITGEBER_INFO" | "ARBEITSSCHUTZ" | "SCHRIFTVERKEHR"
  | "PROTOKOLL" | "GESCHAEFTSORDNUNG" | "SONSTIGES";

export type DokumentStatus = "AKTIV" | "ARCHIVIERT" | "LOESCHVORMERKUNG" | "GELOESCHT";

export interface Frist {
  id: string; typ: string; faelligAm: string; status: string;
  bezeichnung?: string | null; notiz?: string | null; erledigtAm?: string | null;
}

export type KuendigungsArt = "ORDENTLICH" | "AUSSERORDENTLICH";

/** Passende Sitzung vor Fristende (GET /api/dokumente/:id/sitzungsvorschlag) */
export interface VorgeschlageneSitzung {
  id: string; titel: string;
  datum: string;                 // Ortszeit in den UTC-Feldern (wie sitzungsdatum)
  status: string; gremium: string | null;
  rechtzeitig: boolean | null; letzterTag: boolean; topMoeglich: boolean;
}
export interface Sitzungsvorschlag {
  fristende: string | null;
  vorschlagTitel: string;
  verknuepft: (VorgeschlageneSitzung & { topNummer: number; topTitel: string })[];
  sitzungen: VorgeschlageneSitzung[];
  sondersitzungNoetig: boolean;
}

/** Vorbelegung des Dialogs (GET /api/dokumente/:id/empfangsbestaetigung) */
export interface EmpfangsbestaetigungEntwurf {
  an: string; betreff: string; text: string;
  signaturen: Signatur[]; signaturId: string;   // zur Auswahl; vorgewählt = Standard für Empfangsbestätigungen
  gesendetAm: string | null; gesendetAn: string | null;
  smtpAktiv: boolean;
}

/** Zugang + Vorschau der Fristen (GET /api/dokumente/:id/zugang) */
export interface ZugangInfo {
  zugangAm:               string | null;
  zugangBestaetigtAm:     string | null;
  zugangBestaetigtVon:    string | null;
  unterlagenVollstaendig: boolean | null;
  kuendigungsArt:         KuendigungsArt | null;
  fristen: {
    id: string | null;                                 // null = wird neu angelegt
    typ: string; bezeichnung: string;
    faelligAm: string | null; neuFaelligAm: string | null;   // neuFaelligAm null = entfällt
    verschoben: { tag: string; grund: string }[];
  }[];
}

export interface Dokument {
  id: string; titel: string; alias?: string; tags: string[];
  kategorie: Kategorie; status: DokumentStatus;
  dateiname: string; dateigroesse: number; mimeTyp: string;
  aktenzeichen?: string; beschreibung?: string; vertraulich: boolean; vertraulichFuerMitglieder?: boolean;
  ordnerId?: string | null;
  // Nur bei E-Mails; quelleDokument = E-Mail, aus der dieser Anhang stammt
  emailKopf?: EmailKopf | null;
  quelleDokument?: { id: string; titel: string; alias?: string | null } | null;
  inboxGelesen: boolean; inboxGelesenAm?: string; inboxQuelle?: string;
  deleteAt?: string; wiedervorlageAm?: string | null; erstelltAm: string;
  textinhalt?: string | null;
  hochgeladenVon?: { name: string };
  fristen?: Frist[];
  // Zugang beim BR (Fristbeginn) – gesetzt bei Dokumenten mit Frist; ohne
  // zugangBestaetigtAm sind die Fristen vorläufig (Backend: lib/zugang.ts)
  zugangAm?: string | null;
  zugangBestaetigtAm?: string | null;
  unterlagenVollstaendig?: boolean | null;
  empfangsbestaetigungAm?: string | null;
  empfangsbestaetigungAn?: string | null;
  anhoerungsVorgang?: { kuendigungsArt: KuendigungsArt | null } | null;
  // In welchen Sitzungen/TOPs behandelt (nur in der Dokumentliste)
  topVerknuepfungen?: { top: { nummer: number; titel: string; sitzung: { id: string; titel: string; sitzungsdatum: string; gremium?: { id: string; name: string } | null } } }[];
}

// ── E-Mails als Dokumente (Backend: lib/email.ts) ──
export const EMAIL_MIME_TYPEN = ["message/rfc822", "application/vnd.ms-outlook"];
export const istEmail = (mimeTyp: string) => EMAIL_MIME_TYPEN.includes(mimeTyp);
export const istEmailDatei = (name: string) => /\.(eml|msg)$/i.test(name);

export interface EmailKopf {
  format: "eml" | "msg"; betreff: string; von: string; an: string[]; cc: string[]; datum: string | null;
  anhaenge: { nr: number; name: string; mimeTyp: string; groesse: number; ablegbar: boolean }[];
}

export interface EmailAnsicht {
  betreff: string; von: string; an: string[]; cc: string[]; datum: string | null;
  text: string; html: string | null;
  anhaenge: {
    nr: number; name: string; mimeTyp: string; groesse: number; ablegbar: boolean;
    dokument: { id: string; titel: string; alias?: string | null; dateiname: string } | null;
  }[];
}

// Ordner der Dokumentablage – flach mit elternId, der Baum entsteht im Frontend
export interface Ordner {
  id: string; name: string; elternId: string | null;
}

// ── Anhörung als Vorgang (§ 99 / § 102 BetrVG, Backend: routes/anhoerung.ts) ──
export type AnhoerungStatus = "EINGEGANGEN" | "BERATEN" | "BESCHLOSSEN" | "BEANTWORTET";
export type AnhoerungArt = "ZUSTIMMUNG" | "ZUSTIMMUNGSVERWEIGERUNG" | "WIDERSPRUCH";

export const ANHOERUNG_STATUS_LABEL: Record<AnhoerungStatus, string> = {
  EINGEGANGEN: "Eingegangen", BERATEN: "Beraten", BESCHLOSSEN: "Beschlossen", BEANTWORTET: "Beantwortet",
};
export const ANHOERUNG_ART_LABEL: Record<AnhoerungArt, string> = {
  ZUSTIMMUNG: "Zustimmung", ZUSTIMMUNGSVERWEIGERUNG: "Zustimmungsverweigerung (§ 99 Abs. 2)",
  WIDERSPRUCH: "Widerspruch (§ 102 Abs. 3)",
};

export interface AnhoerungsVorgang {
  id: string;
  dokumentId: string;
  kuendigungsArt?: string | null;
  status: AnhoerungStatus;
  beschlussId?: string | null;
  beschluss?: {
    id: string; antragstext: string; rechtsgrundlage: string; finalisiertAm?: string | null;
    top: { nummer: number; titel: string; sitzung: { titel: string } };
  } | null;
  stellungnahmeArt?: AnhoerungArt | null;
  stellungnahmeGruende: string[];
  stellungnahmeText?: string | null;
  versendetAm?: string | null;
  versendetVonId?: string | null;
  versendetVon?: { name: string } | null;
  versandDokumentId?: string | null;
  erstelltAm: string;
}

export interface AnhoerungVorgangAntwort {
  vorgang: AnhoerungsVorgang;
  fristen: Frist[];
  verfuegbareBeschluesse: {
    id: string; antragstext: string; rechtsgrundlage: string; finalisiertAm?: string | null;
    topNummer: number; topTitel: string; sitzungTitel: string;
  }[];
}

// Gründe-Kataloge (Spiegel von backend/src/lib/anhoerungGruende.ts – gleiche Codes und Texte) für die
// Checkboxen im Stellungnahme-Editor. Wortlaut nach § 99 Abs. 2 / § 102 Abs. 3 BetrVG, gekürzt.
// Nicht juristisch geprüft – vor Versand gegenlesen lassen.
export interface AnhoerungGrund { code: string; text: string; hinweis: string; }

export const ZUSTIMMUNGSVERWEIGERUNG_GRUENDE: AnhoerungGrund[] = [
  {
    code: "99-nr1",
    text: "Nr. 1 – Verstoß gegen ein Gesetz, eine Verordnung, eine Unfallverhütungsvorschrift, einen Tarifvertrag, " +
          "eine Betriebsvereinbarung, eine gerichtliche Entscheidung oder eine behördliche Anordnung",
    hinweis: "Die Vorschrift genau benennen (mit Paragraph bzw. Ziffer) und sagen, wodurch die Maßnahme dagegen verstößt.",
  },
  {
    code: "99-nr2",
    text: "Nr. 2 – Verstoß gegen eine Auswahlrichtlinie nach § 95 BetrVG",
    hinweis: "Die Richtlinie und die Regel darin benennen, gegen die die Maßnahme verstößt.",
  },
  {
    code: "99-nr3",
    text: "Nr. 3 – Begründete Besorgnis, dass andere Beschäftigte gekündigt werden oder sonstige Nachteile erleiden",
    hinweis: "Wer betroffen wäre und welcher Nachteil konkret droht, z. B. ein gleich geeigneter befristet " +
             "Beschäftigter, der bei einer unbefristeten Einstellung übergangen wird.",
  },
  {
    code: "99-nr4",
    text: "Nr. 4 – Benachteiligung des betroffenen Arbeitnehmers ohne betrieblichen oder persönlichen Grund",
    hinweis: "Worin der Nachteil für die betroffene Person liegt, z. B. schlechtere Arbeitsbedingungen nach einer Versetzung.",
  },
  {
    code: "99-nr5",
    text: "Nr. 5 – Die nach § 93 BetrVG verlangte innerbetriebliche Ausschreibung ist unterblieben",
    hinweis: "Wann der Betriebsrat die Ausschreibung verlangt hat und dass die Stelle nicht intern ausgeschrieben wurde.",
  },
  {
    code: "99-nr6",
    text: "Nr. 6 – Begründete Besorgnis, dass der Bewerber den Betriebsfrieden stören wird",
    hinweis: "Konkrete Tatsachen nennen (gesetzwidriges Verhalten oder grobe Verletzung von § 75 Abs. 1), keine Vermutungen.",
  },
];

export const WIDERSPRUCH_GRUENDE: AnhoerungGrund[] = [
  {
    code: "102-nr1",
    text: "Nr. 1 – Soziale Gesichtspunkte bei der Auswahl nicht oder nicht ausreichend berücksichtigt",
    hinweis: "Vergleichbare Beschäftigte benennen, die sozial weniger schutzwürdig sind, oder sagen, welches Kriterium " +
             "falsch gewichtet wurde (Betriebszugehörigkeit, Alter, Unterhaltspflichten, Schwerbehinderung).",
  },
  {
    code: "102-nr2",
    text: "Nr. 2 – Die Kündigung verstößt gegen eine Auswahlrichtlinie nach § 95 BetrVG",
    hinweis: "Die Richtlinie und die Regel darin benennen, gegen die die Kündigung verstößt.",
  },
  {
    code: "102-nr3",
    text: "Nr. 3 – Weiterbeschäftigung an einem anderen Arbeitsplatz im Betrieb oder Unternehmen möglich",
    hinweis: "Den freien Arbeitsplatz konkret benennen: Abteilung, Stelle, ab wann frei – z. B. „die ab 01.11. freie " +
             "Stelle Lagerlogistik, Werk 2“. Ein allgemeines „Weiterbeschäftigung ist möglich“ reicht nicht.",
  },
  {
    code: "102-nr4",
    text: "Nr. 4 – Weiterbeschäftigung nach zumutbaren Umschulungs- oder Fortbildungsmaßnahmen möglich",
    hinweis: "Welche Maßnahme, wie lange, und welcher Arbeitsplatz danach frei ist.",
  },
  {
    code: "102-nr5",
    text: "Nr. 5 – Weiterbeschäftigung unter geänderten Vertragsbedingungen möglich, der Arbeitnehmer ist einverstanden",
    hinweis: "Welche Änderung (z. B. Teilzeit, andere Schicht) auf welchem Arbeitsplatz – und dass das Einverständnis vorliegt.",
  },
];

export function gruendeFuerArt(art: AnhoerungArt | "" | null | undefined): AnhoerungGrund[] {
  if (art === "ZUSTIMMUNGSVERWEIGERUNG") return ZUSTIMMUNGSVERWEIGERUNG_GRUENDE;
  if (art === "WIDERSPRUCH") return WIDERSPRUCH_GRUENDE;
  return [];
}

/** Unter dieser Länge gilt eine Begründung als zu knapp – dann fragt der Versand nach */
export const BEGRUENDUNG_MINDESTLAENGE = 80;

// ── Wahlen (Backend: routes/wahlen.ts, Fristen: lib/wahlFristen.ts) ──
export type WahlArt = "BR" | "JAV";
export type WahlVerfahren = "NORMAL" | "VEREINFACHT";

export const WAHL_ART_LABEL: Record<WahlArt, string> = { BR: "Betriebsratswahl", JAV: "JAV-Wahl" };
export const WAHL_VERFAHREN_LABEL: Record<WahlVerfahren, string> = { NORMAL: "Normales Verfahren", VEREINFACHT: "Vereinfachtes Verfahren" };

export interface WahlEingabe {
  titel?: string;
  art: WahlArt;
  verfahren: WahlVerfahren;
  stimmabgabeAm: string;
  amtszeitEnde?: string | null;
  ausschreibenAm?: string | null;
  notiz?: string | null;
}

export interface Wahl {
  id: string;
  titel: string;
  art: WahlArt;
  verfahren: WahlVerfahren;
  stimmabgabeAm: string;
  amtszeitEnde?: string | null;
  ausschreibenAm?: string | null;
  notiz?: string | null;
  vorhabenId?: string | null;
  dualStudierendeAlsAzubis: boolean;
  ausgeschlossen: string[];
  ergebnis?: ErgebnisEintrag[] | null;
  ergebnisUebernommenAm?: string | null;
  konstituierendeSitzungId?: string | null;
  fristen: (Omit<FristMitDokument, "dokument"> & { wahlSchritt?: string | null })[];
  erstelltAm: string;
}

// ── Wahlergebnis übernehmen (Backend: lib/wahlErgebnis.ts) ──
export type Gewaehlt = "MITGLIED" | "ERSATZ";

export interface ErgebnisEintrag {
  rang: number;
  name: string;
  gewaehlt: Gewaehlt;
  stimmen: number | null;
  geschlecht: Geschlecht | null;
  benutzerId: string | null;
}

export interface ErgebnisEingabe {
  zeilen: { name: string; gewaehlt: Gewaehlt; stimmen?: number | null; email?: string | null; geschlecht?: Geschlecht | null }[];
  nichtGewaehlteDeaktivieren: boolean;
  quoteUebernehmen: boolean;
  konstituierendeSitzungAm?: string | null;
}

export interface ErgebnisPlan {
  zeilen: (ErgebnisEintrag & {
    aktion: "AKTUALISIEREN" | "NEU" | "NUR_ERGEBNIS" | "FEHLER";
    alteRolle: Rolle | null;
    neueRolle: Rolle | null;
    fehler?: string;
  })[];
  deaktivieren: { id: string; name: string; rolle: Rolle }[];
  wahlrangWeg: { id: string; name: string }[];
  quote: { geschlecht: Geschlecht; mindestsitze: number } | null;
  warnungen: string[];
  fehlerfrei: boolean;
}

export interface WaehlerEintrag {
  id: string;
  nachname: string;
  vorname: string;
  geburtsdatum?: string | null;
  geschlecht?: Geschlecht | null;
  abteilung?: string | null;
  beschaeftigungsart: Beschaeftigungsart;
  wahlberechtigt: boolean;
  waehlbar: boolean;
  hinweise: string[];
}

// Vorschlag aus den Mitarbeiterdaten (Backend: lib/waehlerliste.ts)
export interface Waehlerliste {
  stichtag: string;
  waehler: WaehlerEintrag[];
  pruefen: WaehlerEintrag[];
  ausgeschlossen: WaehlerEintrag[];
  anzahl: { gesamt: number; weiblich: number; maennlich: number; ohneAngabe: number };
  belegschaft: number;
  groesse: { sitze: number; grundlage: string };
  minderheit: { geschlecht: Geschlecht; mindestsitze: number; frauen: number; maenner: number; losentscheid: boolean } | null;
  verfahren: { empfehlung: WahlVerfahren; pflicht: boolean; text: string };
  dualNichtGezaehlt: number;
}

export interface FristMitDokument {
  id: string;
  typ: string;
  status: string;
  faelligAm: string;
  // Nur in GET /api/fristen (Backend: lib/zugang.ts → fristHinweise)
  vorlaeufig?: boolean;                          // Zugang des Dokuments noch nicht bestätigt
  verschoben?: { tag: string; grund: string }[];  // § 193 BGB: übersprungene Tage
  bezeichnung?: string | null;
  notiz?: string | null;
  erledigtAm?: string | null;
  erledigtVon?: { name: string } | null;
  erstelltAm: string;
  // null = Frist ohne Dokument (z. B. Wahl, Betriebsversammlung, manuell angelegt)
  dokument: { id: string; titel: string; alias?: string; kategorie: Kategorie; aktenzeichen?: string } | null;
}

export const FRIST_TYP_LABEL: Record<string, string> = {
  ANHOERUNG_99_WOCHE:             "Anhörung § 99 (1 Woche)",
  ANHOERUNG_102_ORDENTLICH:       "Anhörung § 102 ordentlich (1 Woche)",
  ANHOERUNG_102_AUSSERORDENTLICH: "Anhörung § 102 außerordentlich (3 Tage)",
  ZEITMODELL_87_WOCHE:            "Mitbestimmung § 87 (1 Woche)",
  BETRIEBSVERSAMMLUNG_43:         "Betriebsversammlung § 43 (Quartal)",
  WAHL:                           "Wahl (BR/JAV)",
  WIDERSPRUCH:                    "Widerspruch § 99/102 (1 Woche)",
  BENUTZERDEFINIERT:              "Individuelle Frist",
};

/** Rechtsfolge bei Fristablauf ohne fristgerechte Stellungnahme (Schweigefiktion § 99 Abs. 3 / § 102 Abs. 2 BetrVG). */
export const FRIST_TYP_FOLGE_HINWEIS: Record<string, string> = {
  ANHOERUNG_99_WOCHE:
    "Ohne fristgerechte schriftliche Zustimmungsverweigerung gilt die Zustimmung nach § 99 Abs. 3 Satz 2 BetrVG als erteilt.",
  ANHOERUNG_102_ORDENTLICH:
    "Ohne fristgerechte schriftliche Mitteilung von Bedenken gilt die Kündigung nach § 102 Abs. 2 Satz 3 BetrVG als nicht beanstandet.",
  ANHOERUNG_102_AUSSERORDENTLICH:
    "Ohne fristgerechte schriftliche Mitteilung von Bedenken gilt die Kündigung nach § 102 Abs. 2 Satz 3 BetrVG als nicht beanstandet.",
};

/** Anzeigename einer Frist: eigene Bezeichnung, sonst Dokumenttitel, sonst Fristtyp. */
export function fristTitel(f: Pick<FristMitDokument, "typ" | "bezeichnung" | "dokument">): string {
  return f.bezeichnung?.trim()
    || (f.dokument ? (f.dokument.alias ?? f.dokument.titel) : "")
    || (FRIST_TYP_LABEL[f.typ] ?? f.typ);
}

export interface BeschlussRegisterEintrag {
  id: string;
  antragstext: string;
  rechtsgrundlage: string;
  jaStimmen: number;
  neinStimmen: number;
  enthaltungen: number;
  anwesend: number;
  ergebnis: string | null;
  sollStaerke?: number | null;
  beschlussfaehig?: boolean | null;
  finalisiertAm?: string;
  finalisiertVonId?: string | null;
  top: {
    nummer: number;
    titel: string;
    sitzung: { id: string; titel: string; sitzungsdatum: string };
  };
}

export interface DokumentVersion {
  id: string;
  version: number;
  dateiname: string;
  dateigroesse: number;
  aenderungsnotiz?: string | null;
  erstelltAm: string;
  erstelltVon: string;
}

export interface DokumentVerknuepfungen {
  tops: Array<{
    id: string; nummer: number; titel: string; status: string;
    sitzung: { id: string; titel: string; sitzungsdatum: string };
    beschluesse: Array<{ id: string; antragstext: string; ergebnis: string | null }>;
  }>;
  aufgaben: Array<{
    id: string; titel: string; prioritaet: string; erledigt: boolean; faelligAm?: string;
    zugewiesenAn?: { name: string };
  }>;
}

// ── Sitzungsmanagement ────────────────────────────────────────────
export type SitzungStatus =
  | "ENTWURF" | "TAGESORDNUNG_FIXIERT" | "PROTOKOLL_ENTWURF" | "PROTOKOLL_FINAL" | "ABGESCHLOSSEN" | "ABGESAGT";

export type TopStatus =
  | "OFFEN" | "BESCHLOSSEN" | "ABGELEHNT" | "VERTAGT" | "ZUR_KENNTNIS";

export interface TopDokumentInfo {
  id: string;
  hinweis?: string;
  dokument: { id: string; titel: string; alias?: string; kategorie: Kategorie; dateiname: string; aktenzeichen?: string };
}

export interface TOP {
  id: string;
  sitzungId: string;
  nummer: number;
  titel: string;
  inhalt?: string;
  inhaltsJson?: object;
  ergebnis?: string;
  ergebnisJson?: object;
  status: TopStatus;
  spontan: boolean;
  vertraulich: boolean;
  einladungTitel?: string | null;   // neutraler Titel für Einladungsmail und Kalendertermin
  themaId?: string | null;          // Themenakte, zu der der TOP gehört („Als TOP vormerken“)
  externAusgeschlossen?: boolean;   // „Externe verlässt den Raum“ (Paket 4)
  dokumente: TopDokumentInfo[];
  gaeste?: TopGast[];               // Gäste ohne Konto (Roadmap Paket 5)
  _count?: { kommentare: number };
  erstelltAm: string;
  aktualisiertAm: string;
}

// ── Gäste je TOP (Backend: routes/gaeste.ts) ──
export type GastFunktion = "ARBEITGEBER" | "GEWERKSCHAFT" | "SACHVERSTAENDIGER" | "AUSKUNFTSPERSON" | "SONSTIGE";

export const GAST_FUNKTION_LABEL: Record<GastFunktion, string> = {
  ARBEITGEBER:       "Arbeitgeber (§ 29 Abs. 4)",
  GEWERKSCHAFT:      "Gewerkschaft (§ 31)",
  SACHVERSTAENDIGER: "Sachverständige/r (§ 80 Abs. 3)",
  AUSKUNFTSPERSON:   "Auskunftsperson (§ 80 Abs. 2)",
  SONSTIGE:          "Sonstiger Gast",
};

export interface GastEingabe {
  name: string;
  funktion: GastFunktion;
  organisation?: string | null;
  email?: string | null;
}

export interface TopGast extends GastEingabe {
  id: string;
  anwesend: boolean;
  eingeladenAm?: string | null;
}

// ── Sitzung per Video/Telefon (§ 30 Abs. 2 BetrVG, Backend: lib/videoSitzung.ts) ──
export type SitzungForm = "PRAESENZ" | "ZUSCHALTUNG" | "VIDEO";
export type Teilnahmeart = "VOR_ORT" | "VIDEO" | "TELEFON";

export const SITZUNG_FORM_LABEL: Record<SitzungForm, string> = {
  PRAESENZ:    "Präsenzsitzung",
  ZUSCHALTUNG: "Präsenz mit Zuschaltung",
  VIDEO:       "Reine Video-/Telefonsitzung",
};

export const TEILNAHMEART_LABEL: Record<Teilnahmeart, string> = {
  VOR_ORT: "vor Ort",
  VIDEO:   "per Video",
  TELEFON: "per Telefon",
};

export interface VideoStand {
  form: SitzungForm;
  einwahlLink: string | null;
  widerspruchBis: string | null;
  regeln: { goVorhanden: boolean; erlaubt: boolean; nichtVertraulich: boolean; bedingungen: string | null; beschlossenAm: string | null };
  widerspruch: {
    anzahl: number; sollStaerke: number; schwelle: number; gesperrt: boolean;
    offen: boolean; darf: boolean; eigenerAm: string | null;
    namen: { name: string; am: string }[];
  };
  meineTeilnahme: { teilnahmeart: Teilnahmeart; bestaetigtAm: string | null } | null;
  bestaetigungen: { name: string; teilnahmeart: Teilnahmeart; bestaetigtAm: string | null }[];
}

// Scans unterschriebener Nachweise (Backend: routes/sitzungScans.ts)
export type SitzungScanTyp = "ANWESENHEITSLISTE" | "PROTOKOLL_UNTERSCHRIFTEN";

export interface SitzungScan {
  typ: SitzungScanTyp;
  dateiname: string;
  dateigroesse: number;
  hochgeladenAm: string;
  hochgeladenVon: { name: string };
}

// Wartender Scan aus dem Watch-Folder (Backend: routes/scanEingang.ts)
export interface ScanEingangEintrag {
  id: string;
  dateiname: string;
  dateigroesse: number;
  mimeTyp: string;
  erkanntAm: string;
}

export interface SitzungVersion {
  id: string;
  versionNummer: string;
  typ: string;
  readonly: boolean;
  einladungVersendetAm?: string;
  finalisiertAm?: string;
  erstelltAm: string;
}

// Sitzungsarten (Backend: lib/sitzungstypen.ts)
export const SITZUNGSTYP_LABEL: Record<string, string> = {
  ORDENTLICH:          "Ordentliche Sitzung",
  AUSSERORDENTLICH:    "Außerordentliche Sitzung",
  KONSTITUIEREND:      "Konstituierende Sitzung",
  BETRIEBSVERSAMMLUNG: "Betriebsversammlung",
};

/** Betriebsversammlung: Teilnehmerzahl statt Anwesenheitsliste, keine Beschlüsse, „Niederschrift“ statt „Protokoll“. */
export function istBetriebsversammlung(sitzungstyp: string | null | undefined): boolean {
  return sitzungstyp === "BETRIEBSVERSAMMLUNG";
}

export interface Sitzung {
  id: string;
  titel: string;
  sitzungsdatum: string;
  ort?: string;
  sitzungstyp: string;
  status: SitzungStatus;
  notizen?: string;
  teilnehmerzahl?: number | null;
  gremium?: { id: string; name: string } | null;
  erstelltVon?: { id: string; name: string };
  protokollfuehrer?: { id: string; name: string; rolle: Rolle } | null;   // Paket 3
  form?: SitzungForm;                     // § 30 Abs. 2 (Roadmap Paket 6)
  einwahlLink?: string | null;
  widerspruchBis?: string | null;
  versionen: SitzungVersion[];
  tops: TOP[];
  scans: SitzungScan[];
  erstelltAm: string;
  aktualisiertAm: string;
}

// ── Einladung per E-Mail (Backend: routes/einladung.ts, lib/einladungDetail.ts) ──
export type EinladungDetail = "VOLLSTAENDIG" | "NUR_TITEL" | "NUR_LINK";

export const EINLADUNG_DETAIL_LABEL: Record<EinladungDetail, string> = {
  VOLLSTAENDIG: "Vollständig",
  NUR_TITEL:    "Nur TOP-Titel",
  NUR_LINK:     "Nur Link",
};

export const EINLADUNG_DETAIL_HINWEIS: Record<EinladungDetail, string> = {
  VOLLSTAENDIG: "Termin, Tagesordnung und PDF",
  NUR_TITEL:    "Termin und Tagesordnung, ohne PDF",
  NUR_LINK:     "nur Termin und Link zur Sitzung in BR-DMS",
};

export interface EinladungStand {
  empfaenger: {
    benutzerId: string; name: string; rolle: string; adresse: string; ersatzFuer: string | null;
    letzterVersand: {
      versendetAm: string; erfolgreich: boolean; fehler: string | null; adresse: string;
      detail: EinladungDetail; abgerufenAm: string | null;
    } | null;
  }[];
  protokoll: {
    id: string; name: string; adresse: string; rolle: string; vertretungFuer: string | null;
    mitAnhang: boolean; erfolgreich: boolean; fehler: string | null; versendetAm: string; versendetVon: string;
    zusatz: string | null; detail: EinladungDetail; abgerufenAm: string | null;
  }[];
  detailStandard: EinladungDetail;
  form: SitzungForm;
  einwahlLink: string | null;
  letzterZusatz: string;
  smtpAktiv: boolean;
  kannVersenden: boolean;
}

// Vor einem Spontan-TOP: Ladung laut Versandnachweis vollständig? (Backend: lib/ladungPruefen.ts)
export interface LadungPruefung {
  vollstaendig: boolean;
  maengel: { name: string; grund: string; text: string }[];
  sitzungsdatum: string;
}

export interface SitzungListItem {
  id: string;
  titel: string;
  sitzungsdatum: string;
  ort?: string;
  sitzungstyp: string;
  status: SitzungStatus;
  erstelltAm: string;
  gremium?: { id: string; name: string } | null;
  erstelltVon?: { name: string };
  _count: { tops: number };
  dokumentAnzahl: number;   // verknüpfte Dokumente über alle TOPs (jedes einmal)
  versionen: { versionNummer: string; typ: string }[];
}

export interface BeschlussStimme {
  benutzerId: string;
  stimme: string;
  vertretungFuer?: string | null;
}

export interface Beschluss {
  id: string;
  topId: string;
  antragstext: string;
  rechtsgrundlage: string;
  reihenfolge: number;
  jaStimmen: number;
  neinStimmen: number;
  enthaltungen: number;
  anwesend: number;
  ergebnis: string | null;
  sollStaerke?: number | null;
  beschlussfaehig?: boolean | null;
  finalisiert: boolean;
  finalisiertAm?: string;
  erstelltAm: string;
  stimmen: BeschlussStimme[];
}

export interface Kommentar {
  id: string;
  inhalt: string;
  inhaltJson?: object | null;
  erstelltAm: string;
  aktualisiertAm: string;
  autor: { id: string; name: string; email: string };
}

export interface Aufbewahrungsregel {
  kategorie:       string;
  tage:            number;
  rechtsgrundlage: string | null;
  beschreibung:    string | null;
  istStandard:     boolean;
}

export interface SuchErgebnis {
  dokumente:  { id: string; titel: string; alias?: string; kategorie: Kategorie; status: DokumentStatus; tags: string[]; dateiname: string; erstelltAm: string }[];
  sitzungen:  { id: string; titel: string; sitzungsdatum: string; status: SitzungStatus }[];
  aufgaben?:  { id: string; titel: string; prioritaet: Prioritaet; erledigt: boolean; faelligAm?: string; typ: AufgabeTyp; oberProjektId?: string; kanbanStatus?: KanbanStatus | null }[];
  wissen?:    { id: string; titel: string; kategorien: string[]; erstelltAm: string }[];
  ressourcen?: { id: string; titel: string; url: string; kategorie: RessourceKategorie; erstelltAm: string }[];
  betriebsvereinbarungen?: { id: string; titel: string; status: BVStatus; abschlussdatum: string }[];
  schulungen?: { id: string; titel?: string | null; datum: string; status: SchulungsStatus; qualifikation: { name: string } }[];
  mitarbeiter?: { id: string; vorname: string; nachname: string; pnr?: string | null; abteilung?: { name: string } | null }[];
  gesetze?:    { id: string; gesetz: string; paragraph: string; titel?: string | null; text: string }[];
}

export interface GesetzParagraph {
  id: string;
  gesetzSlug: string;
  gesetz: string;
  paragraph: string;
  titel?: string | null;
  text: string;
  quelleUrl: string;
  aktualisiertAm: string;
}

export interface GesetzStatus {
  slug: string;
  name: string;
  anzahl: number;
  aktualisiertAm: string | null;
}

export interface GesetzAktualisierenErgebnis {
  slug: string;
  name: string;
  anzahl: number;
  neu: string[];
  geaendert: string[];
  istErstimport: boolean;
  fehler?: string;
}

export const SITZUNG_STATUS_LABEL: Record<SitzungStatus, string> = {
  ENTWURF:              "Entwurf",
  TAGESORDNUNG_FIXIERT: "Tagesordnung fixiert",
  PROTOKOLL_ENTWURF:    "Protokoll in Bearbeitung",
  PROTOKOLL_FINAL:      "Protokoll final",
  ABGESCHLOSSEN:        "Abgeschlossen",
  ABGESAGT:             "Abgesagt",
};

// Betriebsversammlung: Einladung statt Tagesordnung, Niederschrift statt Protokoll
const SITZUNG_STATUS_LABEL_BV: Record<SitzungStatus, string> = {
  ...SITZUNG_STATUS_LABEL,
  TAGESORDNUNG_FIXIERT: "Einladung fixiert",
  PROTOKOLL_ENTWURF:    "Niederschrift in Bearbeitung",
  PROTOKOLL_FINAL:      "Niederschrift final",
};

export function sitzungStatusLabel(status: SitzungStatus, sitzungstyp?: string | null): string {
  return (istBetriebsversammlung(sitzungstyp) ? SITZUNG_STATUS_LABEL_BV : SITZUNG_STATUS_LABEL)[status];
}

export const TOP_STATUS_LABEL: Record<TopStatus, string> = {
  OFFEN:         "Offen",
  BESCHLOSSEN:   "Beschlossen",
  ABGELEHNT:     "Abgelehnt",
  VERTAGT:       "Vertagt",
  ZUR_KENNTNIS:  "Zur Kenntnis",
};

export interface VorlageTOP {
  id: string;
  titel: string;
  inhalt?: string | null;
  inhaltsJson?: object | null;
  reihenfolge: number;
}

export interface SitzungsVorlage {
  id: string;
  name: string;
  beschreibung?: string | null;
  erstelltAm: string;
  aktualisiertAm: string;
  tops: VorlageTOP[];
}

export interface Nachricht {
  id: string;
  betreff: string;
  inhalt: string;
  typ: "NORMAL" | "TAGESORDNUNG" | "PROTOKOLL" | "SYSTEM";
  absender?: { id: string; name: string; email: string };
  sitzung?: { id: string; titel: string; sitzungsdatum: string };
  pdfDateiname?: string;
  /** Benachrichtigung (Backend: lib/benachrichtigung.ts) – Art und Ziel in der App */
  art?: BenachrichtigungArt | null;
  link?: string | null;
  gelesen: boolean;
  gelesenAm?: string;
  erstelltAm: string;
}

export type BenachrichtigungArt =
  | "AUFGABE_ZUGEWIESEN" | "AUFGABE_FAELLIG" | "ERSATZ_GELADEN" | "PROTOKOLL_UNTERSCHRIFT"
  | "PROTOKOLLFUEHRUNG" | "ERWAEHNUNG" | "KOMMENTAR_ANTWORT" | "KUMMERKASTEN" | "THEMA_BEITRAG"
  | "FRIST_EINGANG" | "EINGANG" | "VIDEO_WIDERSPRUCH" | "TEILNAHME_BESTAETIGEN";
export type BenachrichtigungStufe = "AUS" | "SYSTEM" | "EMAIL";

export interface BenachrichtigungEinstellungen {
  mailVerfuegbar: boolean;
  arten: { art: BenachrichtigungArt; label: string; stufe: BenachrichtigungStufe }[];
}

export interface NachrichtGesendet extends Nachricht {
  empfaenger: { id: string; name: string; email: string };
}

export interface NachrichtSenden {
  betreff: string;
  inhalt: string;
  empfaengerId?: string;
  alle?: boolean;
  sitzungId?: string;
}

export interface WatchfolderLogEintrag {
  id: string;
  aktion: "WATCHFOLDER_DATEI_EMPFANGEN" | "WATCHFOLDER_FEHLER";
  details: { dateiname?: string; fehler?: string; kategorie?: string } | null;
  zeitpunkt: string;
}

export interface WissensEintrag {
  id: string;
  titel: string;
  inhalt: string;
  inhaltJson?: object | null;
  herkunft: string;
  quelle?: { sitzungId?: string; topId?: string; protocolBlockId?: string } | null;
  kategorien: string[];
  loesung?: string | null;
  loesungJson?: object | null;
  erstelltVon: { id: string; name: string; email: string };
  erstelltAm: string;
  aktualisiertAm: string;
}

export interface DesignEinstellungen {
  sidebar_farbe:   string;
  akzent_farbe:    string;
  text_farbe:      string;
  hintergrund:     string;
  schrift_groesse: string;
  dark_mode:       string;
}

export interface ThemenEintrag {
  id:           string;
  nummer:       number;
  titel:        string;
  ergebnis?:    string | null;
  ergebnisJson?: unknown;
  sitzung: {
    id:            string;
    titel:         string;
    sitzungsdatum: string;
    status:        string;
  };
}

// ── Audit-Log ─────────────────────────────────────────────────────
export type AuditAktion =
  | "LOGIN" | "LOGOUT" | "ZUGRIFF_VERWEIGERT" | "PASSWORT_GEAENDERT"
  | "DOKUMENT_ERSTELLT" | "DOKUMENT_ANGESEHEN" | "DOKUMENT_HERUNTERGELADEN"
  | "DOKUMENT_AKTUALISIERT" | "DOKUMENT_GELOESCHT" | "DOKUMENT_METADATEN_GEAENDERT"
  | "DOKUMENT_TAG_GEAENDERT" | "DOKUMENT_ALIAS_GEAENDERT" | "DOKUMENT_TOP_GEAENDERT"
  | "DOKUMENT_AUFGABE_ERSTELLT" | "INBOX_DOKUMENT_GELESEN" | "WATCHFOLDER_DATEI_EMPFANGEN"
  | "FRIST_ERSTELLT" | "FRIST_ERLEDIGT" | "ZUGANG_BESTAETIGT" | "EMPFANGSBESTAETIGUNG_VERSENDET"
  | "BENUTZER_ERSTELLT" | "BENUTZER_DEAKTIVIERT" | "BENUTZER_GELOESCHT"
  | "SITZUNG_ERSTELLT" | "SITZUNG_AKTUALISIERT" | "SITZUNG_FIXIERT"
  | "SITZUNG_PROTOKOLL_GESTARTET" | "SITZUNG_FINALISIERT" | "SITZUNG_GELOESCHT"
  | "ABSTIMMUNG_ERSTELLT" | "ABSTIMMUNG_FINALISIERT"
  | "NACHRICHT_GESENDET" | "WATCHFOLDER_FEHLER"
  | "WISSEN_ERSTELLT" | "WISSEN_AKTUALISIERT" | "WISSEN_GELOESCHT"
  | "EINSTELLUNG_GEAENDERT";

export interface AuditEintrag {
  id:        string;
  aktion:    AuditAktion;
  ip:        string | null;
  details:   Record<string, unknown> | null;
  zeitpunkt: string;
  benutzer:  { id: string; name: string; email: string } | null;
  dokument:  { id: string; titel: string; alias: string | null } | null;
  sitzung:   { id: string; titel: string } | null;
}

export interface AuditSeite {
  eintraege: AuditEintrag[];
  gesamt:    number;
  seite:     number;
  seiten:    number;
}

export const AUDIT_AKTION_LABEL: Record<AuditAktion, string> = {
  LOGIN:                       "Anmeldung",
  LOGOUT:                      "Abmeldung",
  ZUGRIFF_VERWEIGERT:          "Zugriff verweigert",
  PASSWORT_GEAENDERT:          "Passwort geändert",
  DOKUMENT_ERSTELLT:           "Dokument erstellt",
  DOKUMENT_ANGESEHEN:          "Dokument angesehen",
  DOKUMENT_HERUNTERGELADEN:    "Dokument heruntergeladen",
  DOKUMENT_AKTUALISIERT:       "Dokument aktualisiert",
  DOKUMENT_GELOESCHT:          "Dokument gelöscht",
  DOKUMENT_METADATEN_GEAENDERT:"Metadaten geändert",
  DOKUMENT_TAG_GEAENDERT:      "Tags geändert",
  DOKUMENT_ALIAS_GEAENDERT:    "Alias geändert",
  DOKUMENT_TOP_GEAENDERT:      "TOP-Zuweisung geändert",
  DOKUMENT_AUFGABE_ERSTELLT:   "Aufgabe aus Dokument erstellt",
  INBOX_DOKUMENT_GELESEN:      "Dokumenteneingang gelesen",
  ZUGANG_BESTAETIGT:           "Zugang bestätigt",
  EMPFANGSBESTAETIGUNG_VERSENDET: "Empfangsbestätigung versendet",
  WATCHFOLDER_DATEI_EMPFANGEN: "WatchFolder – Datei importiert",
  FRIST_ERSTELLT:              "Frist erstellt",
  FRIST_ERLEDIGT:              "Frist erledigt",
  BENUTZER_ERSTELLT:           "Benutzer angelegt",
  BENUTZER_DEAKTIVIERT:        "Benutzer deaktiviert",
  BENUTZER_GELOESCHT:          "Benutzer endgültig gelöscht",
  SITZUNG_ERSTELLT:            "Sitzung erstellt",
  SITZUNG_AKTUALISIERT:        "Sitzung aktualisiert",
  SITZUNG_FIXIERT:             "Sitzung fixiert",
  SITZUNG_PROTOKOLL_GESTARTET: "Protokoll gestartet",
  SITZUNG_FINALISIERT:         "Protokoll finalisiert",
  SITZUNG_GELOESCHT:           "Sitzung gelöscht",
  ABSTIMMUNG_ERSTELLT:         "Abstimmung erstellt",
  ABSTIMMUNG_FINALISIERT:      "Abstimmung finalisiert",
  NACHRICHT_GESENDET:          "Nachricht gesendet",
  WATCHFOLDER_FEHLER:          "WatchFolder – Fehler",
  WISSEN_ERSTELLT:             "Wissenseintrag erstellt",
  WISSEN_AKTUALISIERT:         "Wissenseintrag aktualisiert",
  WISSEN_GELOESCHT:            "Wissenseintrag gelöscht",
  EINSTELLUNG_GEAENDERT:       "Einstellung geändert",
};

export type RessourceKategorie = "GESETZ" | "KI_WERKZEUG" | "BEHOERDE" | "VORLAGE" | "SONSTIGES";

export interface Ressource {
  id: string;
  titel: string;
  url: string;
  beschreibung?: string | null;
  kategorie: RessourceKategorie;
  tags: string[];
  erstelltVon: { id: string; name: string; email: string };
  erstelltAm: string;
  aktualisiertAm: string;
}

export interface RessourceErstellen {
  titel: string;
  url: string;
  beschreibung?: string;
  kategorie?: RessourceKategorie;
  tags?: string[];
}

export const RESSOURCE_KATEGORIE_LABEL: Record<RessourceKategorie, string> = {
  GESETZ:      "Gesetze & Recht",
  KI_WERKZEUG: "KI-Werkzeuge",
  BEHOERDE:    "Behörden & Formulare",
  VORLAGE:     "Vorlagen & Muster",
  SONSTIGES:   "Sonstiges",
};

export const RESSOURCE_KATEGORIE_FARBE: Record<RessourceKategorie, string> = {
  GESETZ:      "bg-blue-100 text-blue-700",
  KI_WERKZEUG: "bg-purple-100 text-purple-700",
  BEHOERDE:    "bg-green-100 text-green-700",
  VORLAGE:     "bg-orange-100 text-orange-700",
  SONSTIGES:   "bg-gray-100 text-gray-600",
};

export interface Abteilung {
  id: string;
  name: string;
  erstelltAm: string;
  aktualisiertAm: string;
}

export type Beschaeftigungsart = "MITARBEITER" | "AZUBI" | "STUDENT" | "DUALER_STUDENT" | "ZEITARBEITER";

// STUDENT = studentische Hilfskraft (stundenweise), DUALER_STUDENT = duales Studium
// (weder Azubi noch studentische Hilfskraft) – bewusst zwei getrennte Kategorien.
export const BESCHAEFTIGUNGSART_LABEL: Record<Beschaeftigungsart, string> = {
  MITARBEITER:    "Mitarbeiter",
  AZUBI:          "Azubi",
  STUDENT:        "Studentische Hilfskraft",
  DUALER_STUDENT: "Dualer Student",
  ZEITARBEITER:   "Zeitarbeiter",
};

// Kurzform fürs Badge (Mitarbeiter bekommt bewusst keins, siehe Anzeige-Stellen)
export const BESCHAEFTIGUNGSART_KUERZEL: Record<Beschaeftigungsart, string> = {
  MITARBEITER:    "",
  AZUBI:          "AZUBI",
  STUDENT:        "SHK",
  DUALER_STUDENT: "DUAL",
  ZEITARBEITER:   "ZA",
};

// Feste kategoriale Reihenfolge/Farben – konsistent über Badge, Stat-Karten und Standort-Diagramm.
// MITARBEITER als Basisfarbe grau (häufigste/Standard-Kategorie), danach fest zugeordnet, nicht rotierend.
export const BESCHAEFTIGUNGSART_FARBE: Record<Beschaeftigungsart, { badge: string; balken: string }> = {
  MITARBEITER:    { badge: "bg-gray-100 text-gray-600",   balken: "bg-gray-400" },
  AZUBI:          { badge: "bg-blue-100 text-blue-700",   balken: "bg-blue-500" },
  STUDENT:        { badge: "bg-violet-100 text-violet-700", balken: "bg-violet-500" },
  DUALER_STUDENT: { badge: "bg-teal-100 text-teal-700",   balken: "bg-teal-500" },
  ZEITARBEITER:   { badge: "bg-amber-100 text-amber-700", balken: "bg-amber-500" },
};

export const ALLE_BESCHAEFTIGUNGSARTEN: Beschaeftigungsart[] = ["MITARBEITER", "AZUBI", "STUDENT", "DUALER_STUDENT", "ZEITARBEITER"];

export interface Mitarbeiter {
  id: string;
  vorname: string;
  nachname: string;
  pnr?: string | null;
  eintritt?: string | null;
  austritt?: string | null;
  standort?: string | null;
  geburtsdatum?: string | null;
  geschlecht?: Geschlecht | null;
  abteilungId?: string | null;
  abteilung?: { id: string; name: string } | null;
  gehaltIgnorieren?: boolean;
  beschaeftigungsart?: Beschaeftigungsart;
  vertragsZeitmodellId?: string | null;   // Zeitmodell laut Vertrag – Vorauswahl für neue Zeiträume
  erstelltAm: string;
  aktualisiertAm: string;
}

export interface MitarbeiterImportZusammenfassung {
  neueAbteilungen: string[];
  neueMitarbeiter: { pnr: string | null; name: string }[];
  bereitsVorhanden: { pnr: string | null; name: string }[];
  geaendert: { zeile: number; grund: string }[];
  uebersprungen: { zeile: number; grund: string }[];
  fehler: { zeile: number; grund: string }[];
}

export interface GehaltstabelleImportZusammenfassung {
  neueAbteilungen: string[];
  neueMitarbeiter: { pnr: string | null; name: string }[];
  neueEintraege: number;
  geaendert: { zeile: number; grund: string }[];
  uebersprungen: { zeile: number; grund: string }[];
  fehler: { zeile: number; grund: string }[];
}

export interface GehaltsstufenEintrag {
  id: string;
  mitarbeiterId: string;
  gruppe: number | null;
  stufe: number | null;
  // AT ("außer Tarif") – reales Gehalt statt Gruppe/Stufe. Kommt vom Server als
  // String (Decimal-Serialisierung), nie zusammen mit gruppe/stufe gesetzt.
  gehaltAt: string | null;
  gueltigAb: string;
  bemerkung?: string | null;
  sitzungId?: string | null;
  sitzung?: { id: string; titel: string; sitzungsdatum: string } | null;
  mitarbeiter: {
    id: string;
    vorname: string;
    nachname: string;
    pnr?: string | null;
    eintritt?: string | null;
    austritt?: string | null;
    standort?: string | null;
    abteilung?: { id: string; name: string } | null;
    beschaeftigungsart?: Beschaeftigungsart;
  };
  erstelltAm: string;
  aktualisiertAm: string;
}

export interface GehaltsstufenEintragErstellen {
  mitarbeiterId: string;
  // Entweder Gruppe+Stufe (tariflich) ODER gehaltAt (AT/außer Tarif), nie beides.
  gruppe?: number;
  stufe?: number;
  gehaltAt?: number;
  gueltigAb: string;
  bemerkung?: string;
  sitzungId?: string;
}

// Stammdaten-Zeile (siehe api.zeitmodelle) – pro Installation frei konfigurierbar,
// statt eines festen Satzes von Buchstaben.
/** Entgeltgruppe der Eingruppierung – "nummer" ist der Schlüssel in GehaltsstufenEintrag.gruppe */
export interface Entgeltgruppe {
  id: string; nummer: number; bezeichnung: string; sortierung: number; aktiv: boolean;
  stufen: number[];   // erlaubte Stufen-Nummern, leer = alle
}
export interface Entgeltstufe {
  id: string; nummer: number; bezeichnung: string; sortierung: number; aktiv: boolean;
}
export interface EntgeltsystemAntwort {
  gruppen: Entgeltgruppe[];
  stufen: Entgeltstufe[];
  belegt: { gruppen: number[]; stufen: number[] };   // von Eingruppierungen benutzt – nicht löschbar
  vorlagen: { schluessel: string; name: string; beschreibung: string; hinweis: string | null }[];
}

export interface Zeitmodell {
  id: string;
  bezeichnung: string;
  wochenstunden?: number | null;
  sortierung: number;
  aktiv: boolean;
  // Vorauswahl beim Anlegen eines neuen Zeitraums ohne vorhandene Historie –
  // höchstens eins gleichzeitig (Backend erzwingt das).
  standard: boolean;
}

export interface ZeitmodellEintrag {
  id: string;
  mitarbeiterId: string;
  zeitmodell: Pick<Zeitmodell, "id" | "bezeichnung" | "wochenstunden">;
  gueltigVon: string;
  gueltigBis?: string | null;
  bemerkung?: string | null;
  sitzungId?: string | null;
  sitzung?: { id: string; titel: string; sitzungsdatum: string } | null;
  mitarbeiter: {
    id: string;
    vorname: string;
    nachname: string;
    pnr?: string | null;
    austritt?: string | null;
    standort?: string | null;
    abteilung?: { id: string; name: string } | null;
    beschaeftigungsart?: Beschaeftigungsart;
  };
  erstelltAm: string;
  aktualisiertAm: string;
}

export interface ZeitmodellEintragErstellen {
  mitarbeiterId: string;
  zeitmodellId: string;
  gueltigVon: string;
  gueltigBis?: string | null;
  bemerkung?: string;
  sitzungId?: string;
}

export interface UeberstundenEintrag {
  id: string;
  mitarbeiterId: string;
  regelung: string;
  gueltigVon: string;
  gueltigBis?: string | null;
  bemerkung?: string | null;
  sitzungId?: string | null;
  sitzung?: { id: string; titel: string; sitzungsdatum: string } | null;
  mitarbeiter: {
    id: string;
    vorname: string;
    nachname: string;
    pnr?: string | null;
    austritt?: string | null;
    standort?: string | null;
    abteilung?: { id: string; name: string } | null;
    beschaeftigungsart?: Beschaeftigungsart;
  };
  erstelltAm: string;
  aktualisiertAm: string;
}

export interface UeberstundenEintragErstellen {
  mitarbeiterId: string;
  regelung?: string;
  gueltigVon: string;
  gueltigBis?: string | null;
  bemerkung?: string;
  sitzungId?: string;
}

export type BVStatus = "AKTIV" | "GEKUENDIGT" | "ABGELOEST" | "BEFRISTET_AUSGELAUFEN";

export interface Betriebsvereinbarung {
  id: string;
  titel: string;
  abschlussdatum: string;
  geltungsbereich?: string | null;
  status: BVStatus;
  laufzeitEnde?: string | null;
  bemerkung?: string | null;
  dokumentId?: string | null;
  dokument?: { id: string; titel: string; dateiname: string } | null;
  erstelltAm: string;
  aktualisiertAm: string;
}

export interface BetriebsvereinbarungErstellen {
  titel: string;
  abschlussdatum: string;
  geltungsbereich?: string;
  status?: BVStatus;
  laufzeitEnde?: string | null;
  bemerkung?: string;
  dokumentId?: string | null;
}

export interface Geschaeftsordnung {
  id: string;
  beschlossenAm: string;
  bemerkung?: string | null;
  dokumente?: { id: string; titel: string; dateiname: string }[];
  beschlussId?: string | null;
  beschluss?: {
    id: string; antragstext: string; jaStimmen: number; neinStimmen: number;
    sollStaerke: number | null; finalisiertAm: string | null;
    top: { nummer: number; titel: string; sitzung: { titel: string } };
  } | null;
  goMehrheitErreicht?: boolean | null;
  videoErlaubt: boolean;               // § 30 Abs. 2 Nr. 1 (Roadmap Paket 6)
  videoNichtVertraulich: boolean;
  videoBedingungen?: string | null;
  erstelltAm: string;
  aktualisiertAm: string;
}

export interface GeschaeftsordnungErstellen {
  beschlossenAm?: string;
  bemerkung?: string;
  dokumentIds?: string[];
  beschlussId?: string | null;
  videoErlaubt?: boolean;
  videoNichtVertraulich?: boolean;
  videoBedingungen?: string | null;
}

export interface Gremium {
  id: string;
  name: string;
  rechtsgrundlage?: string | null;
  bemerkung?: string | null;
  aktiv: boolean;
  _count?: { sitzungen: number; fremdprotokolle: number };
  erstelltAm: string;
  aktualisiertAm: string;
}

export interface GremiumErstellen {
  name: string;
  rechtsgrundlage?: string;
  bemerkung?: string;
  aktiv?: boolean;
}

export interface GremiumMitglied {
  id: string;
  name: string;
  rolle: Rolle;
}

export interface Fremdprotokoll {
  id: string;
  gremiumId: string;
  gremium: { id: string; name: string };
  datum: string;
  titel: string;
  bemerkung?: string | null;
  vertraulich: boolean;
  dateiname: string;
  dateigroesse: number;
  mimeTyp: string;
  erstelltAm: string;
  aktualisiertAm: string;
}

export type SchulungsStatus = "GEPLANT" | "ABSOLVIERT" | "ABGESAGT";

export interface Qualifikation {
  id: string;
  name: string;
  beschreibung?: string | null;
  gueltigkeitsdauerMonate?: number | null;
  erstelltAm: string;
  aktualisiertAm: string;
}

export interface SchulungsTeilnahme {
  id: string;
  mitarbeiterId: string;
  teilgenommen: boolean;
  mitarbeiter: Mitarbeiter;
}

export interface Schulungstermin {
  id: string;
  qualifikationId: string;
  qualifikation: Qualifikation;
  titel?: string | null;
  datum: string;
  ort?: string | null;
  anbieter?: string | null;
  kosten?: number | null;
  status: SchulungsStatus;
  bemerkung?: string | null;
  teilnehmer: SchulungsTeilnahme[];
  erstelltAm: string;
  aktualisiertAm: string;
}

export interface SchulungsterminErstellen {
  qualifikationId: string;
  titel?: string;
  datum: string;
  ort?: string;
  anbieter?: string;
  kosten?: number;
  status?: SchulungsStatus;
  bemerkung?: string;
  teilnehmerIds?: string[];
}

export interface QualifikationsMatrixZelle {
  qualifikationId: string;
  absolviertAm: string | null;
  gueltigBis: string | null;
  status: "NIE" | "GUELTIG" | "ABGELAUFEN";
}

export interface QualifikationsMatrix {
  qualifikationen: Qualifikation[];
  zeilen: {
    mitarbeiter: { id: string; vorname: string; nachname: string };
    zellen: QualifikationsMatrixZelle[];
  }[];
}

export interface WissensEintragErstellen {
  titel: string;
  inhalt: string;
  inhaltJson?: object | null;
  kategorien?: string[];
  loesung?: string;
  loesungJson?: object | null;
  herkunft?: string;
  quelle?: { sitzungId?: string; topId?: string; protocolBlockId?: string };
}

// ── Module (Admin-Ein/Ausschalter) ──────────────────────────────────
/** Empfänger der Empfangsbestätigung (Backend: lib/empfangsbestaetigung.ts) */
export interface EingangMailsEinstellung {
  hrAdresse:  string;
  smtpAktiv:  boolean;
}

/** Feiertagskalender für die Fristberechnung (§ 193 BGB) */
export interface FeiertagsEinstellung {
  bundesland:      string | null;              // null = nur bundesweite Feiertage
  zusatz:          string[];
  bundeslaender:   Record<string, string>;     // Kürzel → Name
  zusatzFeiertage: Record<string, string>;     // Schlüssel → Beschreibung
  vorschau:        { datum: string; name: string }[];
}

export type ModuleKey = "personalverwaltung" | "betriebsvereinbarungen" | "wissensarchiv" | "ressourcen" | "themensammlung" | "gremien" | "kosten";

export const MODULE_KEYS: ModuleKey[] = [
  "personalverwaltung", "betriebsvereinbarungen", "wissensarchiv", "ressourcen", "themensammlung", "gremien", "kosten",
];

export const MODULE_LABEL: Record<ModuleKey, { name: string; beschreibung: string }> = {
  personalverwaltung:     { name: "Personalverwaltung",     beschreibung: "Eingruppierung, Mitarbeiter-Stammdaten und Schulungsverwaltung/Qualifikationsmatrix" },
  betriebsvereinbarungen: { name: "Betriebsvereinbarungen", beschreibung: "Register aller Betriebsvereinbarungen mit Status und Laufzeit" },
  wissensarchiv:          { name: "Wissensarchiv",          beschreibung: "Interne Problem-Lösungs-Sammlung, teils aus Protokollen extrahiert" },
  ressourcen:             { name: "Ressourcen",              beschreibung: "Externe Links zu Gesetzen, KI-Werkzeugen, Behörden, Vorlagen" },
  themensammlung:         { name: "Themensammlung",          beschreibung: "Auszug aus Protokollen für Öffentlichkeitsarbeit/Mitgliederinfo" },
  gremien:                { name: "Gremien",                 beschreibung: "Andere Gremien (Ausschüsse, JAV, SBV, ...) mit Fremdprotokollen und optional eigenen Sitzungen" },
  kosten:                 { name: "Kosten (§ 40)",           beschreibung: "Jahresübersicht der BR-Kosten: Schulungen, Sachverständige, Anwalt, Einigungsstelle – mit Status und Export" },
};

// ── Kosten des Betriebsrats (§ 40 BetrVG) ─────────────────────────
export type KostenArt = "SCHULUNG" | "SACHVERSTAENDIGER" | "RECHTSANWALT" | "EINIGUNGSSTELLE" | "SACHMITTEL" | "REISEKOSTEN" | "SONSTIGES";
export type KostenStatus = "BEANTRAGT" | "ZUGESAGT" | "BEZAHLT" | "ABGELEHNT";

export const KOSTEN_ART_LABEL: Record<KostenArt, string> = {
  SCHULUNG:          "Schulung (§ 37 Abs. 6/7)",
  SACHVERSTAENDIGER: "Sachverständige (§ 80 Abs. 3)",
  RECHTSANWALT:      "Rechtsanwalt",
  EINIGUNGSSTELLE:   "Einigungsstelle (§ 76a)",
  SACHMITTEL:        "Sachmittel (§ 40 Abs. 2)",
  REISEKOSTEN:       "Reisekosten",
  SONSTIGES:         "Sonstiges",
};

export const KOSTEN_STATUS_LABEL: Record<KostenStatus, string> = {
  BEANTRAGT: "Beantragt", ZUGESAGT: "Zugesagt", BEZAHLT: "Bezahlt", ABGELEHNT: "Abgelehnt",
};

export interface KostenPosten {
  id: string; datum: string; art: KostenArt; bezeichnung: string; empfaenger: string | null;
  betragCent: number; status: KostenStatus; bemerkung: string | null;
  ausSchulung: boolean; schulungsterminId: string | null;
  beschluss: { id: string; antragstext: string; topNummer: number; sitzungTitel: string; sitzungsdatum: string } | null;
  dokument: { id: string; titel: string; sichtbar: boolean } | null;
}

export interface KostenEingabe {
  datum: string; art: Exclude<KostenArt, "SCHULUNG">; bezeichnung: string; empfaenger: string | null;
  betragCent: number; status: KostenStatus; bemerkung: string | null;
  beschlussId: string | null; dokumentId: string | null;
}

export interface KostenJahr {
  jahr: number;
  jahre: number[];
  posten: KostenPosten[];
  summen: { gesamt: number; nachArt: Record<KostenArt, number>; nachStatus: Record<KostenStatus, number> };
  brSchulungen: { id: string; name: string; brSchulung: boolean }[];
}

export function formatEuro(cent: number): string {
  return (cent / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });
}

// ── Hilfsfunktionen ───────────────────────────────────────────────
// Reihenfolge = Anzeigereihenfolge (gleich wie backend/src/lib/kategorien.ts)
export const KATEGORIE_LABEL: Record<Kategorie, string> = {
  ANHOERUNG_99:         "§ 99 BetrVG – Einstellung/Versetzung",
  ANHOERUNG_102:        "§ 102 BetrVG – Kündigung",
  ABMAHNUNG:            "Abmahnung",
  BEWERBUNG:            "Bewerbung",
  BEWERBUNG_ALTERNATIV: "Alternative Bewerbung (§ 99)",
  ZEITMODELL_87:        "§ 87 BetrVG – Zeitmodelländerung",
  BETRIEBSVEREINBARUNG: "Betriebsvereinbarung",
  ARBEITGEBER_INFO:     "Information des Arbeitgebers",
  ARBEITSSCHUTZ:        "Arbeits- und Gesundheitsschutz",
  SCHRIFTVERKEHR:       "Schriftverkehr",
  PROTOKOLL:            "Sitzungsprotokoll",
  GESCHAEFTSORDNUNG:    "Geschäftsordnung",
  SONSTIGES:            "Sonstiges",
};

// Kurzform für die Kategorie-Leiste über der Dokumentliste
export const KATEGORIE_KURZ: Record<Kategorie, string> = {
  ANHOERUNG_99:         "§ 99 Einstellung/Versetzung",
  ANHOERUNG_102:        "§ 102 Kündigung",
  ABMAHNUNG:            "Abmahnung",
  BEWERBUNG:            "Bewerbung",
  BEWERBUNG_ALTERNATIV: "Alt. Bewerbung",
  ZEITMODELL_87:        "§ 87 Zeitmodell",
  BETRIEBSVEREINBARUNG: "Betriebsvereinbarung",
  ARBEITGEBER_INFO:     "Info Arbeitgeber",
  ARBEITSSCHUTZ:        "Arbeitsschutz",
  SCHRIFTVERKEHR:       "Schriftverkehr",
  PROTOKOLL:            "Protokoll",
  GESCHAEFTSORDNUNG:    "Geschäftsordnung",
  SONSTIGES:            "Sonstiges",
};

export function fristFarbe(datum: string): string {
  const tage = Math.ceil((new Date(datum).getTime() - Date.now()) / 86_400_000);
  if (tage < 0)  return "text-red-700 bg-red-50 border-red-200";
  if (tage <= 3) return "text-red-600 bg-red-50 border-red-200";
  if (tage <= 7) return "text-amber-600 bg-amber-50 border-amber-200";
  return "text-green-700 bg-green-50 border-green-200";
}

export function formatDatum(iso: string): string {
  return new Date(iso).toLocaleDateString("de-DE", { day:"2-digit", month:"2-digit", year:"numeric" });
}

export function formatDateigroesse(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
