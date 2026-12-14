import { useEffect, useState, FormEvent } from "react";
import { Link } from "react-router-dom";
import { Loader2, ShieldCheck, Fingerprint, KeyRound } from "lucide-react";
import { startAuthentication, startRegistration, type RegistrationResponseJSON } from "@simplewebauthn/browser";
import { api, ZweiFaktorEinrichtung } from "../lib/api";
import BrDmsLogo from "../components/BrDmsLogo";
import { demoVariante, demoVarianteSetzen, type DemoVariante } from "../demo/variante";
import { CodeFeld, Fehler, QrEinrichtung, Wiederherstellungscodes } from "../components/ZweiFaktorBausteine";

// Ziel nach dem Login (?next=…) nur auf diesem Server zulassen. Erst vollständig auflösen,
// dann den Server vergleichen – eine reine Präfix-Prüfung ließe "/\evil.example" durch,
// das Browser wie "//evil.example" lesen (offene Weiterleitung, z. B. für Phishing).
function sicheresZiel(next: string | null): string {
  if (!next) return "/dashboard";
  try {
    const ziel = new URL(next, window.location.origin);
    if (ziel.origin !== window.location.origin) return "/dashboard";
    return ziel.pathname + ziel.search + ziel.hash;
  } catch {
    return "/dashboard";
  }
}

// Welche Art von Code gerade abgefragt wird – Authenticator-App, RADIUS-Firmen-Token
// (z. B. WatchGuard AuthPoint) oder ein Wiederherstellungscode als Rückfall für alle beide
type Eingabe = "app" | "radius" | "wiederherstellung";

// Schritte nach dem Passwort, wenn die Zwei-Faktor-Anmeldung greift
type Schritt =
  | { art: "passwort" }
  | { art: "code"; zwischenToken: string; sicherheitsschluesselVerfuegbar: boolean; authenticatorAppAktiv: boolean; radiusAktiv: boolean }
  | { art: "einrichten-wahl"; zwischenToken: string; radiusVerfuegbar: boolean }
  | { art: "einrichten-app"; zwischenToken: string; daten: ZweiFaktorEinrichtung; radiusVerfuegbar: boolean }
  | { art: "einrichten-schluessel"; zwischenToken: string; antwort: RegistrationResponseJSON; radiusVerfuegbar: boolean }
  | { art: "einrichten-radius"; zwischenToken: string; radiusVerfuegbar: boolean }
  | { art: "codes"; token: string; codes: string[] };

const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";

const DEMO_VARIANTEN: { wert: DemoVariante; titel: string; text: string }[] = [
  { wert: "angelehnt", titel: "Tarifangelehnt", text: "Eigene Gehaltstabelle, Gruppe 1–6" },
  { wert: "tarif",     titel: "Tarifgebunden",  text: "Flächentarif, EG 1–17" },
];

export default function Login() {
  const [email, setEmail]       = useState(DEMO_MODE ? "demo@beispiel.de" : "");
  const [passwort, setPasswort] = useState(DEMO_MODE ? "demo" : "");
  const [eingeloggtBleiben, setEingeloggtBleiben] = useState(true);
  const [fehler, setFehler]     = useState("");
  const [laden, setLaden]       = useState(false);
  const [schritt, setSchritt]   = useState<Schritt>({ art: "passwort" });
  const [code, setCode]         = useState("");
  // null = nur der Sicherheitsschlüssel-Button (noch kein Code-Formular offen)
  const [eingabeArt, setEingabeArt] = useState<Eingabe | null>(null);
  const [variante, setVariante] = useState<DemoVariante>(() => DEMO_MODE ? demoVariante() : "angelehnt");

  function fertig(token: string) {
    localStorage.setItem("brdms_token", token);
    window.location.href = sicheresZiel(new URLSearchParams(window.location.search).get("next"));
  }

  async function anmelden(e: FormEvent) {
    e.preventDefault();
    setFehler("");
    setLaden(true);
    if (DEMO_MODE) demoVarianteSetzen(variante);
    try {
      const antwort = await api.auth.login(email, passwort, eingeloggtBleiben);
      if (antwort.zweiterFaktor) {
        // App geht vor, sonst RADIUS (beides braucht keine Geste) – sonst nur der Schlüssel-Button
        setEingabeArt(antwort.authenticatorAppAktiv ? "app" : antwort.radiusAktiv ? "radius" : null);
        setSchritt({
          art: "code", zwischenToken: antwort.zwischenToken,
          sicherheitsschluesselVerfuegbar: antwort.sicherheitsschluesselVerfuegbar,
          authenticatorAppAktiv: antwort.authenticatorAppAktiv, radiusAktiv: antwort.radiusAktiv,
        });
      } else if (antwort.einrichtungNoetig) {
        setSchritt({ art: "einrichten-wahl", zwischenToken: antwort.zwischenToken, radiusVerfuegbar: antwort.radiusVerfuegbar });
      } else {
        fertig(antwort.token);
      }
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Anmeldung fehlgeschlagen");
    } finally {
      setLaden(false);
    }
  }

  async function codeSenden(e: FormEvent) {
    e.preventDefault();
    if (schritt.art !== "code") return;
    setFehler("");
    setLaden(true);
    try {
      // App-Code und Wiederherstellungscode laufen über denselben Endpunkt (der unterscheidet
      // selbst); RADIUS hat einen eigenen, weil er live beim Firmen-Server nachfragt.
      const { token, restCodes } = eingabeArt === "radius"
        ? await api.auth.radius(schritt.zwischenToken, code)
        : await api.auth.zweiterFaktor(schritt.zwischenToken, code);
      if (restCodes !== undefined && restCodes <= 3) {
        alert(`Noch ${restCodes} Wiederherstellungscode(s) übrig. Unter „Mein Konto“ kannst du neue erzeugen.`);
      }
      fertig(token);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Anmeldung fehlgeschlagen");
      setCode("");
      if (err instanceof Error && err.message.includes("abgelaufen")) zurueck();
    } finally {
      setLaden(false);
    }
  }

  async function mitSicherheitsschluesselAnmelden() {
    if (schritt.art !== "code") return;
    setFehler("");
    setLaden(true);
    try {
      const optionen = await api.auth.sicherheitsschluesselStart(schritt.zwischenToken);
      const antwort = await startAuthentication({ optionsJSON: optionen });
      const { token } = await api.auth.sicherheitsschluesselAbschliessen(schritt.zwischenToken, antwort);
      fertig(token);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Anmeldung fehlgeschlagen");
      if (err instanceof Error && err.message.includes("abgelaufen")) zurueck();
    } finally {
      setLaden(false);
    }
  }

  // Pflicht-Einrichtung, Alternative zur Authenticator-App: Dongle gleich abfragen,
  // danach nur noch den Namen vergeben (sicherheitsschluessel/abschliessen braucht beides)
  async function sicherheitsschluesselEinrichtenStarten() {
    if (schritt.art !== "einrichten-wahl") return;
    setFehler("");
    setLaden(true);
    try {
      const optionen = await api.auth.einrichtenSicherheitsschluesselStart(schritt.zwischenToken);
      const antwort = await startRegistration({ optionsJSON: optionen });
      setSchritt({ art: "einrichten-schluessel", zwischenToken: schritt.zwischenToken, antwort, radiusVerfuegbar: schritt.radiusVerfuegbar });
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler");
    } finally {
      setLaden(false);
    }
  }

  async function authenticatorAppEinrichtenStarten() {
    if (schritt.art !== "einrichten-wahl") return;
    setFehler("");
    setLaden(true);
    try {
      const daten = await api.auth.einrichtenStart(schritt.zwischenToken);
      setSchritt({ art: "einrichten-app", zwischenToken: schritt.zwischenToken, daten, radiusVerfuegbar: schritt.radiusVerfuegbar });
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler");
    } finally {
      setLaden(false);
    }
  }

  function zurueck() {
    setSchritt({ art: "passwort" });
    setCode("");
    setPasswort("");
    setEingabeArt(null);
  }

  if (schritt.art !== "passwort") {
    return (
      <Rahmen>
        {schritt.art === "code" && (
          <div className="space-y-4">
            <Titel text="Bestätigungscode" />

            {schritt.sicherheitsschluesselVerfuegbar && (
              <button
                type="button"
                disabled={laden}
                onClick={mitSicherheitsschluesselAnmelden}
                className={`w-full flex items-center justify-center gap-1.5 disabled:opacity-60 font-medium py-2 rounded-lg transition-colors ${
                  eingabeArt !== null
                    ? "border border-gray-300 text-sm text-gray-700 hover:bg-gray-50"
                    : "bg-[rgb(var(--accent))] hover:brightness-90 text-white"
                }`}
              >
                <Fingerprint size={15} /> Mit Sicherheitsschlüssel anmelden
              </button>
            )}

            {schritt.sicherheitsschluesselVerfuegbar && eingabeArt === null && (
              <button type="button" onClick={() => setEingabeArt("wiederherstellung")} className="w-full text-sm text-gray-500 hover:underline">
                Stattdessen Wiederherstellungscode eingeben
              </button>
            )}

            {eingabeArt !== null && (
              <form onSubmit={codeSenden} className="space-y-4">
                <p className="text-sm text-gray-600">
                  {eingabeArt === "wiederherstellung"
                    ? "Einen deiner Wiederherstellungscodes eingeben – er ist danach verbraucht."
                    : eingabeArt === "radius"
                    ? "Den Code von deinem WatchGuard-/RADIUS-Token eingeben."
                    : "Den 6-stelligen Code aus deiner Authenticator-App eingeben."}
                </p>
                <CodeFeld key={eingabeArt} wert={code} onAendern={setCode}
                  wiederherstellung={eingabeArt === "wiederherstellung"} radius={eingabeArt === "radius"} />
                <button
                  type="submit"
                  disabled={laden || !code.trim()}
                  className="w-full bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white font-medium py-2 rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {laden && <Loader2 size={16} className="animate-spin" />}
                  Anmelden
                </button>
                {(schritt.authenticatorAppAktiv || schritt.radiusAktiv) && (
                  <div className="flex justify-end flex-wrap gap-x-3 gap-y-1 text-sm">
                    {schritt.authenticatorAppAktiv && eingabeArt !== "app" && (
                      <button type="button" onClick={() => { setEingabeArt("app"); setCode(""); setFehler(""); }}
                        className="text-[rgb(var(--accent))] hover:underline">Code aus der App</button>
                    )}
                    {schritt.radiusAktiv && eingabeArt !== "radius" && (
                      <button type="button" onClick={() => { setEingabeArt("radius"); setCode(""); setFehler(""); }}
                        className="text-[rgb(var(--accent))] hover:underline">WatchGuard-Token</button>
                    )}
                    {eingabeArt !== "wiederherstellung" && (
                      <button type="button" onClick={() => { setEingabeArt("wiederherstellung"); setCode(""); setFehler(""); }}
                        className="text-[rgb(var(--accent))] hover:underline">
                        {eingabeArt === "app" ? "Handy nicht zur Hand?" : "Wiederherstellungscode"}
                      </button>
                    )}
                  </div>
                )}
              </form>
            )}

            {fehler && <Fehler text={fehler} />}
            <button type="button" onClick={zurueck} className="text-sm text-gray-500 hover:underline">Zurück</button>
          </div>
        )}

        {schritt.art === "einrichten-wahl" && (
          <div className="space-y-4">
            <Titel text="Zwei-Faktor-Anmeldung einrichten" />
            <p className="text-sm text-gray-600">
              Für deine Rolle ist ein zweiter Faktor Pflicht. Wähle, womit du dich künftig zusätzlich zum Passwort bestätigst.
            </p>
            <button type="button" disabled={laden} onClick={authenticatorAppEinrichtenStarten}
              className="w-full flex items-center justify-center gap-1.5 border border-gray-300 rounded-lg py-2.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-60">
              <ShieldCheck size={15} /> Authenticator-App
            </button>
            <button type="button" disabled={laden} onClick={sicherheitsschluesselEinrichtenStarten}
              className="w-full flex items-center justify-center gap-1.5 border border-gray-300 rounded-lg py-2.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-60">
              <Fingerprint size={15} /> Sicherheitsschlüssel
            </button>
            {schritt.radiusVerfuegbar && (
              <button type="button" disabled={laden} onClick={() => setSchritt({ art: "einrichten-radius", zwischenToken: schritt.zwischenToken, radiusVerfuegbar: true })}
                className="w-full flex items-center justify-center gap-1.5 border border-gray-300 rounded-lg py-2.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-60">
                <KeyRound size={15} /> WatchGuard-/RADIUS-Token
              </button>
            )}
            {fehler && <Fehler text={fehler} />}
            <button type="button" onClick={zurueck} className="text-sm text-gray-500 hover:underline">Abbrechen</button>
          </div>
        )}

        {schritt.art === "einrichten-radius" && (
          <div className="space-y-4">
            <Titel text="WatchGuard-/RADIUS-Token einrichten" />
            <form
              onSubmit={async e => {
                e.preventDefault();
                if (schritt.art !== "einrichten-radius") return;
                setFehler("");
                setLaden(true);
                try {
                  const r = await api.auth.einrichtenRadiusBestaetigen(schritt.zwischenToken, code);
                  setSchritt({ art: "codes", token: r.token, codes: r.wiederherstellungscodes });
                } catch (err) {
                  setFehler(err instanceof Error ? err.message : "Fehler");
                  setCode("");
                } finally {
                  setLaden(false);
                }
              }}
              className="space-y-4"
            >
              <p className="text-sm text-gray-600">
                Dein Firmen-Token existiert schon – zur Bestätigung einmal den aktuellen Code eingeben.
              </p>
              <CodeFeld wert={code} onAendern={setCode} radius />
              {fehler && <Fehler text={fehler} />}
              <button type="submit" disabled={laden || !code.trim()}
                className="w-full bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white font-medium py-2 rounded-lg transition-colors flex items-center justify-center gap-2">
                {laden && <Loader2 size={16} className="animate-spin" />} Bestätigen
              </button>
            </form>
            <button type="button" onClick={() => { setCode(""); setSchritt({ art: "einrichten-wahl", zwischenToken: schritt.zwischenToken, radiusVerfuegbar: schritt.radiusVerfuegbar }); }}
              className="text-sm text-gray-500 hover:underline">Zurück zur Auswahl</button>
          </div>
        )}

        {schritt.art === "einrichten-app" && (
          <div className="space-y-4">
            <Titel text="Authenticator-App einrichten" />
            <QrEinrichtung
              daten={schritt.daten}
              onBestaetigen={async c => {
                const r = await api.auth.einrichtenBestaetigen(schritt.zwischenToken, c);
                setSchritt({ art: "codes", token: r.token, codes: r.wiederherstellungscodes });
              }}
            />
            <button type="button" onClick={() => setSchritt({ art: "einrichten-wahl", zwischenToken: schritt.zwischenToken, radiusVerfuegbar: schritt.radiusVerfuegbar })}
              className="text-sm text-gray-500 hover:underline">Zurück zur Auswahl</button>
          </div>
        )}

        {schritt.art === "einrichten-schluessel" && (
          <div className="space-y-4">
            <Titel text="Sicherheitsschlüssel einrichten" />
            <SicherheitsschluesselNameForm
              onAbsenden={async name => {
                const r = await api.auth.einrichtenSicherheitsschluesselAbschliessen(schritt.zwischenToken, schritt.antwort, name);
                setSchritt({ art: "codes", token: r.token, codes: r.wiederherstellungscodes });
              }}
            />
            <button type="button" onClick={() => setSchritt({ art: "einrichten-wahl", zwischenToken: schritt.zwischenToken, radiusVerfuegbar: schritt.radiusVerfuegbar })}
              className="text-sm text-gray-500 hover:underline">Abbrechen</button>
          </div>
        )}

        {schritt.art === "codes" && (
          <div className="space-y-4">
            <Titel text="Wiederherstellungscodes" />
            <Wiederherstellungscodes codes={schritt.codes} onFertig={() => fertig(schritt.token)} fertigText="Weiter zu BR-DMS" />
          </div>
        )}
      </Rahmen>
    );
  }

  return (
    <Rahmen>
        <h1 className="text-2xl font-semibold text-gray-900">Willkommen zurück</h1>
        <p className="text-sm text-gray-500 mt-1 mb-6">Melde dich mit deinem BR-DMS-Konto an.</p>

        {DEMO_MODE && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs px-3 py-2 rounded-lg mb-4">
            Online-Demo mit Beispieldaten – einfach auf „Anmelden“ klicken, es wird nichts dauerhaft gespeichert.
          </div>
        )}

        {DEMO_MODE && (
          <fieldset className="mb-4">
            <legend className="block text-sm font-medium text-gray-700 mb-1">Beispielbetrieb</legend>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_VARIANTEN.map(v => (
                <label
                  key={v.wert}
                  className={`cursor-pointer rounded-lg border px-3 py-2 text-xs has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-400 ${variante === v.wert ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-gray-300"}`}
                >
                  <input type="radio" name="demo-variante" value={v.wert} checked={variante === v.wert} onChange={() => setVariante(v.wert)} className="sr-only" />
                  <span className="block font-medium text-gray-900">{v.titel}</span>
                  <span className="block text-gray-500">{v.text}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <form onSubmit={anmelden} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
              E-Mail oder Benutzername
            </label>
            <input
              id="email"
              name="email"
              type="text"
              autoComplete="username"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoFocus
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-hidden focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
              placeholder="name oder name@beispiel.de"
            />
          </div>

          <div>
            <label htmlFor="passwort" className="block text-sm font-medium text-gray-700 mb-1">
              Passwort
            </label>
            <input
              id="passwort"
              name="passwort"
              type="password"
              autoComplete="current-password"
              value={passwort}
              onChange={e => setPasswort(e.target.value)}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-hidden focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={eingeloggtBleiben}
              onChange={e => setEingeloggtBleiben(e.target.checked)}
              className="rounded-sm border-gray-300 text-[rgb(var(--accent))]"
            />
            <span className="text-sm text-gray-600">Eingeloggt bleiben</span>
          </label>

          {fehler && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded-lg">
              {fehler}
            </div>
          )}

          <button
            type="submit"
            disabled={laden}
            className="w-full bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white font-medium py-2 rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            {laden && <Loader2 size={16} className="animate-spin" />}
            Anmelden
          </button>

          <div className="text-center">
            <Link to="/passwort-vergessen" className="text-[rgb(var(--accent))] text-sm hover:underline">
              Passwort vergessen?
            </Link>
          </div>
        </form>

        <p className="text-center text-sm text-gray-500 mt-6">
          Kein BR-Mitglied?{" "}
          <Link to="/kummerkasten" className="font-medium text-gray-900 hover:underline">Zum Kummerkasten</Link>
        </p>
        {DEMO_MODE && (
          <p className="text-center text-xs text-gray-400 mt-2 space-x-3">
            <a href="https://br-dms.de/impressum.html" target="_blank" rel="noopener" className="hover:underline">Impressum</a>
            <a href="https://br-dms.de/datenschutz.html" target="_blank" rel="noopener" className="hover:underline">Datenschutz</a>
          </p>
        )}
    </Rahmen>
  );
}

// Zweigeteilte Seite: links die dunkle Markenfläche (ab mittlerer Breite),
// rechts der jeweilige Schritt. Auf dem Handy bleibt nur das Logo über dem Formular.
function Rahmen({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid md:grid-cols-2 bg-white">
      <aside className="hidden md:flex relative overflow-hidden flex-col justify-between bg-[rgb(var(--sidebar-bg))] text-[rgb(var(--sidebar-text))] p-10 lg:p-14">
        <div aria-hidden="true" className="pointer-events-none absolute -right-32 -bottom-32 w-[26rem] h-[26rem] rounded-full border-[56px] border-white/[.04]" />
        <BrDmsLogo height={36} className="self-start text-white" />
        <div className="relative max-w-md">
          <WechselnderSpruch />
          <div className="mt-10 flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm">
            <span className="grid place-items-center w-8 h-8 rounded-lg bg-brand-red/20 text-[#ff8a9b] shrink-0">
              <ShieldCheck size={16} />
            </span>
            <span>
              <span className="block font-medium text-white">Zwei-Faktor-Schutz</span>
              <span className="text-[rgb(var(--sidebar-text-muted))]">Für Vorsitz und Stellvertretung Pflicht.</span>
            </span>
          </div>
        </div>
        <p className="relative text-xs text-[rgb(var(--sidebar-text-muted))]">Open Source · AGPL-3.0</p>
      </aside>

      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm">
          <div className="md:hidden mb-8">
            <BrDmsLogo height={32} className="text-gray-900" />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

// \u00AD = Trennstelle nur an der Wortfuge, sonst wird nicht getrennt.
// Sprüche der Spruch-Sticker und Ansteck-Buttons von der Website (br-dms-website/tools/spruchsticker.py)
const SPRUECHE = [
  "Nein, das ist mitbestimmungs\u00ADpflichtig.",
  "Ich berufe mich auf Paragraph 87.",
  "Betriebsrat: Mitbestimmung ist keine Bitte.",
  "Ohne uns geht es nicht.",
  "§ 87 Absatz 1 – unser Lieblings\u00ADparagraph.",
  "Erst fragen, dann handeln. Mitbestimmung eben.",
  "Ich lese das Kleingedruckte – beruflich.",
  "Zustimmungs\u00ADvorbehalt – unser Lebensmotto.",
  "Mitbestimmung ist kein Kann, sondern ein Muss.",
  "Betriebsrat: offiziell lästig, gesetzlich notwendig.",
  "Wir vertreten euch, auch wenn ihr's nicht merkt.",
  "Unser Veto, euer Problem.",
  "Fragen kostet nichts, nicht fragen schon.",
  "Keine Überstunde ohne unsere Unterschrift.",
];

// Zeigt einen zufälligen Spruch und blendet alle paar Sekunden zum nächsten über.
// Wer reduzierte Bewegung eingestellt hat, bekommt einen festen Spruch.
function WechselnderSpruch() {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * SPRUECHE.length));
  const [sichtbar, setSichtbar] = useState(true);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let ausblenden: number | undefined;
    const takt = window.setInterval(() => {
      setSichtbar(false);
      ausblenden = window.setTimeout(() => {
        setIndex(i => (i + 1 + Math.floor(Math.random() * (SPRUECHE.length - 1))) % SPRUECHE.length);
        setSichtbar(true);
      }, 400);
    }, 7000);
    return () => { window.clearInterval(takt); window.clearTimeout(ausblenden); };
  }, []);

  return (
    <figure>
      <div className="w-14 h-1 rounded-full bg-brand-red mb-6" />
      <blockquote
        lang="de"
        aria-live="off"
        className={`min-h-[7.5rem] text-3xl lg:text-4xl font-semibold leading-tight text-balance transition-opacity duration-400 ${sichtbar ? "opacity-100" : "opacity-0"}`}
      >
        „{SPRUECHE[index]}“
      </blockquote>
    </figure>
  );
}

function Titel({ text }: { text: string }) {
  return (
    <h1 className="font-semibold text-gray-900 flex items-center gap-2">
      <ShieldCheck size={18} className="text-[rgb(var(--accent))]" /> {text}
    </h1>
  );
}

/** Name für den gerade registrierten Sicherheitsschlüssel – letzter Schritt vor den Wiederherstellungscodes */
function SicherheitsschluesselNameForm({ onAbsenden }: { onAbsenden: (name: string) => Promise<void> }) {
  const [name, setName]     = useState("");
  const [laden, setLaden]   = useState(false);
  const [fehler, setFehler] = useState("");

  async function absenden(e: FormEvent) {
    e.preventDefault();
    setFehler("");
    setLaden(true);
    try {
      await onAbsenden(name.trim());
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler");
    } finally {
      setLaden(false);
    }
  }

  return (
    <form onSubmit={absenden} className="space-y-4">
      <p className="text-sm text-gray-600">Schlüssel erkannt. Wie soll er heißen (z. B. „Yubikey Büro“)?</p>
      <input
        value={name} onChange={e => setName(e.target.value)} required autoFocus maxLength={60}
        placeholder="Name des Schlüssels"
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
      />
      {fehler && <Fehler text={fehler} />}
      <button
        type="submit"
        disabled={laden || !name.trim()}
        className="w-full bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white font-medium py-2 rounded-lg transition-colors flex items-center justify-center gap-2"
      >
        {laden && <Loader2 size={16} className="animate-spin" />} Fertig
      </button>
    </form>
  );
}
