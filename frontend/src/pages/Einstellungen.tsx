import { useEffect, useRef, useState, FormEvent } from "react";
import { Settings, Save, Loader2, RotateCcw, Users, Clock, FileText, Upload, Trash2, Palette, Download, FolderOpen, CheckCircle2, XCircle, Puzzle, Scale, RefreshCw, AlertTriangle, Edit3, Plus, Star } from "lucide-react";
import { api, ROLLE_LABEL, ZweiFaktorRichtlinie, RadiusKonfiguration, WatchfolderLogEintrag, Aufbewahrungsregel, ProtokollEinstellungen, KATEGORIE_LABEL, DesignEinstellungen, Rolle, ModuleKey, MODULE_KEYS, MODULE_LABEL, GesetzStatus, Geschlecht, Zeitmodell, FeiertagsEinstellung, EingangMailsEinstellung, EntgeltsystemAntwort, Amtszeit, EinladungDetail, EINLADUNG_DETAIL_LABEL, EINLADUNG_DETAIL_HINWEIS, Signatur, SignaturStandard, VideoLinks } from "../lib/api";
import BenutzerVerwaltung from "./Benutzer";

type Tab = "fristen" | "benutzer" | "protokoll" | "design" | "system" | "module" | "gesetze" | "amtsuebergabe";

function tageZuText(tage: number): string {
  if (tage % 365 === 0) return `${tage / 365} Jahr${tage / 365 !== 1 ? "e" : ""}`;
  if (tage % 30 === 0)  return `${tage / 30} Monat${tage / 30 !== 1 ? "e" : ""}`;
  return `${tage} Tage`;
}

function RegelZeile({
  regel,
  onGespeichert,
}: {
  regel: Aufbewahrungsregel;
  onGespeichert: (r: Aufbewahrungsregel) => void;
}) {
  const [bearbeiten, setBearbeiten] = useState(false);
  const [tage, setTage]             = useState(String(regel.tage));
  const [rg, setRg]                 = useState(regel.rechtsgrundlage ?? "");
  const [beschr, setBeschr]         = useState(regel.beschreibung ?? "");
  const [laden, setLaden]           = useState(false);
  const [fehler, setFehler]         = useState("");

  async function speichern() {
    const tageZahl = parseInt(tage, 10);
    if (!tageZahl || tageZahl < 1) { setFehler("Muss mindestens 1 Tag sein"); return; }
    setFehler(""); setLaden(true);
    try {
      const neu = await api.einstellungen.aufbewahrungSpeichern(regel.kategorie, {
        tage:            tageZahl,
        rechtsgrundlage: rg || undefined,
        beschreibung:    beschr || undefined,
      });
      onGespeichert({ ...neu, istStandard: false });
      setBearbeiten(false);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler");
    } finally {
      setLaden(false);
    }
  }

  if (!bearbeiten) {
    return (
      <tr className="hover:bg-gray-50 transition-colors">
        <td className="px-4 py-3">
          <p className="text-sm font-medium text-gray-900">{KATEGORIE_LABEL[regel.kategorie as keyof typeof KATEGORIE_LABEL] ?? regel.kategorie}</p>
          {regel.beschreibung && <p className="text-xs text-gray-400 mt-0.5">{regel.beschreibung}</p>}
        </td>
        <td className="px-4 py-3 hidden sm:table-cell">
          <span className="text-sm text-gray-800 font-medium">{tageZuText(regel.tage)}</span>
          <span className="text-xs text-gray-400 ml-1">({regel.tage} Tage)</span>
        </td>
        <td className="px-4 py-3 text-sm text-gray-500 hidden md:table-cell">{regel.rechtsgrundlage ?? "—"}</td>
        <td className="px-4 py-3 hidden sm:table-cell">
          {regel.istStandard ? (
            <span className="text-xs text-gray-400 italic">Standardwert</span>
          ) : (
            <span className="text-xs text-[rgb(var(--accent))] font-medium">Angepasst</span>
          )}
        </td>
        <td className="px-4 py-3">
          <button
            onClick={() => setBearbeiten(true)}
            className="text-sm text-[rgb(var(--accent))] hover:brightness-75 font-medium"
          >
            Bearbeiten
          </button>
        </td>
      </tr>
    );
  }

  return (
    <tr className="bg-[rgb(var(--accent)/0.05)]">
      <td className="px-4 py-3" colSpan={5}>
        <p className="text-sm font-semibold text-gray-800 mb-3">
          {KATEGORIE_LABEL[regel.kategorie as keyof typeof KATEGORIE_LABEL] ?? regel.kategorie}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Aufbewahrungsfrist (Tage) *</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="1"
                value={tage}
                onChange={e => setTage(e.target.value)}
                className="w-28 border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-hidden focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
              />
              {tage && parseInt(tage) > 0 && (
                <span className="text-xs text-gray-500">= {tageZuText(parseInt(tage))}</span>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-1">365 = 1 Jahr · 730 = 2 Jahre</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Rechtsgrundlage</label>
            <input
              value={rg}
              onChange={e => setRg(e.target.value)}
              placeholder="z. B. § 99 BetrVG"
              className="w-full border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-hidden focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Beschreibung (optional)</label>
            <input
              value={beschr}
              onChange={e => setBeschr(e.target.value)}
              placeholder="z. B. Personalakte Kündigung"
              className="w-full border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-hidden focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
            />
          </div>
        </div>
        {fehler && <p className="text-xs text-red-600 mb-2">{fehler}</p>}
        <div className="flex gap-2">
          <button
            onClick={speichern}
            disabled={laden}
            className="flex items-center gap-1.5 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-50 text-white text-sm px-3 py-1.5 rounded-lg"
          >
            {laden ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            Speichern
          </button>
          <button
            onClick={() => { setBearbeiten(false); setTage(String(regel.tage)); setRg(regel.rechtsgrundlage ?? ""); setBeschr(regel.beschreibung ?? ""); setFehler(""); }}
            className="flex items-center gap-1.5 border border-gray-300 text-gray-600 hover:bg-gray-100 text-sm px-3 py-1.5 rounded-lg"
          >
            <RotateCcw size={13} /> Abbrechen
          </button>
        </div>
      </td>
    </tr>
  );
}

// ── Protokoll-Tab ─────────────────────────────────────────────────
const PROTOKOLL_DEFAULTS: ProtokollEinstellungen = {
  kopfzeile:            "Betriebsrat",
  unterzeile:           "Internes Dokumentenmanagementsystem",
  farbe:                "#1e40af",
  fusszeile:            "BR-DMS – Vertraulich",
  unterschrift_vorsitz: "Vorsitzende/r des Betriebsrats",
  unterschrift_zeuge:   "Betriebsratsmitglied (Protokollzeugin/-zeuge)",
  unterschrift_ort:     "",
  kopfzeile_layout:     "logo_links",
  fusszeile_layout:     "text_links",
  hat_logo:             "false",
};

// ── Layout-Picker Vorschauen ──────────────────────────────────────
function KopfzeileVorschau({ typ, farbe }: { typ: string; farbe: string }) {
  return (
    <svg viewBox="0 0 110 52" className="w-full" style={{ display: "block" }}>
      <rect width="110" height="52" fill="#f9fafb" rx="3" />
      {typ === "logo_links" && <>
        <rect x="3" y="4" width="18" height="18" rx="2" fill="#e5e7eb" />
        <rect x="24" y="5"  width="36" height="4" rx="1" fill={farbe} />
        <rect x="24" y="13" width="26" height="3" rx="1" fill="#d1d5db" />
        <rect x="24" y="19" width="20" height="2" rx="1" fill="#e5e7eb" />
      </>}
      {typ === "logo_rechts" && <>
        <rect x="3"  y="4"  width="3"  height="18" rx="1" fill={farbe} />
        <rect x="9"  y="5"  width="36" height="4"  rx="1" fill={farbe} />
        <rect x="9"  y="13" width="26" height="3"  rx="1" fill="#d1d5db" />
        <rect x="9"  y="19" width="20" height="2"  rx="1" fill="#e5e7eb" />
        <rect x="52" y="4"  width="18" height="18" rx="2" fill="#e5e7eb" />
      </>}
      {typ === "balken" && <>
        <rect x="3" y="4"  width="4"  height="18" rx="1" fill={farbe} />
        <rect x="11" y="5"  width="36" height="4"  rx="1" fill={farbe} />
        <rect x="11" y="13" width="26" height="3"  rx="1" fill="#d1d5db" />
        <rect x="11" y="19" width="20" height="2"  rx="1" fill="#e5e7eb" />
      </>}
      {/* Badge rechts */}
      <rect x="79" y="4" width="28" height="10" rx="2" fill={farbe} opacity="0.7" />
      {/* Trennlinie */}
      <line x1="3" y1="30" x2="107" y2="30" stroke="#e2e8f0" strokeWidth="1" />
      {/* Titelzeile */}
      <rect x="3" y="34" width="50" height="4" rx="1" fill="#374151" />
    </svg>
  );
}

function FusszeilleVorschau({ typ, farbe }: { typ: string; farbe: string }) {
  return (
    <svg viewBox="0 0 110 28" className="w-full" style={{ display: "block" }}>
      <rect width="110" height="28" fill="#f9fafb" rx="3" />
      <line x1="3" y1="10" x2="107" y2="10" stroke="#e2e8f0" strokeWidth="1" />
      {typ === "text_links" && <>
        <rect x="3"  y="14" width="45" height="3" rx="1" fill="#9ca3af" />
        <rect x="80" y="14" width="27" height="3" rx="1" fill="#9ca3af" />
      </>}
      {typ === "text_rechts" && <>
        <rect x="3"  y="14" width="27" height="3" rx="1" fill="#9ca3af" />
        <rect x="62" y="14" width="45" height="3" rx="1" fill="#9ca3af" />
      </>}
    </svg>
  );
}

function ProtokollTab() {
  const [einstellungen, setEinstellungen] = useState<ProtokollEinstellungen>(PROTOKOLL_DEFAULTS);
  const [laden, setLaden]   = useState(true);
  const [fehler, setFehler] = useState("");
  const [gespeichert, setGespeichert] = useState(false);
  const [speichern, setSpeichern] = useState(false);
  const [logoLaden, setLogoLaden] = useState(false);
  const [logoKey, setLogoKey] = useState(0);
  const dateiInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.einstellungen.protokoll()
      .then(setEinstellungen)
      .catch(() => setFehler("Serververbindung fehlgeschlagen – Standardwerte werden angezeigt. Bitte prüfe ob 'prisma db push' ausgeführt wurde."))
      .finally(() => setLaden(false));
  }, []);

  function aendern(feld: keyof Omit<ProtokollEinstellungen, "hat_logo">, wert: string) {
    setEinstellungen(prev => ({ ...prev, [feld]: wert }));
    setGespeichert(false);
  }

  async function speichernKlick() {
    setFehler(""); setSpeichern(true);
    try {
      const { hat_logo: _, ...daten } = einstellungen;
      await api.einstellungen.protokollSpeichern(daten);
      setGespeichert(true);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler beim Speichern");
    } finally {
      setSpeichern(false);
    }
  }

  async function logoHochladen(e: React.ChangeEvent<HTMLInputElement>) {
    const datei = e.target.files?.[0];
    if (!datei) return;
    const formData = new FormData();
    formData.append("file", datei);
    setLogoLaden(true); setFehler("");
    try {
      await api.einstellungen.logoHochladen(formData);
      setEinstellungen(prev => prev ? { ...prev, hat_logo: "true" } : prev);
      setLogoKey(k => k + 1);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler beim Hochladen");
    } finally {
      setLogoLaden(false);
      if (dateiInputRef.current) dateiInputRef.current.value = "";
    }
  }

  async function logoLoeschen() {
    setLogoLaden(true); setFehler("");
    try {
      await api.einstellungen.logoLoeschen();
      setEinstellungen(prev => prev ? { ...prev, hat_logo: "false" } : prev);
      setLogoKey(k => k + 1);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler beim Löschen");
    } finally {
      setLogoLaden(false);
    }
  }

  const feld = (label: string, key: keyof Omit<ProtokollEinstellungen, "hat_logo">, placeholder?: string) => (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      <input
        value={einstellungen?.[key] ?? ""}
        onChange={e => aendern(key, e.target.value)}
        placeholder={placeholder}
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-hidden focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
      />
    </div>
  );

  if (laden) return (
    <div className="flex items-center justify-center h-32 text-gray-400">
      <Loader2 className="animate-spin mr-2" size={18} /> Laden…
    </div>
  );

  return (
    <div className="space-y-6">
      {fehler && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-3 text-sm text-yellow-800">
          {fehler}
        </div>
      )}

      {/* Logo */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h2 className="font-semibold text-gray-800 mb-1">Logo im Protokoll-Kopf</h2>
        <p className="text-sm text-gray-500 mb-4">Erscheint nur im Kopf der PDFs (PNG oder JPG, max. 2 MB) – im System bleibt das BR-DMS-Logo.</p>

        <div className="flex items-center gap-4">
          {einstellungen.hat_logo === "true" ? (
            <>
              <img
                key={logoKey}
                src={`${api.einstellungen.logoUrl()}?v=${logoKey}`}
                alt="Logo"
                className="h-16 w-auto border border-gray-200 rounded-lg p-1 object-contain"
              />
              <button
                onClick={logoLoeschen}
                disabled={logoLaden}
                className="flex items-center gap-1.5 border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50 text-sm px-3 py-1.5 rounded-lg"
              >
                {logoLaden ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                Logo entfernen
              </button>
            </>
          ) : (
            <p className="text-sm text-gray-400 italic">Kein Logo hinterlegt – es wird ein farbiger Balken angezeigt.</p>
          )}
          <input ref={dateiInputRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={logoHochladen} />
          <button
            onClick={() => dateiInputRef.current?.click()}
            disabled={logoLaden}
            className="flex items-center gap-1.5 border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-50 text-sm px-3 py-1.5 rounded-lg"
          >
            {logoLaden ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
            {einstellungen.hat_logo === "true" ? "Logo ersetzen" : "Logo hochladen"}
          </button>
        </div>
      </div>

      {/* Layout-Picker */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h2 className="font-semibold text-gray-800 mb-1">Layout</h2>
        <p className="text-sm text-gray-500 mb-4">Anordnung von Logo, Text und Seitenzahl in Kopf- und Fußzeile.</p>

        <p className="text-xs font-medium text-gray-600 mb-2 uppercase tracking-wide">Kopfzeile</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
          {([
            { wert: "logo_links",  label: "Logo links" },
            { wert: "logo_rechts", label: "Logo rechts" },
            { wert: "balken",      label: "Kein Logo" },
          ] as const).map(({ wert, label }) => (
            <button
              key={wert}
              onClick={() => aendern("kopfzeile_layout", wert)}
              className={`rounded-lg border-2 p-2 text-left transition-colors ${
                einstellungen.kopfzeile_layout === wert
                  ? "border-[rgb(var(--accent))] bg-[rgb(var(--accent)/0.1)]"
                  : "border-gray-200 hover:border-gray-300"
              }`}
            >
              <KopfzeileVorschau typ={wert} farbe={einstellungen.farbe} />
              <p className={`text-xs text-center mt-1.5 font-medium ${
                einstellungen.kopfzeile_layout === wert ? "text-accent" : "text-gray-500"
              }`}>{label}</p>
            </button>
          ))}
        </div>

        <p className="text-xs font-medium text-gray-600 mb-2 uppercase tracking-wide">Fußzeile</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {([
            { wert: "text_links",  label: "Bezeichnung links · Seite rechts" },
            { wert: "text_rechts", label: "Seite links · Bezeichnung rechts" },
          ] as const).map(({ wert, label }) => (
            <button
              key={wert}
              onClick={() => aendern("fusszeile_layout", wert)}
              className={`rounded-lg border-2 p-2 text-left transition-colors ${
                einstellungen.fusszeile_layout === wert
                  ? "border-[rgb(var(--accent))] bg-[rgb(var(--accent)/0.1)]"
                  : "border-gray-200 hover:border-gray-300"
              }`}
            >
              <FusszeilleVorschau typ={wert} farbe={einstellungen.farbe} />
              <p className={`text-xs text-center mt-1.5 font-medium ${
                einstellungen.fusszeile_layout === wert ? "text-accent" : "text-gray-500"
              }`}>{label}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Texte & Farbe */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h2 className="font-semibold text-gray-800 mb-1">Kopfzeile & Farbe</h2>
        <p className="text-sm text-gray-500 mb-4">Erscheint im Briefkopf aller generierten PDFs.</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          {feld("Kopfzeile (groß)", "kopfzeile", "z. B. Betriebsrat")}
          {feld("Unterzeile (klein)", "unterzeile", "z. B. Firma XY GmbH")}
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Akzentfarbe</label>
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={einstellungen?.farbe ?? "#1e40af"}
              onChange={e => aendern("farbe", e.target.value)}
              className="h-9 w-16 rounded-lg border border-gray-300 cursor-pointer p-0.5"
            />
            <input
              value={einstellungen?.farbe ?? ""}
              onChange={e => aendern("farbe", e.target.value)}
              placeholder="#1e40af"
              className="w-32 border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-hidden focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
            />
            <span className="text-xs text-gray-400">Wird für Überschriften, Trennlinien und den Badge verwendet.</span>
          </div>
        </div>
      </div>

      {/* Fußzeile & Unterschriften */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h2 className="font-semibold text-gray-800 mb-1">Fußzeile & Unterschriften</h2>
        <p className="text-sm text-gray-500 mb-4">Text für Fußzeile und Unterschriftslinien im PDF.</p>

        <div className="grid grid-cols-1 gap-4">
          {feld("Fußzeilen-Text", "fusszeile", "z. B. BR-DMS – Vertraulich")}
          {feld("Unterschrift Vorsitz", "unterschrift_vorsitz", "z. B. Vorsitzende/r des Betriebsrats")}
          {feld("Unterschrift Zeuge/Zeugin", "unterschrift_zeuge", "z. B. Betriebsratsmitglied (Protokollzeugin/-zeuge)")}
          {feld("Ort bei der Unterschrift", "unterschrift_ort", "z. B. Musterstadt – leer lassen für nur das Datum")}
        </div>
      </div>

      {/* Aktionsleiste */}
      {gespeichert && <p className="text-sm text-green-600">Gespeichert. Gilt für alle neu generierten PDFs.</p>}
      <div className="flex justify-end">
        <button
          onClick={speichernKlick}
          disabled={speichern}
          className="flex items-center gap-2 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-50 text-white px-5 py-2 rounded-lg text-sm font-medium"
        >
          {speichern ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Speichern
        </button>
      </div>
    </div>
  );
}

// ── Design Tab ────────────────────────────────────────────────────
const THEMES: { name: string; sidebar: string; accent: string; text: string; bg: string }[] = [
  { name: "Board",     sidebar: "#222327", accent: "#222327", text: "#222327", bg: "#f3f3f4" },
  { name: "Board Rot", sidebar: "#222327", accent: "#c8102e", text: "#222327", bg: "#f3f3f4" },
  { name: "Ozean",     sidebar: "#1e3a5f", accent: "#2563eb", text: "#111827", bg: "#f9fafb" },
  { name: "Schiefer",  sidebar: "#1e293b", accent: "#0ea5e9", text: "#111827", bg: "#f8fafc" },
  { name: "Wald",      sidebar: "#14532d", accent: "#16a34a", text: "#111827", bg: "#f0fdf4" },
  { name: "Weinrot",   sidebar: "#4c0519", accent: "#e11d48", text: "#111827", bg: "#fff1f2" },
  { name: "Bernstein", sidebar: "#451a03", accent: "#d97706", text: "#111827", bg: "#fffbeb" },
  { name: "Violett",   sidebar: "#2e1065", accent: "#7c3aed", text: "#111827", bg: "#faf5ff" },
  { name: "Graphit",   sidebar: "#18181b", accent: "#6366f1", text: "#111827", bg: "#fafafa" },
  { name: "Indigo",    sidebar: "#1e1b4b", accent: "#4f46e5", text: "#111827", bg: "#eef2ff" },
];

function ThemeKarte({ theme, aktiv, onClick }: { theme: typeof THEMES[0]; aktiv: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-xl border-2 p-1.5 transition-all hover:scale-105 ${
        aktiv ? "border-[rgb(var(--accent))] ring-2 ring-[rgb(var(--accent)/0.3)]" : "border-gray-200 hover:border-gray-300"
      }`}
    >
      <div className="flex h-12 rounded-lg overflow-hidden">
        <div className="w-8 shrink-0 flex flex-col gap-1 p-1" style={{ backgroundColor: theme.sidebar }}>
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-1.5 rounded-xs opacity-60" style={{ backgroundColor: "white", width: i === 0 ? "100%" : "70%" }} />
          ))}
        </div>
        <div className="flex-1 flex flex-col gap-1 p-1.5" style={{ backgroundColor: theme.bg }}>
          <div className="h-2 rounded-xs w-3/4" style={{ backgroundColor: theme.text, opacity: 0.2 }} />
          <div className="h-2 rounded-xs w-1/2" style={{ backgroundColor: theme.text, opacity: 0.12 }} />
          <div className="mt-auto h-2.5 rounded-xs w-2/3" style={{ backgroundColor: theme.accent, opacity: 0.85 }} />
        </div>
      </div>
      <p className={`text-xs text-center mt-1.5 font-medium ${aktiv ? "text-[rgb(var(--accent))]" : "text-gray-500"}`}>
        {theme.name}
      </p>
    </button>
  );
}

function DesignTab() {
  const [einstellungen, setEinst] = useState<DesignEinstellungen>({
    sidebar_farbe: "#222327", akzent_farbe: "#222327",
    text_farbe: "#222327", hintergrund: "#f3f3f4",
    schrift_groesse: "16", dark_mode: "auto",
  });
  const [laden, setLaden] = useState(true);
  const [speichern, setSpeichern] = useState(false);

  useEffect(() => {
    api.einstellungen.design()
      .then(setEinst)
      .catch(() => {})
      .finally(() => setLaden(false));
  }, []);

  function aendern(feld: keyof DesignEinstellungen, wert: string) {
    setEinst(prev => ({ ...prev, [feld]: wert }));
  }

  function themeAnwenden(t: typeof THEMES[0]) {
    setEinst(prev => ({ ...prev, sidebar_farbe: t.sidebar, akzent_farbe: t.accent, text_farbe: t.text, hintergrund: t.bg }));
  }

  function aktivesTheme(): string | null {
    return THEMES.find(t =>
      t.sidebar === einstellungen.sidebar_farbe &&
      t.accent  === einstellungen.akzent_farbe  &&
      t.text    === einstellungen.text_farbe    &&
      t.bg      === einstellungen.hintergrund
    )?.name ?? null;
  }

  async function speichernKlick() {
    setSpeichern(true);
    try {
      await api.einstellungen.designSpeichern(einstellungen);
      window.location.reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Fehler");
      setSpeichern(false);
    }
  }

  if (laden) return <div className="flex items-center justify-center h-32 text-gray-400"><Loader2 className="animate-spin mr-2" size={18} /> Laden…</div>;

  const inputKlasse = "w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]";
  const aktiv = aktivesTheme();

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h2 className="font-semibold text-gray-800 mb-1">Farbschema</h2>
        <p className="text-sm text-gray-500 mb-4">Ein Klick setzt alle Farben auf einmal.</p>
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
          {THEMES.map(t => (
            <ThemeKarte key={t.name} theme={t} aktiv={aktiv === t.name} onClick={() => themeAnwenden(t)} />
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h2 className="font-semibold text-gray-800 mb-1">Farben anpassen</h2>
        <p className="text-sm text-gray-500 mb-4">Einzelne Farben individuell überschreiben.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {([
            ["sidebar_farbe", "Sidebar-Hintergrund"],
            ["akzent_farbe",  "Akzent (Buttons, Links)"],
            ["text_farbe",    "Textfarbe"],
            ["hintergrund",   "Seiten-Hintergrund"],
          ] as [keyof DesignEinstellungen, string][]).map(([key, label]) => (
            <div key={key}>
              <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
              <div className="flex gap-2">
                <input type="color" value={einstellungen[key]}
                  onChange={e => aendern(key, e.target.value)}
                  className="w-10 h-9 border border-gray-300 rounded-sm cursor-pointer shrink-0" />
                <input type="text" value={einstellungen[key]}
                  onChange={e => aendern(key, e.target.value)}
                  className={inputKlasse} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h2 className="font-semibold text-gray-800 mb-4">Darstellung</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Dark Mode</label>
            <select value={einstellungen.dark_mode} onChange={e => aendern("dark_mode", e.target.value)} className={inputKlasse}>
              <option value="auto">Automatisch (System)</option>
              <option value="light">Hell</option>
              <option value="dark">Dunkel</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Schriftgröße: {einstellungen.schrift_groesse}px
            </label>
            <input type="range" min="12" max="24" value={einstellungen.schrift_groesse}
              onChange={e => aendern("schrift_groesse", e.target.value)}
              className="w-full" />
            <div className="flex justify-between text-xs text-gray-400 mt-0.5">
              <span>12px</span><span>24px</span>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h2 className="font-semibold text-gray-800 mb-4">Vorschau</h2>
        <div className="flex rounded-xl overflow-hidden border border-gray-200 h-20 shadow-inner">
          <div className="w-24 flex flex-col gap-1 p-2" style={{ backgroundColor: einstellungen.sidebar_farbe }}>
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-2 rounded-xs opacity-50" style={{ backgroundColor: "white", width: i === 0 ? "80%" : i === 1 ? "60%" : i === 2 ? "70%" : "50%" }} />
            ))}
          </div>
          <div className="flex-1 flex items-center justify-center gap-3 px-4" style={{ backgroundColor: einstellungen.hintergrund }}>
            <span className="text-sm font-medium" style={{ color: einstellungen.text_farbe }}>Beispieltext</span>
            <span className="text-xs text-white px-3 py-1.5 rounded-lg font-medium shadow-sm"
              style={{ backgroundColor: einstellungen.akzent_farbe }}>
              Button
            </span>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button onClick={speichernKlick} disabled={speichern}
          className="flex items-center gap-2 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-all shadow-sm">
          {speichern && <Loader2 size={14} className="animate-spin" />}
          <Save size={14} /> Speichern & neu laden
        </button>
      </div>
    </div>
  );
}

// ── Gefahrenzone: eine Löschaktion mit "LÖSCHEN"-Eintipp-Bestätigung ─
function GefahrenzonenAktion({
  titel, beschreibung, buttonText, ausfuehren, erfolgText,
}: {
  titel: string;
  beschreibung: string;
  buttonText: string;
  ausfuehren: () => Promise<{ [k: string]: unknown }>;
  erfolgText: (ergebnis: { [k: string]: unknown }) => string;
}) {
  const [bestaetigung, setBestaetigung] = useState("");
  const [laden, setLaden]               = useState(false);
  const [fehler, setFehler]             = useState("");
  const [erfolg, setErfolg]             = useState("");

  const freigeschaltet = bestaetigung.trim().toUpperCase() === "LÖSCHEN";

  async function starten() {
    if (!freigeschaltet) return;
    setLaden(true);
    setFehler("");
    setErfolg("");
    try {
      const ergebnis = await ausfuehren();
      setErfolg(erfolgText(ergebnis));
      setBestaetigung("");
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Löschen fehlgeschlagen");
    } finally {
      setLaden(false);
    }
  }

  return (
    <div className="border border-red-200 rounded-lg px-4 py-3 space-y-2">
      <p className="font-medium text-red-800">{titel}</p>
      <p className="text-red-700 text-sm">{beschreibung}</p>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <input
          type="text"
          value={bestaetigung}
          onChange={e => setBestaetigung(e.target.value)}
          placeholder='"LÖSCHEN" eintippen zum Freischalten'
          className="border border-red-300 rounded-lg px-3 py-1.5 text-sm focus:outline-hidden focus:ring-2 focus:ring-red-400 w-64"
        />
        <button
          onClick={starten}
          disabled={!freigeschaltet || laden}
          className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
        >
          {laden && <Loader2 size={14} className="animate-spin" />}
          <Trash2 size={14} />
          {buttonText}
        </button>
      </div>
      {erfolg && <p className="text-green-700 text-sm">{erfolg}</p>}
      {fehler && <p className="text-red-700 text-sm">{fehler}</p>}
    </div>
  );
}

// ── Gefahrenzone: Eingruppierung löschen (nur ADMIN) ────────────────
function GehaltstabelleGefahrenzone() {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
      <div className="flex items-center gap-2 mb-1">
        <AlertTriangle size={16} className="text-red-500" />
        <h2 className="font-semibold text-gray-800">Gefahrenzone – Eingruppierung</h2>
      </div>
      <p className="text-sm text-gray-500 mb-4">
        Nur für Admins. Beide Aktionen können nicht rückgängig gemacht werden. Es gibt bewusst keinen Daten-Export aus der App
        (siehe unten) – vorher ggf. ein reguläres Datenbank-Backup ziehen (<code className="font-mono text-xs bg-gray-50 border border-gray-200 rounded-sm px-1 py-0.5">./backup.sh</code>, siehe oben).
      </p>
      <div className="space-y-3">
        <GefahrenzonenAktion
          titel="Nur Gehaltsstufen-Einträge löschen"
          beschreibung="Löscht alle Gehaltsstufen-Einträge (z.B. um nach einem fehlerhaften Import mit inkonsistenter Stufen-Schreibweise neu zu importieren). Mitarbeiter und Abteilungen bleiben erhalten."
          buttonText="Nur Einträge löschen"
          ausfuehren={() => api.gehaltstabelle.eintraegeLoeschen()}
          erfolgText={r => `${r.geloescht && typeof r.geloescht === "object" && "eintraege" in r.geloescht ? (r.geloescht as { eintraege: number }).eintraege : "?"} Einträge gelöscht.`}
        />
        <GefahrenzonenAktion
          titel="Eingruppierung komplett löschen"
          beschreibung="Löscht alle Gehaltsstufen-Einträge, Mitarbeiter UND Abteilungen unwiderruflich. Für einen kompletten Neustart, z.B. nach Testdaten."
          buttonText="Alles löschen"
          ausfuehren={() => api.gehaltstabelle.alleLoeschen()}
          erfolgText={r => {
            const g = r.geloescht as { eintraege: number; mitarbeiter: number; abteilungen: number } | undefined;
            return g ? `${g.eintraege} Einträge, ${g.mitarbeiter} Mitarbeiter, ${g.abteilungen} Abteilungen gelöscht.` : "Gelöscht.";
          }}
        />
      </div>
    </div>
  );
}

// ── Sicherheit: Inaktivitäts-Timeout (nur ADMIN) ────────────────────
function SicherheitEinstellung() {
  const [minuten, setMinuten] = useState("30");
  const [laden, setLaden]     = useState(true);
  const [speichern, setSpeichern] = useState(false);
  const [gespeichert, setGespeichert] = useState(false);
  const [fehler, setFehler]   = useState("");

  useEffect(() => {
    api.einstellungen.sicherheit()
      .then(s => setMinuten(String(s.inaktivitaetMinuten)))
      .catch(() => {})
      .finally(() => setLaden(false));
  }, []);

  async function speichernKlick() {
    const wert = parseInt(minuten, 10);
    if (!Number.isInteger(wert) || wert < 0 || wert > 480) {
      setFehler("Bitte eine Zahl zwischen 0 (deaktiviert) und 480 eingeben");
      return;
    }
    setFehler("");
    setSpeichern(true);
    setGespeichert(false);
    try {
      await api.einstellungen.sicherheitSpeichern(wert);
      setGespeichert(true);
      setTimeout(() => setGespeichert(false), 3000);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setSpeichern(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
      <h2 className="font-semibold text-gray-800 mb-1">Sicherheit</h2>
      <p className="text-sm text-gray-500 mb-4">
        Meldet inaktive Benutzer automatisch ab (kein Klick/Tastendruck/Scrollen). 0 = deaktiviert.
      </p>
      {laden ? (
        <div className="flex items-center text-gray-400 text-sm"><Loader2 size={16} className="animate-spin mr-2" /> Laden…</div>
      ) : (
        <div className="flex items-center gap-2 flex-wrap">
          <label className="text-sm text-gray-600">Automatisch abmelden nach</label>
          <input
            type="number" min={0} max={480} value={minuten}
            onChange={e => setMinuten(e.target.value)}
            className="w-20 border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
          />
          <span className="text-sm text-gray-600">Minuten Inaktivität</span>
          <button
            onClick={speichernKlick}
            disabled={speichern}
            className="flex items-center gap-1.5 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors ml-2"
          >
            {speichern && <Loader2 size={14} className="animate-spin" />}
            Speichern
          </button>
          {gespeichert && <span className="text-green-700 text-sm">Gespeichert.</span>}
        </div>
      )}
      {fehler && <p className="text-red-700 text-sm mt-2">{fehler}</p>}
    </div>
  );
}

// ── Zwei-Faktor-Anmeldung (nur Admin) ──
// Standard "aus": dann fragt BR-DMS nie nach einem Code, auch nicht bei Konten, die sie eingerichtet haben.
const ROLLEN_2FA: Rolle[] = ["VORSITZ", "STELLVERTRETER", "ADMIN", "MITGLIED", "ERSATZMITGLIED", "JAV", "SBV"];

function ZweiFaktorEinstellung() {
  const [r, setR]             = useState<ZweiFaktorRichtlinie | null>(null);
  const [speichern, setSpeichern] = useState(false);
  const [gespeichert, setGespeichert] = useState(false);
  const [fehler, setFehler]   = useState("");

  useEffect(() => { api.einstellungen.zweiFaktor().then(setR).catch(e => setFehler(e.message)); }, []);

  async function speichernKlick() {
    if (!r) return;
    setFehler("");
    setSpeichern(true);
    try {
      setR(await api.einstellungen.zweiFaktorSpeichern(r));
      setGespeichert(true);
      setTimeout(() => setGespeichert(false), 3000);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setSpeichern(false);
    }
  }

  function rolleUmschalten(rolle: Rolle) {
    if (!r) return;
    setR({ ...r, pflichtRollen: r.pflichtRollen.includes(rolle) ? r.pflichtRollen.filter(x => x !== rolle) : [...r.pflichtRollen, rolle] });
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
      <h2 className="font-semibold text-gray-800 mb-1">Zwei-Faktor-Anmeldung</h2>
      <p className="text-sm text-gray-500 mb-4">
        Zusätzlich zum Passwort ein 6-stelliger Code aus einer Authenticator-App oder ein
        Sicherheitsschlüssel (Hardware-Dongle, z. B. YubiKey) – beides gleichwertig, auch beides zugleich
        geht. Eingerichtet wird sie von jeder Person selbst unter „Mein Konto“ (Klick auf den eigenen Namen).
      </p>
      {!r ? (
        fehler ? <p className="text-red-700 text-sm">{fehler}</p> : <div className="flex items-center text-gray-400 text-sm"><Loader2 size={16} className="animate-spin mr-2" /> Laden…</div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2">
            {([
              ["aus", "Aus", "Niemand wird nach einem Code gefragt – auch wer ihn schon eingerichtet hat."],
              ["freiwillig", "An", "Jede Person kann sie einrichten; für die unten gewählten Rollen ist sie Pflicht."],
            ] as const).map(([wert, titel, text]) => (
              <label key={wert} className="flex items-start gap-2 cursor-pointer">
                <input type="radio" name="zf-modus" checked={r.modus === wert} onChange={() => setR({ ...r, modus: wert })} className="mt-1" />
                <span className="text-sm"><span className="font-medium text-gray-800">{titel}</span> – <span className="text-gray-600">{text}</span></span>
              </label>
            ))}
          </div>
          {r.modus === "freiwillig" && (
            <div>
              <p className="text-sm font-medium text-gray-700 mb-2">Pflicht für</p>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {ROLLEN_2FA.map(rolle => (
                  <label key={rolle} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                    <input type="checkbox" checked={r.pflichtRollen.includes(rolle)} onChange={() => rolleUmschalten(rolle)} className="rounded-sm border-gray-300" />
                    {ROLLE_LABEL[rolle]}
                  </label>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Wer betroffen ist und noch nichts eingerichtet hat, wird bei der nächsten Anmeldung durch die Einrichtung
                geführt und wählt dort zwischen Authenticator-App und Sicherheitsschlüssel. Wer kein privates Handy dafür
                nutzen will, kommt also auch mit einem Hardware-Dongle allein durch.
              </p>
            </div>
          )}
          <div className="flex items-center gap-3">
            <button
              onClick={speichernKlick}
              disabled={speichern}
              className="flex items-center gap-1.5 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
            >
              {speichern && <Loader2 size={14} className="animate-spin" />}
              Speichern
            </button>
            {gespeichert && <span className="text-green-700 text-sm">Gespeichert.</span>}
          </div>
          {fehler && <p className="text-red-700 text-sm">{fehler}</p>}
        </div>
      )}
    </div>
  );
}

// ── RADIUS als dritter Zweit-Faktor (Firmen-Token, siehe lib/radiusZweiFaktor.ts) ──
function RadiusEinstellung() {
  const [k, setK]             = useState<RadiusKonfiguration | null>(null);
  const [aktiv, setAktiv]     = useState(false);
  const [host, setHost]       = useState("");
  const [port, setPort]       = useState("1812");
  const [secret, setSecret]   = useState("");
  const [speichern, setSpeichern] = useState(false);
  const [gespeichert, setGespeichert] = useState(false);
  const [fehler, setFehler]   = useState("");

  useEffect(() => {
    api.einstellungen.radius().then(r => {
      setK(r);
      setAktiv(r.aktiv);
      setHost(r.host ?? "");
      setPort(String(r.port));
    }).catch(e => setFehler(e instanceof Error ? e.message : "Fehler"));
  }, []);

  async function speichernKlick() {
    const p = parseInt(port, 10);
    if (!Number.isInteger(p) || p < 1 || p > 65535) {
      setFehler("Bitte einen gültigen Port (1–65535) eingeben");
      return;
    }
    setFehler("");
    setSpeichern(true);
    setGespeichert(false);
    try {
      const r = await api.einstellungen.radiusSpeichern({ aktiv, host, port: p, secret: secret.trim() || undefined });
      setK(r);
      setSecret("");
      setGespeichert(true);
      setTimeout(() => setGespeichert(false), 3000);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setSpeichern(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
      <h2 className="font-semibold text-gray-800 mb-1">RADIUS-Zweitfaktor (Firmen-Token)</h2>
      <p className="text-sm text-gray-500 mb-4">
        Dritte, gleichrangige Alternative zu Authenticator-App und Sicherheitsschlüssel – für Betriebe, die
        ihre Beschäftigten schon über einen RADIUS-Server mit zeitbasierten Firmen-Token ausstatten (z. B.
        WatchGuard AuthPoint). Angemeldet wird mit dem Teil der BR-DMS-E-Mail vor dem „@“ als Benutzername.
        Aktiviert wird es danach von jeder Person selbst unter „Mein Konto“.
      </p>
      {!k ? (
        fehler ? <p className="text-red-700 text-sm">{fehler}</p> : <div className="flex items-center text-gray-400 text-sm"><Loader2 size={16} className="animate-spin mr-2" /> Laden…</div>
      ) : (
        <div className="space-y-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={aktiv} onChange={e => setAktiv(e.target.checked)} className="rounded-sm border-gray-300" />
            <span className="text-sm text-gray-700">Eingeschaltet</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_120px] gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Server (Host/IP)</label>
              <input
                value={host} onChange={e => setHost(e.target.value)} placeholder="radius.beispiel.local"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Port</label>
              <input
                value={port} onChange={e => setPort(e.target.value)} inputMode="numeric"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Shared Secret {k.secretGesetzt && <span className="text-xs text-green-700 font-normal">(hinterlegt)</span>}
            </label>
            <input
              type="password" value={secret} onChange={e => setSecret(e.target.value)}
              placeholder={k.secretGesetzt ? "Leer lassen, um das bestehende zu behalten" : "Shared Secret"}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
            />
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={speichernKlick}
              disabled={speichern}
              className="flex items-center gap-1.5 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
            >
              {speichern && <Loader2 size={14} className="animate-spin" />}
              Speichern
            </button>
            {gespeichert && <span className="text-green-700 text-sm">Gespeichert.</span>}
          </div>
          {fehler && <p className="text-red-700 text-sm">{fehler}</p>}
        </div>
      )}
    </div>
  );
}

// ── Gehaltstabelle nur mit zweitem Faktor (siehe lib/gehaltstabelleZugriff.ts) ──
// Anders als die Einstellung oben: betrifft nur die Gehaltstabelle selbst, nicht
// die allgemeine Zwei-Faktor-Pflicht – und Vorsitz/Stellvertretung dürfen sie setzen.
function GehaltstabelleZweiterFaktorEinstellung() {
  const [aktiv, setAktiv]             = useState<boolean | null>(null);
  const [speichern, setSpeichern]     = useState(false);
  const [gespeichert, setGespeichert] = useState(false);
  const [fehler, setFehler]           = useState("");

  useEffect(() => {
    api.einstellungen.gehaltstabelleZweiterFaktor().then(r => setAktiv(r.aktiv)).catch(e => setFehler(e instanceof Error ? e.message : "Fehler"));
  }, []);

  async function umschalten() {
    if (aktiv === null) return;
    setFehler("");
    setSpeichern(true);
    try {
      const r = await api.einstellungen.gehaltstabelleZweiterFaktorSpeichern(!aktiv);
      setAktiv(r.aktiv);
      setGespeichert(true);
      setTimeout(() => setGespeichert(false), 3000);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setSpeichern(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
      <h2 className="font-semibold text-gray-800 mb-1">Gehaltstabelle nur mit zweitem Faktor</h2>
      <p className="text-sm text-gray-500 mb-4">
        Betrifft nur die Gehaltstabelle selbst (Historie, Export, Vergleich über Abteilungen) – auf Empfehlung
        des Datenschutzbeauftragten als besonders sensible Personaldaten. Anhörungen, Zeitmodell und
        Überstunden bleiben wie bisher ohne zweiten Faktor erreichbar.
      </p>
      {aktiv === null ? (
        fehler ? <p className="text-red-700 text-sm">{fehler}</p> : <div className="flex items-center text-gray-400 text-sm"><Loader2 size={16} className="animate-spin mr-2" /> Laden…</div>
      ) : (
        <div className="space-y-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={aktiv} onChange={umschalten} disabled={speichern} className="rounded-sm border-gray-300" />
            <span className="text-sm text-gray-700">Nur mit aktiver Authenticator-App oder Sicherheitsschlüssel sichtbar</span>
          </label>
          {fehler && <p className="text-red-700 text-sm">{fehler}</p>}
          {gespeichert && <span className="text-green-700 text-sm">Gespeichert.</span>}
        </div>
      )}
    </div>
  );
}

// ── Wahlquote: Minderheitengeschlecht + Mindestsitze (§15 Abs. 2 BetrVG) ──
// Basis für den automatischen Ersatzmitglieder-Nachrück-Vorschlag in Sitzungen.
// ── Inhaltszugriff des Admins (nur Vorsitz/Stellvertretung ändern) ──
function AdminZugriffEinstellung({ darfAendern }: { darfAendern: boolean }) {
  const [inhaltszugriff, setInhaltszugriff] = useState<boolean | null>(null);
  const [speichern, setSpeichern] = useState(false);
  const [fehler, setFehler]       = useState("");

  useEffect(() => {
    api.einstellungen.adminZugriff().then(z => setInhaltszugriff(z.inhaltszugriff)).catch(() => {});
  }, []);

  async function umschalten(wert: boolean) {
    setFehler("");
    setSpeichern(true);
    try {
      const z = await api.einstellungen.adminZugriffSpeichern(wert);
      setInhaltszugriff(z.inhaltszugriff);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setSpeichern(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 mb-4">
      <h2 className="font-semibold text-gray-800 mb-1">Zugriff des Admins auf Inhalte</h2>
      <p className="text-sm text-gray-500 mb-4">
        Betreut jemand außerhalb des Gremiums die Technik (z. B. die IT), kann der Admin auf die Verwaltung
        beschränkt werden: Benutzer, Einstellungen, Module und Gesetzestexte. Sitzungen, Dokumente,
        Personaldaten, Aufgaben und das Audit-Log sind dann für ihn gesperrt.
        {darfAendern ? " Nur Vorsitz und Stellvertretung können das ändern." : " Festgelegt von Vorsitz oder Stellvertretung."}
      </p>
      {inhaltszugriff === null ? (
        <div className="flex items-center text-gray-400 text-sm"><Loader2 size={16} className="animate-spin mr-2" /> Laden…</div>
      ) : (
        <div className="flex flex-col gap-2">
          {[
            { wert: true,  label: "Voller Zugriff", text: "Der Admin sieht alles, wie Vorsitz (Standard)." },
            { wert: false, label: "Nur technische Verwaltung", text: "Der Admin sieht keine Inhalte des Gremiums." },
          ].map(o => (
            <label key={String(o.wert)} className={`flex items-start gap-2 text-sm ${darfAendern ? "cursor-pointer" : "opacity-70"}`}>
              <input
                type="radio"
                name="admin-inhaltszugriff"
                checked={inhaltszugriff === o.wert}
                disabled={!darfAendern || speichern}
                onChange={() => umschalten(o.wert)}
                className="mt-0.5 accent-[rgb(var(--accent))]"
              />
              <span><span className="font-medium text-gray-800">{o.label}</span> – <span className="text-gray-500">{o.text}</span></span>
            </label>
          ))}
          {!inhaltszugriff && (
            <p className="text-xs text-gray-500 mt-1">
              Legt der Admin ein neues Benutzerkonto an, bekommen Vorsitz und Stellvertretung eine Nachricht.
              Passwörter anderer setzt er nicht mehr zurück.
            </p>
          )}
        </div>
      )}
      {fehler && <p className="text-red-700 text-sm mt-2">{fehler}</p>}
    </div>
  );
}

function WahlQuoteEinstellung() {
  const [geschlecht, setGeschlecht]   = useState<Geschlecht | "">("");
  const [mindestsitze, setMindestsitze] = useState("0");
  const [laden, setLaden]             = useState(true);
  const [speichern, setSpeichern]     = useState(false);
  const [gespeichert, setGespeichert] = useState(false);
  const [fehler, setFehler]           = useState("");

  useEffect(() => {
    api.einstellungen.wahlquote()
      .then(w => {
        setGeschlecht(w.minderheitengeschlecht ?? "");
        setMindestsitze(String(w.mindestsitzeMinderheit));
      })
      .catch(() => {})
      .finally(() => setLaden(false));
  }, []);

  async function speichernKlick() {
    const wert = parseInt(mindestsitze, 10);
    if (!Number.isInteger(wert) || wert < 0) {
      setFehler("Mindestsitze muss eine Ganzzahl >= 0 sein");
      return;
    }
    setFehler("");
    setSpeichern(true);
    setGespeichert(false);
    try {
      await api.einstellungen.wahlquoteSpeichern({
        minderheitengeschlecht: geschlecht || null,
        mindestsitzeMinderheit: wert,
      });
      setGespeichert(true);
      setTimeout(() => setGespeichert(false), 3000);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setSpeichern(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 mb-4">
      <h2 className="font-semibold text-gray-800 mb-1">Geschlechterquote (§15 Abs. 2 BetrVG)</h2>
      <p className="text-sm text-gray-500 mb-4">
        Werte aus dem Wahlprotokoll der letzten BR-Wahl. Wird beim automatischen Ersatzmitglieder-Vorschlag
        in Sitzungen nur als Warnung angezeigt, nie blockierend.
      </p>
      {laden ? (
        <div className="flex items-center text-gray-400 text-sm"><Loader2 size={16} className="animate-spin mr-2" /> Laden…</div>
      ) : (
        <div className="flex items-center gap-2 flex-wrap">
          <label className="text-sm text-gray-600">Minderheitengeschlecht</label>
          <select
            value={geschlecht}
            onChange={e => setGeschlecht(e.target.value as Geschlecht | "")}
            className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
          >
            <option value="">Nicht konfiguriert</option>
            <option value="MAENNLICH">Männlich</option>
            <option value="WEIBLICH">Weiblich</option>
          </select>
          <label className="text-sm text-gray-600 ml-2">Mindestsitze</label>
          <input
            type="number" min={0} value={mindestsitze}
            onChange={e => setMindestsitze(e.target.value)}
            className="w-20 border border-gray-300 rounded-lg px-2 py-1.5 text-sm focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
          />
          <button
            onClick={speichernKlick}
            disabled={speichern}
            className="flex items-center gap-1.5 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors ml-2"
          >
            {speichern && <Loader2 size={14} className="animate-spin" />}
            Speichern
          </button>
          {gespeichert && <span className="text-green-700 text-sm">Gespeichert.</span>}
        </div>
      )}
      {fehler && <p className="text-red-700 text-sm mt-2">{fehler}</p>}
    </div>
  );
}

function backupAlter(zeitpunkt: string): string {
  const ms = Date.now() - new Date(zeitpunkt).getTime();
  const stunden = Math.floor(ms / (1000 * 60 * 60));
  if (stunden < 1)  return "vor wenigen Minuten";
  if (stunden < 24) return `vor ${stunden} Stunde${stunden !== 1 ? "n" : ""}`;
  const tage = Math.floor(stunden / 24);
  return `vor ${tage} Tag${tage !== 1 ? "en" : ""}`;
}

function formatGroesse(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ── Standard-Einwahllinks für Videositzungen (Backend: lib/videoSitzung.ts) ──
function VideoLinksEinstellung() {
  const [stand, setStand]       = useState<VideoLinks | null>(null);
  const [sitzungLink, setSitzungLink] = useState("");
  const [gaesteLink, setGaesteLink]   = useState("");
  const [speichern, setSpeichern]     = useState(false);
  const [gespeichert, setGespeichert] = useState(false);
  const [fehler, setFehler]     = useState("");

  useEffect(() => {
    api.einstellungen.video().then(v => { setStand(v); setSitzungLink(v.sitzungLink); setGaesteLink(v.gaesteLink); }).catch(() => {});
  }, []);

  async function speichernKlick() {
    setFehler(""); setSpeichern(true); setGespeichert(false);
    try {
      setStand(await api.einstellungen.videoSpeichern({ sitzungLink, gaesteLink }));
      setGespeichert(true);
      setTimeout(() => setGespeichert(false), 3000);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setSpeichern(false);
    }
  }

  if (!stand) return null;
  const feld = "w-full border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]";
  return (
    <div className="mt-6 bg-white rounded-xl border border-gray-200 shadow-sm p-6">
      <h2 className="font-semibold text-gray-800 mb-1">Videositzung: Standard-Einwahllinks</h2>
      <p className="text-sm text-gray-500 mb-4">
        Sie werden eingetragen, sobald eine Sitzung auf „Zuschaltung“ oder „Video“ gestellt wird; in der Sitzung bleiben sie änderbar.
        Eine Präsenzsitzung bekommt keinen Link.
      </p>
      {!stand.goErlaubt && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
          Die Geschäftsordnung sieht derzeit keine Teilnahme per Video/Telefon vor (§ 30 Abs. 2 Nr. 1 BetrVG) – solange greifen die Links nicht.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Sitzungslink (Mitglieder)</label>
          <input value={sitzungLink} onChange={e => setSitzungLink(e.target.value)} placeholder="https://…" className={feld} />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Gästelink (eigener Raum)</label>
          <input value={gaesteLink} onChange={e => setGaesteLink(e.target.value)} placeholder="https://…" className={feld} />
        </div>
      </div>
      <p className="text-xs text-gray-400 mt-2">
        Gäste sind nur bei ihrem TOP dabei. Ihr Link muss ein anderer Raum sein als der Sitzungslink, sonst hören sie die ganze nicht öffentliche
        Sitzung mit (§ 30 Abs. 1 BetrVG). Der Sitzungslink geht nie in eine Gästemail.
      </p>
      <div className="flex items-center gap-3 mt-3">
        <button
          onClick={speichernKlick} disabled={speichern}
          className="flex items-center gap-1.5 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
        >
          {speichern && <Loader2 size={14} className="animate-spin" />} Speichern
        </button>
        {gespeichert && <span className="text-sm text-green-600">Gespeichert</span>}
        {fehler && <span className="text-sm text-red-600">{fehler}</span>}
      </div>
    </div>
  );
}

// ── Absender der Mails (Einladungen, Erinnerungen, Passwort-Reset) ──
function MailAbsenderEinstellung() {
  const [name, setName]         = useState("");
  const [adresse, setAdresse]   = useState("");
  const [signaturen, setSignaturen] = useState<Signatur[]>([]);
  const [sigStandard, setSigStandard] = useState<SignaturStandard>({ einladung: "", gast: "", empfang: "" });
  const [einladungDetail, setEinladungDetail] = useState<EinladungDetail>("VOLLSTAENDIG");
  const [standard, setStandard] = useState("");
  const [smtpAktiv, setSmtpAktiv] = useState(true);
  const [laden, setLaden]       = useState(true);
  const [speichern, setSpeichern] = useState(false);
  const [gespeichert, setGespeichert] = useState(false);
  const [fehler, setFehler]     = useState("");

  useEffect(() => {
    api.einstellungen.mail()
      .then(m => { setName(m.absenderName); setAdresse(m.absenderAdresse); setSignaturen(m.signaturen); setSigStandard(m.signaturStandard); setEinladungDetail(m.einladungDetail ?? "VOLLSTAENDIG"); setStandard(m.standard); setSmtpAktiv(m.smtpAktiv); })
      .catch(() => {})
      .finally(() => setLaden(false));
  }, []);

  async function speichernKlick() {
    setFehler(""); setSpeichern(true); setGespeichert(false);
    try {
      await api.einstellungen.mailSpeichern({ absenderName: name, absenderAdresse: adresse, signaturen, signaturStandard: sigStandard, einladungDetail });
      setGespeichert(true);
      setTimeout(() => setGespeichert(false), 3000);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setSpeichern(false);
    }
  }

  const feld = "border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]";
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
      <h2 className="font-semibold text-gray-800 mb-1">E-Mail-Absender und Signaturen</h2>
      <p className="text-sm text-gray-500 mb-4">
        Von dieser Adresse gehen Einladungen, Fristen-Erinnerungen und Passwort-Links raus. Der Mailserver muss
        das SMTP-Konto für diese Adresse freigeben – das richtet die IT ein.
        {standard && <> Ohne Eintrag gilt <span className="font-mono text-xs">{standard}</span>.</>}
      </p>
      {!smtpAktiv && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-3">
          Es ist kein Mailserver eingerichtet (SMTP_HOST in der .env) – es werden keine Mails verschickt.
        </p>
      )}
      {laden ? (
        <div className="flex items-center text-gray-400 text-sm"><Loader2 size={16} className="animate-spin mr-2" /> Laden…</div>
      ) : (
        <div className="flex items-start gap-2 flex-wrap">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Name, z. B. Betriebsrat" className={`${feld} w-56`} />
          <input type="email" value={adresse} onChange={e => setAdresse(e.target.value)} placeholder="betriebsrat@firma.de" className={`${feld} w-72`} />
          <div className="w-full">
            <label className="block text-sm font-medium text-gray-700 mb-1">Signaturen</label>
            <p className="text-xs text-gray-400 mb-2">
              Mehrere benannte Signaturen, z. B. „Mitglieder“ mit Einwahl-Link und „Gäste“ ohne. Je Mailart gilt eine Standardsignatur;
              beim Versand lässt sie sich wechseln oder weglassen. Systemmails (Passwort, Fristen, Benachrichtigungen) bekommen keine.
            </p>
            <div className="space-y-2">
              {signaturen.map(s => (
                <div key={s.id} className="flex items-start gap-2">
                  <input
                    value={s.name}
                    onChange={e => setSignaturen(l => l.map(x => x.id === s.id ? { ...x, name: e.target.value } : x))}
                    placeholder="Name" maxLength={60} className={`${feld} w-44 shrink-0`}
                  />
                  <textarea
                    value={s.text}
                    onChange={e => setSignaturen(l => l.map(x => x.id === s.id ? { ...x, text: e.target.value } : x))}
                    rows={3} maxLength={2000}
                    placeholder={"z. B. Betriebsrat Nordwerk · Werk 1, Raum 104\nTel. 0123 456-78 · betriebsrat@firma.de"}
                    className={`${feld} flex-1 resize-y`}
                  />
                  <button
                    type="button" title="Signatur löschen"
                    onClick={() => {
                      setSignaturen(l => l.filter(x => x.id !== s.id));
                      setSigStandard(st => Object.fromEntries(Object.entries(st).map(([k, v]) => [k, v === s.id ? "" : v])) as SignaturStandard);
                    }}
                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSignaturen(l => [...l, { id: `s-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: "", text: "" }])}
              className="mt-2 flex items-center gap-1 text-xs text-[rgb(var(--accent))] hover:underline"
            >
              <Plus size={12} /> Signatur hinzufügen
            </button>
            {signaturen.length > 0 && (
              <div className="mt-3 grid sm:grid-cols-3 gap-3">
                {([["einladung", "Standard für Einladungen"], ["gast", "Standard für Gäste"], ["empfang", "Standard für Empfangsbestätigungen"]] as const).map(([art, label]) => (
                  <label key={art} className="block text-xs text-gray-600">
                    {label}
                    <select
                      value={sigStandard[art]}
                      onChange={e => setSigStandard(st => ({ ...st, [art]: e.target.value }))}
                      className={`${feld} mt-1 w-full bg-white`}
                    >
                      <option value="">Keine Signatur</option>
                      {signaturen.filter(s => s.name.trim()).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </label>
                ))}
              </div>
            )}
          </div>
          <div className="w-full">
            <label className="block text-sm font-medium text-gray-700 mb-1">Einladungsmail – Inhalt (Voreinstellung)</label>
            <select value={einladungDetail} onChange={e => setEinladungDetail(e.target.value as EinladungDetail)} className={`${feld} w-72`}>
              {(Object.keys(EINLADUNG_DETAIL_LABEL) as EinladungDetail[]).map(d => (
                <option key={d} value={d}>{EINLADUNG_DETAIL_LABEL[d]} – {EINLADUNG_DETAIL_HINWEIS[d]}</option>
              ))}
            </select>
            <p className="text-xs text-gray-400 mt-1">
              Je Versand im Einladungsdialog änderbar. Datensparsam: Mails landen oft in Postfächern, die andere mitlesen.
              Für einzelne TOPs lässt sich zusätzlich ein neutraler Titel für die Einladung hinterlegen.
            </p>
          </div>
          <button
            onClick={speichernKlick}
            disabled={speichern}
            className="flex items-center gap-1.5 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
          >
            {speichern && <Loader2 size={14} className="animate-spin" />}
            Speichern
          </button>
          {gespeichert && <span className="text-green-700 text-sm">Gespeichert.</span>}
        </div>
      )}
      {fehler && <p className="text-red-700 text-sm mt-2">{fehler}</p>}
    </div>
  );
}

// ── Zeitmodelle: je Installation frei konfigurierbare Bezeichnungen (z.B.
// eigene Kürzel oder reale Stundenmodelle wie "38h") statt eines festen
// Satzes von Buchstaben – werden in der Gehaltstabelle zur Auswahl angeboten.
// ── Eingruppierung: Entgeltgruppen und Stufen (Backend: routes/entgelt.ts) ──
// Einträge speichern die Nummer; Umbenennen wirkt deshalb auf alle bestehenden
// Eingruppierungen. Benutzte Gruppen/Stufen lassen sich nur deaktivieren.
function EntgeltVerwaltung() {
  const [daten, setDaten]     = useState<EntgeltsystemAntwort | null>(null);
  const [fehler, setFehler]   = useState("");
  const [vorlage, setVorlage] = useState("");
  const [neueGruppe, setNeueGruppe] = useState("");
  const [neueStufe, setNeueStufe]   = useState("");
  const [bearbeitet, setBearbeitet] = useState<{ art: "gruppe" | "stufe"; id: string; bezeichnung: string; stufen: number[] } | null>(null);

  const laden = () => api.entgelt.liste().then(setDaten).catch(err => setFehler(err instanceof Error ? err.message : "Laden fehlgeschlagen"));
  useEffect(() => { laden(); }, []);

  async function ausfuehren(aktion: () => Promise<unknown>) {
    setFehler("");
    try { await aktion(); await laden(); }
    catch (err) { setFehler(err instanceof Error ? err.message : "Fehler beim Speichern"); }
  }

  if (!daten) {
    return fehler ? <div className="bg-red-50 border border-red-100 text-red-700 text-sm rounded-xl px-6 py-3">{fehler}</div> : null;
  }

  const belegt = daten.belegt.gruppen.length > 0;
  const gewaehlteVorlage = daten.vorlagen.find(v => v.schluessel === vorlage);
  const stufeName = (n: number) => daten.stufen.find(x => x.nummer === n)?.bezeichnung ?? `Stufe ${n}`;
  const stufenText = (liste: number[]) => liste.length === 0 ? "alle Stufen" : liste.map(stufeName).join(", ");

  // Reihenfolge: mit dem Nachbarn die Sortierung tauschen
  function verschieben(art: "gruppe" | "stufe", index: number, richtung: -1 | 1) {
    const liste = art === "gruppe" ? daten!.gruppen : daten!.stufen;
    const a = liste[index], b = liste[index + richtung];
    if (!b) return;
    const aendern = art === "gruppe" ? api.entgelt.gruppeAendern : api.entgelt.stufeAendern;
    // Sortierwerte neu durchzählen, falls sie gleich sind (z. B. alles 0)
    ausfuehren(async () => {
      for (const [i, x] of liste.entries()) if (x.sortierung !== i) await aendern(x.id, { sortierung: i });
      await aendern(a.id, { sortierung: index + richtung });
      await aendern(b.id, { sortierung: index });
    });
  }

  async function speichern() {
    if (!bearbeitet) return;
    await ausfuehren(() => bearbeitet.art === "gruppe"
      ? api.entgelt.gruppeAendern(bearbeitet.id, { bezeichnung: bearbeitet.bezeichnung, stufen: bearbeitet.stufen })
      : api.entgelt.stufeAendern(bearbeitet.id, { bezeichnung: bearbeitet.bezeichnung }));
    setBearbeitet(null);
  }

  const knopf = "text-xs text-gray-400 hover:text-gray-700 disabled:opacity-30";
  const eingabe = "border border-gray-300 rounded-sm px-2 py-1 text-sm focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]";

  function Zeile({ art, index, eintrag, unterzeile }: {
    art: "gruppe" | "stufe"; index: number; eintrag: { id: string; nummer: number; bezeichnung: string; aktiv: boolean }; unterzeile?: string;
  }) {
    const liste = art === "gruppe" ? daten!.gruppen : daten!.stufen;
    const benutzt = (art === "gruppe" ? daten!.belegt.gruppen : daten!.belegt.stufen).includes(eintrag.nummer);
    const aendern = art === "gruppe" ? api.entgelt.gruppeAendern : api.entgelt.stufeAendern;
    const loeschen = art === "gruppe" ? api.entgelt.gruppeLoeschen : api.entgelt.stufeLoeschen;
    return (
      <li className={`py-1.5 flex items-start justify-between gap-2 ${eintrag.aktiv ? "" : "opacity-50"}`}>
        <div className="min-w-0">
          <span className="font-medium text-gray-800">{eintrag.bezeichnung}</span>
          {!eintrag.aktiv && <span className="ml-1.5 text-xs text-gray-500">(inaktiv)</span>}
          {unterzeile && <span className="block text-xs text-gray-500">{unterzeile}</span>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button className={knopf} title="Nach oben" disabled={index === 0} onClick={() => verschieben(art, index, -1)}>▲</button>
          <button className={knopf} title="Nach unten" disabled={index === liste.length - 1} onClick={() => verschieben(art, index, 1)}>▼</button>
          <button className={knopf} onClick={() => setBearbeitet({
            art, id: eintrag.id, bezeichnung: eintrag.bezeichnung,
            stufen: art === "gruppe" ? daten!.gruppen.find(g => g.id === eintrag.id)!.stufen : [],
          })}>Bearbeiten</button>
          <button className={knopf} onClick={() => ausfuehren(() => aendern(eintrag.id, { aktiv: !eintrag.aktiv }))}>
            {eintrag.aktiv ? "Deaktivieren" : "Aktivieren"}
          </button>
          {!benutzt && (
            <button className="text-xs text-red-400 hover:text-red-600" onClick={() => {
              if (confirm(`„${eintrag.bezeichnung}" löschen?`)) ausfuehren(() => loeschen(eintrag.id));
            }}>Löschen</button>
          )}
        </div>
      </li>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100">
        <h2 className="font-semibold text-gray-800">Eingruppierung: Entgeltgruppen und Stufen</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Welche Gruppen und Stufen es im Betrieb gibt – z. B. eine eigene Tabelle mit Gruppe 1–6 und Stufe 1–4 oder ein
          Tarifvertrag mit EG 1–17 und drei Stufen. Angezeigt wird „Gruppe 4 Stufe 1" bzw. „EG 7 Stufe 3". Umbenennen
          wirkt auf alle bestehenden Eingruppierungen; benutzte Gruppen und Stufen lassen sich nur deaktivieren.
          Außertarifliche Gehälter (AT) laufen unabhängig davon mit Eurobetrag.
        </p>
      </div>

      <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 space-y-2">
        <label className="block text-sm font-medium text-gray-700">Vorlage übernehmen</label>
        <div className="flex flex-wrap items-center gap-2">
          <select value={vorlage} onChange={e => setVorlage(e.target.value)} disabled={belegt}
            className="w-full max-w-md border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white disabled:opacity-60">
            <option value="">– Vorlage wählen –</option>
            {daten.vorlagen.map(v => <option key={v.schluessel} value={v.schluessel}>{v.name}</option>)}
          </select>
          <button
            disabled={belegt || !vorlage}
            onClick={() => {
              if (confirm(`Alle Gruppen und Stufen durch „${gewaehlteVorlage?.name}" ersetzen?`)) ausfuehren(() => api.entgelt.vorlageUebernehmen(vorlage));
            }}
            className="bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white text-sm font-medium px-3 py-2 rounded-lg"
          >
            Übernehmen
          </button>
        </div>
        {gewaehlteVorlage && (
          <p className="text-xs text-gray-600">{gewaehlteVorlage.beschreibung}{gewaehlteVorlage.hinweis && <> <span className="text-amber-700">{gewaehlteVorlage.hinweis}</span></>}</p>
        )}
        {belegt && (
          <p className="text-xs text-gray-500">
            Es gibt schon Eingruppierungen – eine Vorlage würde deren Bedeutung ändern. Gruppen und Stufen lassen sich unten einzeln anpassen.
          </p>
        )}
      </div>

      {bearbeitet && (
        <div className="px-6 py-4 border-b border-gray-100 bg-amber-50 space-y-2">
          <p className="text-sm font-medium text-gray-800">{bearbeitet.art === "gruppe" ? "Gruppe" : "Stufe"} bearbeiten</p>
          <input value={bearbeitet.bezeichnung} onChange={e => setBearbeitet({ ...bearbeitet, bezeichnung: e.target.value })} className={`${eingabe} w-full max-w-xs`} />
          {bearbeitet.art === "gruppe" && (
            <div>
              <p className="text-xs text-gray-600 mb-1">Stufen in dieser Gruppe (keine angekreuzt = alle):</p>
              <div className="flex flex-wrap gap-3">
                {daten.stufen.map(x => (
                  <label key={x.nummer} className="flex items-center gap-1.5 text-sm text-gray-700">
                    <input type="checkbox" checked={bearbeitet.stufen.includes(x.nummer)}
                      onChange={e => setBearbeitet({ ...bearbeitet, stufen: e.target.checked ? [...bearbeitet.stufen, x.nummer] : bearbeitet.stufen.filter(n => n !== x.nummer) })} />
                    {x.bezeichnung}
                  </label>
                ))}
              </div>
            </div>
          )}
          <div className="flex gap-3">
            <button onClick={speichern} className="text-sm text-[rgb(var(--accent))] font-medium">Speichern</button>
            <button onClick={() => setBearbeitet(null)} className="text-sm text-gray-500">Abbrechen</button>
          </div>
        </div>
      )}

      <div className="px-6 py-4 grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold text-gray-700 mb-1">Entgeltgruppen ({daten.gruppen.length})</h3>
          <ul className="text-sm divide-y divide-gray-50">
            {daten.gruppen.map((g, i) => <Zeile key={g.id} art="gruppe" index={i} eintrag={g} unterzeile={stufenText(g.stufen)} />)}
          </ul>
          <form className="flex gap-2 mt-2" onSubmit={e => { e.preventDefault(); if (neueGruppe.trim()) ausfuehren(() => api.entgelt.gruppeAnlegen({ bezeichnung: neueGruppe.trim() })).then(() => setNeueGruppe("")); }}>
            <input value={neueGruppe} onChange={e => setNeueGruppe(e.target.value)} placeholder="z. B. EG 18 oder E 9a" className={`${eingabe} flex-1`} />
            <button type="submit" className="text-sm text-[rgb(var(--accent))] font-medium">Hinzufügen</button>
          </form>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-gray-700 mb-1">Stufen ({daten.stufen.length})</h3>
          <ul className="text-sm divide-y divide-gray-50">
            {daten.stufen.map((x, i) => <Zeile key={x.id} art="stufe" index={i} eintrag={x} />)}
          </ul>
          <form className="flex gap-2 mt-2" onSubmit={e => { e.preventDefault(); if (neueStufe.trim()) ausfuehren(() => api.entgelt.stufeAnlegen({ bezeichnung: neueStufe.trim() })).then(() => setNeueStufe("")); }}>
            <input value={neueStufe} onChange={e => setNeueStufe(e.target.value)} placeholder="z. B. Stufe 5" className={`${eingabe} flex-1`} />
            <button type="submit" className="text-sm text-[rgb(var(--accent))] font-medium">Hinzufügen</button>
          </form>
        </div>
      </div>

      {fehler && <div className="px-6 py-3 bg-red-50 border-t border-red-100 text-red-700 text-sm">{fehler}</div>}
    </div>
  );
}

function ZeitmodelleVerwaltung() {
  const [zeitmodelle, setZeitmodelle] = useState<Zeitmodell[]>([]);
  const [laden, setLaden]             = useState(true);
  const [neuBezeichnung, setNeuBezeichnung]     = useState("");
  const [neuWochenstunden, setNeuWochenstunden] = useState("");
  const [anlegenLaden, setAnlegenLaden] = useState(false);
  const [fehler, setFehler]             = useState("");

  const [bearbeitetId, setBearbeitetId]                     = useState<string | null>(null);
  const [bearbeitetBezeichnung, setBearbeitetBezeichnung]   = useState("");
  const [bearbeitetWochenstunden, setBearbeitetWochenstunden] = useState("");

  async function laden_() {
    setLaden(true);
    try {
      setZeitmodelle(await api.zeitmodelle.liste());
    } finally {
      setLaden(false);
    }
  }
  useEffect(() => { laden_(); }, []);

  function parseWochenstunden(wert: string): number | undefined {
    if (!wert.trim()) return undefined;
    const zahl = Number(wert.replace(",", "."));
    return Number.isFinite(zahl) ? zahl : undefined;
  }

  async function neuAnlegen(e: FormEvent) {
    e.preventDefault();
    setFehler("");
    if (!neuBezeichnung.trim()) { setFehler("Bitte eine Bezeichnung angeben"); return; }
    setAnlegenLaden(true);
    try {
      await api.zeitmodelle.erstellen({
        bezeichnung:   neuBezeichnung.trim(),
        wochenstunden: parseWochenstunden(neuWochenstunden),
        sortierung:    zeitmodelle.length,
      });
      setNeuBezeichnung(""); setNeuWochenstunden("");
      await laden_();
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler beim Anlegen");
    } finally {
      setAnlegenLaden(false);
    }
  }

  function bearbeitungStarten(z: Zeitmodell) {
    setFehler("");
    setBearbeitetId(z.id);
    setBearbeitetBezeichnung(z.bezeichnung);
    setBearbeitetWochenstunden(z.wochenstunden != null ? String(z.wochenstunden) : "");
  }

  async function bearbeitungSpeichern() {
    if (!bearbeitetId) return;
    setFehler("");
    if (!bearbeitetBezeichnung.trim()) { setFehler("Bitte eine Bezeichnung angeben"); return; }
    try {
      await api.zeitmodelle.aktualisieren(bearbeitetId, {
        bezeichnung:   bearbeitetBezeichnung.trim(),
        wochenstunden: parseWochenstunden(bearbeitetWochenstunden) ?? null,
      });
      setBearbeitetId(null);
      await laden_();
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler beim Speichern");
    }
  }

  async function aktivUmschalten(z: Zeitmodell) {
    try {
      await api.zeitmodelle.aktualisieren(z.id, { aktiv: !z.aktiv });
      await laden_();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Fehler beim Ändern");
    }
  }

  // Höchstens ein Standard gleichzeitig (Backend setzt die anderen automatisch
  // zurück) – dient nur als Rückfallwert, wenn ein Mitarbeiter noch keine
  // eigene Zeitmodell-Historie hat (siehe ZeitmodellModal/TopGehaltModal).
  async function standardSetzen(z: Zeitmodell) {
    try {
      await api.zeitmodelle.aktualisieren(z.id, { standard: !z.standard });
      await laden_();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Fehler beim Ändern");
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100">
        <h2 className="font-semibold text-gray-800">Zeitmodelle</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Bezeichnungen für Arbeitszeitmodelle (z.B. eigene Kürzel oder reale Stundenmodelle wie „38h") – werden in
          der Gehaltstabelle (Tab „Zeitmodell") zur Auswahl angeboten. Inaktive Zeitmodelle bleiben in bestehender
          Historie sichtbar, stehen aber bei neuen Einträgen nicht mehr zur Wahl. Vorausgewählt wird bei einem neuen
          Zeitraum das „Zeitmodell laut Vertrag" aus den Stammdaten des Mitarbeiters, sonst sein aktuelles
          unbefristetes Zeitmodell, sonst das mit Stern markierte Standard-Zeitmodell.
        </p>
      </div>
      {laden ? (
        <div className="flex items-center justify-center h-20 text-gray-400">
          <Loader2 className="animate-spin mr-2" size={16} /> Laden…
        </div>
      ) : (
        <div className="px-6 py-4">
          <table className="w-full text-sm mb-3">
            <thead>
              <tr className="text-left text-xs text-gray-500 uppercase">
                <th className="py-1.5 pr-3">Bezeichnung</th>
                <th className="py-1.5 pr-3">Wochenstunden</th>
                <th className="py-1.5 pr-3">Status</th>
                <th className="py-1.5 pr-3">Standard</th>
                <th className="py-1.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {zeitmodelle.map(z => (
                <tr key={z.id}>
                  {bearbeitetId === z.id ? (
                    <>
                      <td className="py-1.5 pr-3">
                        <input
                          value={bearbeitetBezeichnung}
                          onChange={e => setBearbeitetBezeichnung(e.target.value)}
                          className="w-full border border-gray-300 rounded-sm px-2 py-1 text-sm focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
                        />
                      </td>
                      <td className="py-1.5 pr-3">
                        <input
                          value={bearbeitetWochenstunden}
                          onChange={e => setBearbeitetWochenstunden(e.target.value)}
                          placeholder="optional"
                          className="w-24 border border-gray-300 rounded-sm px-2 py-1 text-sm focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
                        />
                      </td>
                      <td className="py-1.5 pr-3 text-gray-400">{z.aktiv ? "Aktiv" : "Inaktiv"}</td>
                      <td className="py-1.5 pr-3 text-gray-400">{z.standard ? "Ja" : "–"}</td>
                      <td className="py-1.5 text-right whitespace-nowrap">
                        <button onClick={bearbeitungSpeichern} className="text-xs text-[rgb(var(--accent))] font-medium mr-3">Speichern</button>
                        <button onClick={() => setBearbeitetId(null)} className="text-xs text-gray-400">Abbrechen</button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="py-1.5 pr-3 font-medium text-gray-800">{z.bezeichnung}</td>
                      <td className="py-1.5 pr-3 text-gray-600">{z.wochenstunden != null ? `${z.wochenstunden} h` : "–"}</td>
                      <td className="py-1.5 pr-3">
                        <button
                          onClick={() => aktivUmschalten(z)}
                          className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${
                            z.aktiv ? "text-emerald-700 border-emerald-200 bg-emerald-50 hover:bg-emerald-100" : "text-gray-400 border-gray-200 bg-gray-50 hover:bg-gray-100"
                          }`}
                        >
                          {z.aktiv ? "Aktiv" : "Inaktiv"}
                        </button>
                      </td>
                      <td className="py-1.5 pr-3">
                        <button
                          onClick={() => standardSetzen(z)}
                          title={z.standard ? "Als Standard entfernen" : "Als Standard festlegen (Rückfallwert ohne eigene Historie)"}
                          className={`p-1 rounded-sm transition-colors ${z.standard ? "text-amber-500 hover:text-amber-600" : "text-gray-300 hover:text-gray-400"}`}
                        >
                          <Star size={15} fill={z.standard ? "currentColor" : "none"} />
                        </button>
                      </td>
                      <td className="py-1.5 text-right">
                        <button onClick={() => bearbeitungStarten(z)} className="p-1 text-gray-400 hover:text-[rgb(var(--accent))]" title="Bearbeiten">
                          <Edit3 size={14} />
                        </button>
                      </td>
                    </>
                  )}
                </tr>
              ))}
              {zeitmodelle.length === 0 && (
                <tr><td colSpan={5} className="py-3 text-gray-400 text-center">Noch keine Zeitmodelle angelegt</td></tr>
              )}
            </tbody>
          </table>

          <form onSubmit={neuAnlegen} className="flex items-end gap-2 flex-wrap">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Neue Bezeichnung</label>
              <input
                value={neuBezeichnung}
                onChange={e => setNeuBezeichnung(e.target.value)}
                placeholder="z.B. 38h oder A"
                className="border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Wochenstunden</label>
              <input
                value={neuWochenstunden}
                onChange={e => setNeuWochenstunden(e.target.value)}
                placeholder="optional"
                className="w-28 border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm focus:outline-hidden focus:ring-2 focus:ring-[rgb(var(--accent))]"
              />
            </div>
            <button
              type="submit"
              disabled={anlegenLaden}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-white hover:brightness-90 disabled:opacity-60 transition-colors"
              style={{ backgroundColor: "rgb(var(--accent))" }}
            >
              {anlegenLaden ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              Anlegen
            </button>
          </form>
          {fehler && <p className="text-sm text-red-600 mt-2">{fehler}</p>}
        </div>
      )}
    </div>
  );
}

function SystemTab() {
  const [info, setInfo]         = useState<{ watchFolderPfad: string; watchFolderAktiv: boolean } | null>(null);
  const [laden, setLaden]       = useState(true);
  const [meineRolle, setMeineRolle] = useState<Rolle | null>(null);
  const [backups, setBackups]   = useState<{ pfadLesbar: boolean; anzahl: number; saetze: { zeitpunkt: string; groesseBytes: number; vollstaendig: boolean; verschluesselt: boolean; version: string | null; commit: string | null }[] } | null>(null);
  const [watchLog, setWatchLog] = useState<WatchfolderLogEintrag[]>([]);

  useEffect(() => {
    api.einstellungen.system()
      .then(setInfo)
      .catch(console.error)
      .finally(() => setLaden(false));
    api.auth.me().then(b => setMeineRolle(b.rolle)).catch(() => {});
    api.einstellungen.backups().then(setBackups).catch(() => {});
    api.watchfolder.log().then(setWatchLog).catch(() => {});
  }, []);

  // wie ORDNER_KATEGORIE in backend/src/services/watchfolder.service.ts
  const UNTERORDNER = [
    "anhoerung_99", "anhoerung_102", "anhoerung_102_ausserordentlich", "abmahnung",
    "bewerbung", "bewerbung_alternativ", "zeitmodell_87", "betriebsvereinbarung",
    "arbeitgeber_info", "arbeitsschutz", "schriftverkehr", "protokoll", "sonstiges",
  ];

  return (
    <div className="space-y-4">
      {meineRolle && ["VORSITZ", "STELLVERTRETER", "ADMIN"].includes(meineRolle) && <MailAbsenderEinstellung />}
      {meineRolle && ["VORSITZ", "STELLVERTRETER", "ADMIN"].includes(meineRolle) && <VideoLinksEinstellung />}
      {meineRolle && ["VORSITZ", "STELLVERTRETER", "ADMIN"].includes(meineRolle) && <ZeitmodelleVerwaltung />}
      {meineRolle && ["VORSITZ", "STELLVERTRETER", "ADMIN"].includes(meineRolle) && <EntgeltVerwaltung />}

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-800">Watch-Folder</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Ordner der automatisch auf neue Dokumente überwacht wird.
          </p>
        </div>
        {laden ? (
          <div className="flex items-center justify-center h-24 text-gray-400">
            <Loader2 className="animate-spin mr-2" size={18} /> Laden…
          </div>
        ) : info && (
          <div className="px-6 py-5 space-y-4">
            <div className="flex items-center gap-2">
              {info.watchFolderAktiv
                ? <CheckCircle2 size={16} className="text-green-500 shrink-0" />
                : <XCircle     size={16} className="text-gray-400 shrink-0" />}
              <span className="text-sm text-gray-600">
                Watch-Folder ist <span className={info.watchFolderAktiv ? "font-semibold text-green-700" : "font-semibold text-gray-500"}>
                  {info.watchFolderAktiv ? "aktiv" : "deaktiviert"}
                </span>
              </span>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">Basis-Pfad (auf dem NAS)</p>
              <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                <FolderOpen size={15} className="text-gray-400 shrink-0" />
                <code className="text-sm text-gray-800 font-mono break-all">{info.watchFolderPfad}</code>
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Unterordner nach Kategorie</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {UNTERORDNER.map(o => (
                  <div key={o} className="flex items-center gap-1.5 text-xs text-gray-600 bg-gray-50 rounded-sm px-2 py-1.5">
                    <FolderOpen size={12} className="text-gray-400 shrink-0" />
                    <code className="font-mono">{o}</code>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-xs text-gray-400">
              Erlaubte Dateitypen: .pdf · .docx · .docm · .xlsx — Fehlerhafte Dateien landen in <code className="font-mono">fehler/</code>
            </p>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Scan-Eingang (kein Dokument, Zuordnung im Dokumenteneingang)</p>
              <div className="flex items-center gap-1.5 text-xs text-gray-600 bg-gray-50 rounded-sm px-2 py-1.5 w-fit">
                <FolderOpen size={12} className="text-gray-400 shrink-0" />
                <code className="font-mono">protokoll_scan</code>
              </div>
              <p className="text-xs text-gray-400 mt-1.5">
                Für Scans der Anwesenheitsliste/Protokoll-Unterschriften (Paket 4, Stufe 4) – landen nicht als
                Dokument, sondern tauchen im Dokumenteneingang als "wartender Scan" auf und werden dort per Klick einer
                Sitzung zugeordnet. Erlaubte Dateitypen: .pdf · .jpg · .jpeg · .png
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Letzte Importe</p>
              {watchLog.length === 0 ? (
                <p className="text-xs text-gray-400">Noch keine Watch-Folder-Aktivität</p>
              ) : (
                <ul className="divide-y divide-gray-50 border border-gray-100 rounded-lg">
                  {watchLog.slice(0, 15).map(e => {
                    const ok = e.aktion === "WATCHFOLDER_DATEI_EMPFANGEN";
                    return (
                      <li key={e.id} className="px-3 py-2 flex items-start gap-2 text-xs">
                        {ok ? <CheckCircle2 size={14} className="text-green-500 mt-0.5 shrink-0" />
                            : <XCircle      size={14} className="text-red-500 mt-0.5 shrink-0" />}
                        <div className="min-w-0 flex-1">
                          <p className="text-gray-800 truncate">{e.details?.dateiname ?? "–"}</p>
                          {!ok && e.details?.fehler && <p className="text-red-500 truncate">{e.details.fehler}</p>}
                        </div>
                        <span className="shrink-0 text-gray-400 whitespace-nowrap">
                          {new Date(e.zeitpunkt).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <h2 className="font-semibold text-gray-800 mb-1">Backup & Restore</h2>
        <p className="text-sm text-gray-500 mb-4">
          Läuft bewusst außerhalb der App als Skript auf dem NAS — nicht über diese Oberfläche.
        </p>

        <div className="space-y-4 text-sm text-gray-600">
          <div>
            <p className="font-medium text-gray-800 mb-1">Backup erstellen</p>
            <p>
              <code className="bg-gray-50 border border-gray-200 rounded-sm px-1.5 py-0.5 font-mono text-xs">./backup.sh</code> im
              Projektordner auf dem NAS ausführen. Am besten täglich automatisch über den{" "}
              <b>QNAP Task Scheduler</b> einrichten, statt es manuell zu machen.
            </p>
            <ul className="list-disc list-inside mt-1.5 space-y-0.5">
              <li>Sichert die komplette Datenbank (alle Sitzungen, Dokument-Metadaten, Beschlüsse, Aufgaben, Eingruppierung, Benutzer, Audit-Log, …)</li>
              <li>Sichert zusätzlich den <code className="font-mono">storage/</code>-Ordner mit den eigentlichen (verschlüsselten) Dokument-Dateien</li>
              <li>Mit <code className="font-mono">BACKUP_KEY</code> in der <code className="font-mono">.env</code> werden beide Dateien zusätzlich komplett verschlüsselt – so kann eine Kopie auch bei Dritten (z. B. der IT) liegen</li>
              <li>Merkt sich die Version des Systems – <code className="font-mono">restore.sh</code> spielt kein Backup einer neueren Version in ein älteres System ein</li>
              <li>Behält automatisch nur die letzten 30 Tage, ältere Backups werden gelöscht</li>
            </ul>

            {backups && (
              backups.pfadLesbar ? (
                backups.anzahl > 0 ? (
                  <>
                  <div className="mt-2.5 flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-600">
                    <CheckCircle2 size={14} className={backups.saetze[0].vollstaendig ? "text-green-500 shrink-0" : "text-amber-500 shrink-0"} />
                    <span>
                      <b>{backups.anzahl}</b> Backup{backups.anzahl !== 1 ? "s" : ""} im Ordner · letztes {backupAlter(backups.saetze[0].zeitpunkt)}
                      {" "}({formatGroesse(backups.saetze[0].groesseBytes)}){!backups.saetze[0].vollstaendig && " · unvollständig (DB oder Storage fehlt)"}
                      {backups.saetze[0].verschluesselt && " · verschlüsselt"}
                    </span>
                  </div>
                  {!backups.saetze[0].verschluesselt && (
                    <div className="mt-2 flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-800">
                      <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                      <span>
                        Das letzte Backup ist <b>unverschlüsselt</b> – die Datenbank darin enthält Protokolle, Personal- und
                        Gehaltsdaten im Klartext. Einen <code className="font-mono">BACKUP_KEY</code> erzeugen
                        (<code className="font-mono">openssl rand -hex 32</code>), in die <code className="font-mono">.env</code> eintragen
                        und ausgedruckt wegschließen; ab dem nächsten Lauf verschlüsselt backup.sh beide Dateien.
                      </span>
                    </div>
                  )}
                  <div className="mt-3 border border-gray-200 rounded-lg overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-gray-50 text-left text-gray-500">
                          <th className="px-3 py-1.5 font-medium">Zeitpunkt</th>
                          <th className="px-3 py-1.5 font-medium">Größe</th>
                          <th className="px-3 py-1.5 font-medium">Version</th>
                          <th className="px-3 py-1.5 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {backups.saetze.slice(0, 8).map(s => (
                          <tr key={s.zeitpunkt}>
                            <td className="px-3 py-1.5 text-gray-700 whitespace-nowrap">{new Date(s.zeitpunkt).toLocaleString("de-DE")}</td>
                            <td className="px-3 py-1.5 text-gray-500 whitespace-nowrap">{formatGroesse(s.groesseBytes)}</td>
                            <td className="px-3 py-1.5 text-gray-500 whitespace-nowrap" title={s.commit ? `Commit ${s.commit}` : undefined}>
                              {s.version ?? <span className="text-gray-400">–</span>}
                            </td>
                            <td className="px-3 py-1.5 whitespace-nowrap">
                              {!s.vollstaendig && <span className="text-amber-600">unvollständig</span>}
                              {s.vollstaendig && !s.verschluesselt && <span className="text-amber-600">unverschlüsselt</span>}
                              {s.vollstaendig && s.verschluesselt && <span className="text-green-600">vollständig · verschlüsselt</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {backups.saetze.length > 8 && (
                      <p className="px-3 py-1.5 text-xs text-gray-400 bg-gray-50 border-t border-gray-100">
                        + {backups.saetze.length - 8} weitere im Ordner (automatisch nach 30 Tagen gelöscht)
                      </p>
                    )}
                  </div>
                  </>
                ) : (
                  <div className="mt-2.5 flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-700">
                    <XCircle size={14} className="shrink-0" />
                    Ordner ist erreichbar, aber es liegt noch kein Backup darin.
                  </div>
                )
              ) : (
                <div className="mt-2.5 flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-500">
                  <XCircle size={14} className="shrink-0" />
                  Backup-Ordner im Container nicht lesbar (Mount fehlt evtl. noch nach diesem Deploy).
                </div>
              )
            )}
          </div>

          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3">
            <p className="font-medium text-red-800 mb-1">Wichtig: Verschlüsselungs-Schlüssel separat sichern</p>
            <p className="text-red-700">
              Die Dokument-Dateien sind verschlüsselt gespeichert. Der Schlüssel dafür (<code className="font-mono">ENCRYPTION_KEY</code>)
              steht nur in der <code className="font-mono">.env</code>-Datei auf dem NAS — <b>nicht</b> im Backup selbst. Geht diese Zeile
              verloren, sind auch alle gesicherten Dokumente unwiderruflich unlesbar. Diese eine Zeile daher separat an einem sicheren Ort
              aufbewahren (z.B. Passwort-Manager), nicht nur auf dem NAS.
            </p>
          </div>

          <div>
            <p className="font-medium text-gray-800 mb-1">Wiederherstellen</p>
            <p>
              <code className="bg-gray-50 border border-gray-200 rounded-sm px-1.5 py-0.5 font-mono text-xs">./restore.sh</code> im
              Projektordner ausführen — fragt interaktiv, welches Backup eingespielt werden soll, stoppt dafür kurz das Backend,
              spielt Datenbank (und optional den Storage-Ordner) ein und startet das Backend neu.
            </p>
            <p className="mt-1.5 text-amber-700">
              Ersetzt dabei die komplette aktuelle Datenbank — vorher sicherstellen, dass das wirklich gewollt ist.
            </p>
          </div>
        </div>
      </div>

      {meineRolle === "VORSITZ" && <BackupStatusTestBox />}

      {meineRolle === "ADMIN" && <SicherheitEinstellung />}
      {meineRolle === "ADMIN" && <ZweiFaktorEinstellung />}
      {meineRolle === "ADMIN" && <RadiusEinstellung />}
      {meineRolle && ["VORSITZ", "STELLVERTRETER", "ADMIN"].includes(meineRolle) && <GehaltstabelleZweiterFaktorEinstellung />}
      {meineRolle === "ADMIN" && <GehaltstabelleGefahrenzone />}
    </div>
  );
}

export default function Einstellungen() {
  const [tab, setTab]       = useState<Tab>("fristen");
  const [regeln, setRegeln] = useState<Aufbewahrungsregel[]>([]);
  const [laden, setLaden]   = useState(true);
  const [meineRolle, setMeineRolle] = useState<Rolle | null>(null);
  const [ohneInhalt, setOhneInhalt] = useState(false);

  useEffect(() => {
    api.einstellungen.aufbewahrung()
      .then(setRegeln)
      .catch(console.error)
      .finally(() => setLaden(false));
    api.auth.me().then(b => { setMeineRolle(b.rolle); setOhneInhalt(!!b.ohneInhaltszugriff); }).catch(() => {});
  }, []);

  function regelAktualisieren(neu: Aufbewahrungsregel) {
    setRegeln(prev => prev.map(r => r.kategorie === neu.kategorie ? neu : r));
  }

  const tabKlasse = (t: Tab) =>
    `flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
      tab === t
        ? "border-[rgb(var(--accent))] text-[rgb(var(--accent))]"
        : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
    }`;

  return (
    <div className="p-6">
      <div className="flex items-center gap-3 mb-6">
        <Settings size={22} className="text-gray-600" />
        <h1 className="text-2xl font-bold text-gray-900">Einstellungen</h1>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 mb-6">
        <button className={tabKlasse("fristen")} onClick={() => setTab("fristen")}>
          <Clock size={15} /> Löschfristen
        </button>
        <button className={tabKlasse("protokoll")} onClick={() => setTab("protokoll")}>
          <FileText size={15} /> Protokoll-Layout
        </button>
        <button className={tabKlasse("benutzer")} onClick={() => setTab("benutzer")}>
          <Users size={15} /> Benutzerverwaltung
        </button>
        <button className={tabKlasse("design")} onClick={() => setTab("design")}>
          <Palette size={15} /> Design
        </button>
        <button className={tabKlasse("system")} onClick={() => setTab("system")}>
          <FolderOpen size={15} /> System
        </button>
        {meineRolle === "ADMIN" && (
          <button className={tabKlasse("module")} onClick={() => setTab("module")}>
            <Puzzle size={15} /> Module
          </button>
        )}
        {meineRolle === "ADMIN" && (
          <button className={tabKlasse("gesetze")} onClick={() => setTab("gesetze")}>
            <Scale size={15} /> Gesetzestexte
          </button>
        )}
        {meineRolle && ["VORSITZ", "STELLVERTRETER", "ADMIN"].includes(meineRolle) && !ohneInhalt && (
          <button className={tabKlasse("amtsuebergabe")} onClick={() => setTab("amtsuebergabe")}>
            <Download size={15} /> Amtsübergabe
          </button>
        )}
      </div>

      {/* Tab: Löschfristen */}
      {tab === "fristen" && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-800">Aufbewahrungsfristen</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              Legt fest, nach wie vielen Tagen Dokumente automatisch zur Löschung vorgemerkt werden.
              Änderungen gelten nur für neu hochgeladene Dokumente.
            </p>
          </div>

          {laden ? (
            <div className="flex items-center justify-center h-32 text-gray-400">
              <Loader2 className="animate-spin mr-2" size={18} /> Laden…
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50 text-left text-xs text-gray-500 uppercase tracking-wide">
                  <th className="px-4 py-3 font-medium">Dokumentkategorie</th>
                  <th className="px-4 py-3 font-medium hidden sm:table-cell">Frist</th>
                  <th className="px-4 py-3 font-medium hidden md:table-cell">Rechtsgrundlage</th>
                  <th className="px-4 py-3 font-medium hidden sm:table-cell">Status</th>
                  <th className="px-4 py-3 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {regeln.map(r => (
                  <RegelZeile key={r.kategorie} regel={r} onGespeichert={regelAktualisieren} />
                ))}
              </tbody>
            </table>
          )}

          <div className="px-6 py-3 bg-gray-50 border-t border-gray-100 text-xs text-gray-400">
            Standardwerte: Bewerbung = 3 Monate · Alt. Bewerbung = 1 Monat · Abmahnung = 3 Jahre · Protokoll = 4 Jahre · Betriebsvereinbarung = 10 Jahre · alle übrigen = 5 Jahre. Das Löschdatum einzelner Dokumente lässt sich im Bearbeiten-Dialog des Dokuments ändern.
          </div>
        </div>
      )}

      {/* Löschfrist abgeschlossener Themenakten (Lösch-Worker, lib/themenakte.ts) */}
      {tab === "fristen" && meineRolle && ["ADMIN", "VORSITZ", "STELLVERTRETER"].includes(meineRolle) && (
        <ThemenLoeschfristBox />
      )}

      {/* Löschfrist des Audit-Logs (Lösch-Worker, lib/auditRetention.ts) */}
      {tab === "fristen" && meineRolle && ["ADMIN", "VORSITZ", "STELLVERTRETER"].includes(meineRolle) && (
        <AuditLoeschfristBox />
      )}

      {/* Feiertage für die Fristberechnung (§ 193 BGB) – Systemeinstellung, kein Inhalt */}
      {tab === "fristen" && meineRolle && ["ADMIN", "VORSITZ", "STELLVERTRETER"].includes(meineRolle) && (
        <FeiertageBox />
      )}

      {/* Dokumenteneingang: Adresse für die Empfangsbestätigung (Issue #25/#26) */}
      {tab === "fristen" && meineRolle && ["ADMIN", "VORSITZ", "STELLVERTRETER"].includes(meineRolle) && (
        <EingangMailsBox />
      )}

      {/* Fristen-Erinnerungsmail testen (nur VORSITZ/STELLVERTRETER/ADMIN) */}
      {tab === "fristen" && !ohneInhalt && meineRolle && ["ADMIN", "VORSITZ", "STELLVERTRETER"].includes(meineRolle) && (
        <FristenErinnerungTestBox />
      )}

      {/* Zeitmodell/Überstunden-Ablaufmail testen (nur VORSITZ/STELLVERTRETER/ADMIN) */}
      {tab === "fristen" && !ohneInhalt && meineRolle && ["ADMIN", "VORSITZ", "STELLVERTRETER"].includes(meineRolle) && (
        <AblaufErinnerungTestBox />
      )}

      {/* Tab: Protokoll-Layout */}
      {tab === "protokoll" && <ProtokollTab />}

      {/* Tab: Benutzerverwaltung */}
      {tab === "benutzer" && meineRolle && ["VORSITZ", "STELLVERTRETER", "ADMIN"].includes(meineRolle) && (
        <AdminZugriffEinstellung darfAendern={meineRolle !== "ADMIN"} />
      )}
      {tab === "benutzer" && meineRolle && ["VORSITZ", "STELLVERTRETER", "ADMIN"].includes(meineRolle) && <WahlQuoteEinstellung />}
      {tab === "benutzer" && <BenutzerVerwaltung eingebettet />}

      {/* Tab: Design */}
      {tab === "design" && <DesignTab />}

      {/* Tab: System */}
      {tab === "system" && <SystemTab />}

      {/* Tab: Module (nur ADMIN) */}
      {tab === "module" && meineRolle === "ADMIN" && <ModuleTab />}

      {/* Tab: Gesetzestexte (nur ADMIN) */}
      {tab === "gesetze" && meineRolle === "ADMIN" && <GesetzeTab />}

      {/* Tab: Amtsübergabe (nur VORSITZ/STELLVERTRETER/ADMIN) */}
      {tab === "amtsuebergabe" && !ohneInhalt && meineRolle && ["VORSITZ", "STELLVERTRETER", "ADMIN"].includes(meineRolle) && <AmtsuebergabeTab />}
    </div>
  );
}

// ── Tab: Amtsübergabe (nur VORSITZ/STELLVERTRETER/ADMIN) ────────────
function AmtsuebergabeTab() {
  const [laden, setLaden] = useState(false);
  const [amtszeiten, setAmtszeiten] = useState<Amtszeit[]>([]);
  const [ausgewaehlt, setAusgewaehlt] = useState(0);
  const [archivLaden, setArchivLaden] = useState(false);
  const [archivFehler, setArchivFehler] = useState("");

  useEffect(() => {
    api.export.amtszeiten().then(setAmtszeiten).catch(() => {});
  }, []);

  async function archivHerunterladen() {
    const amtszeit = amtszeiten[ausgewaehlt];
    if (!amtszeit) return;
    setArchivLaden(true);
    setArchivFehler("");
    try {
      const token = localStorage.getItem("brdms_token");
      const res = await fetch(api.export.protokolleArchivUrl(amtszeit.von, amtszeit.bis), {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.fehler ?? `HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `BR-DMS_Protokoll-Archiv_${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setArchivFehler(err instanceof Error ? err.message : "Archiv konnte nicht erstellt werden");
    } finally {
      setArchivLaden(false);
    }
  }

  // Geschützter Endpoint (Login nötig) – ein einfacher <a href> würde den
  // Auth-Token nicht mitschicken und nur eine 401-Fehlerseite liefern.
  async function pdfOeffnen() {
    setLaden(true);
    const tab = window.open("", "_blank");
    try {
      const token = localStorage.getItem("brdms_token");
      const res = await fetch(api.export.amtsuebergabeUrl(), {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      if (tab) tab.location.href = url; else window.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      if (tab) tab.close();
      alert("PDF konnte nicht erstellt werden");
    } finally {
      setLaden(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <div className="flex items-start gap-3">
          <Download className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
          <div>
            <h2 className="font-semibold text-gray-800">Amtsübergabe-Export</h2>
            <p className="text-sm text-gray-500 mt-0.5 mb-3">
              Erstellt eine lesbare PDF-Übersicht — gedacht als Grundlage für ein
              Übergabegespräch, nicht als vollständiger Datenexport.
            </p>
            <button
              onClick={pdfOeffnen}
              disabled={laden}
              className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-white text-sm rounded-lg hover:bg-amber-700 disabled:opacity-60 transition-colors font-medium"
            >
              {laden ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              PDF öffnen
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
        <div className="flex items-start gap-3">
          <Download className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
          <div className="flex-1">
            <h2 className="font-semibold text-gray-800">Protokoll-Archiv (ZIP)</h2>
            <p className="text-sm text-gray-500 mt-0.5 mb-3">
              Alle finalen Sitzungsprotokolle der gewählten Amtszeit als ZIP – unabhängig von
              Löschfristen, als vollständiges Backup zur Übergabe an den nachfolgenden Betriebsrat.
            </p>
            {amtszeiten.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={ausgewaehlt}
                  onChange={e => setAusgewaehlt(Number(e.target.value))}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  {amtszeiten.map((a, i) => <option key={i} value={i}>{a.label}</option>)}
                </select>
                <button
                  onClick={archivHerunterladen}
                  disabled={archivLaden}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-white text-sm rounded-lg hover:bg-amber-700 disabled:opacity-60 transition-colors font-medium"
                >
                  {archivLaden ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  ZIP herunterladen
                </button>
              </div>
            )}
            {archivFehler && <p className="text-sm text-red-600 mt-2">{archivFehler}</p>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-800 text-sm mb-3">Im PDF enthalten</h3>
          <ul className="text-sm text-gray-600 space-y-1.5 list-disc list-inside">
            <li>Aktive BR-Mitglieder (Name, E-Mail, Rolle)</li>
            <li>Alle aktiven Dokumente nach Kategorie — Titel, Aktenzeichen, offene Fristen, Status</li>
            <li>Beschlussregister — alle finalisierten Beschlüsse mit Sitzung/TOP, Antragstext, Ergebnis, Rechtsgrundlage</li>
          </ul>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
          <h3 className="font-semibold text-gray-800 text-sm mb-3">Bleibt im System (nicht im PDF)</h3>
          <ul className="text-sm text-gray-600 space-y-1.5 list-disc list-inside">
            <li>Die Dokument-Dateien selbst (nur Titel/Metadaten werden gelistet)</li>
            <li>Sitzungsprotokolle im Volltext (separat als ZIP-Archiv oben)</li>
            <li>Aufgaben, Zeiträume, Themen-Backlog</li>
            <li>Eingruppierung, Schulungsverwaltung/Qualifikationsmatrix</li>
            <li>Betriebsvereinbarungs-Register, Wissensarchiv, Ressourcen</li>
            <li>Audit-Log, Kommentare, Kummerkasten-Einträge</li>
            <li>Benutzerkonten selbst (keine Zugangsdaten im Export)</li>
          </ul>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="font-semibold text-gray-800 text-sm mb-3">So übergebt ihr das System an einen neuen Kopf</h3>
        <ol className="text-sm text-gray-600 space-y-2.5 list-decimal list-inside">
          <li>Neue/n Vorsitzende/n bzw. Stellvertretung unter <b>Benutzerverwaltung</b> mit passender Rolle anlegen.</li>
          <li>Dieses PDF exportieren und im Übergabegespräch gemeinsam durchgehen.</li>
          <li>Alte, ausscheidende Zugänge in der <b>Benutzerverwaltung</b> <em>deaktivieren</em> (nicht löschen) — die Historie (wer hat was erstellt/entschieden) bleibt so nachvollziehbar. Löschen ist nur für nie genutzte Test-Accounts gedacht.</li>
          <li>
            Die eigentliche System-Administration (NAS-Zugang, Docker, Datenbank-Zugangsdaten) läuft
            komplett <em>außerhalb</em> dieser App und wird hier nicht exportiert — das muss separat
            und sicher weitergegeben werden (z.B. Passwort-Manager statt E-Mail/Chat).
          </li>
          <li>Für eine vollständige technische Sicherung inkl. aller Dateien und Datenbank-Inhalte: Datenbank-Backup erstellen (siehe Backup/Restore).</li>
        </ol>
      </div>
    </div>
  );
}

// ── Tab: Module (nur ADMIN) ─────────────────────────────────────────
function ModuleTab() {
  const [module, setModule] = useState<Record<ModuleKey, boolean> | null>(null);
  const [laden, setLaden]   = useState(true);
  const [speichertKey, setSpeichertKey] = useState<ModuleKey | null>(null);
  const [fehler, setFehler] = useState("");

  useEffect(() => {
    api.einstellungen.module()
      .then(setModule)
      .catch(() => setFehler("Konnte Modul-Status nicht laden"))
      .finally(() => setLaden(false));
  }, []);

  async function umschalten(key: ModuleKey) {
    if (!module) return;
    const neuerWert = !module[key];
    setSpeichertKey(key);
    setFehler("");
    try {
      await api.einstellungen.moduleSpeichern({ [key]: neuerWert });
      setModule(prev => prev ? { ...prev, [key]: neuerWert } : prev);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler beim Speichern");
    } finally {
      setSpeichertKey(null);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100">
        <h2 className="font-semibold text-gray-800">Module</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Optionale Module ein-/ausblenden — praktisch bei Installationen für andere Betriebsräte,
          die nicht alle Funktionen brauchen. Deaktivierte Module verschwinden aus der Seitenleiste.
        </p>
      </div>

      {laden ? (
        <div className="flex items-center justify-center h-32 text-gray-400">
          <Loader2 className="animate-spin mr-2" size={18} /> Laden…
        </div>
      ) : (
        <div className="divide-y divide-gray-50">
          {MODULE_KEYS.map(key => {
            const aktiv = module?.[key] ?? true;
            return (
              <div key={key} className="px-6 py-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-gray-800">{MODULE_LABEL[key].name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{MODULE_LABEL[key].beschreibung}</p>
                </div>
                <button
                  onClick={() => umschalten(key)}
                  disabled={speichertKey === key}
                  role="switch"
                  aria-checked={aktiv}
                  title={aktiv ? "Aktiv – klicken zum Deaktivieren" : "Deaktiviert – klicken zum Aktivieren"}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${
                    aktiv ? "bg-[rgb(var(--accent))]" : "bg-gray-300"
                  }`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${aktiv ? "translate-x-6" : "translate-x-1"}`} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {fehler && (
        <div className="px-6 py-3 bg-red-50 border-t border-red-100 text-red-700 text-sm">{fehler}</div>
      )}
    </div>
  );
}

// ── Empfangsbestätigung: Adresse der Personalabteilung ────────────────────────
// Die Meldungen über neue Eingänge (Fristsachen sofort, übrige gesammelt) stellt jede Person
// unter "Mein Konto" → Benachrichtigungen ein (Backend: lib/eingangMeldung.ts).

function EingangMailsBox() {
  const [stand, setStand]           = useState<EingangMailsEinstellung | null>(null);
  const [hrAdresse, setHrAdresse]   = useState("");
  const [hrGespeichert, setHrGespeichert] = useState(false);
  const [fehler, setFehler]         = useState("");

  useEffect(() => {
    api.einstellungen.eingangMails().then(s => { setStand(s); setHrAdresse(s.hrAdresse); })
      .catch(err => setFehler(err instanceof Error ? err.message : "Einstellung konnte nicht geladen werden"));
  }, []);

  async function hrSpeichern() {
    if (!stand) return;
    setFehler("");
    try {
      const r = await api.einstellungen.eingangMailsSpeichern({ hrAdresse });
      setStand({ ...stand, ...r });
      setHrAdresse(r.hrAdresse);
      setHrGespeichert(true);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler beim Speichern");
    }
  }

  return (
    <div className="mt-6 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100">
        <h2 className="font-semibold text-gray-800">Dokumenteneingang</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Vorsitz und Stellvertretung werden über neue Eingänge benachrichtigt: Fristsachen sofort, übrige Dokumente
          gesammelt, wenn sie nach 15 Minuten noch ungelesen sind. Jede Person stellt das unter „Mein Konto“ →
          Benachrichtigungen selbst ein.
        </p>
        {stand && !stand.smtpAktiv && (
          <p className="flex items-start gap-1.5 text-xs text-amber-700 mt-2">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            Kein Mailserver eingerichtet (SMTP_HOST in der .env) – es werden keine Mails verschickt.
          </p>
        )}
      </div>
      <div className="px-6 py-3 bg-gray-50">
        <label className="block">
          <span className="text-sm font-medium text-gray-800">Empfangsbestätigung an</span>
          <span className="block text-xs text-gray-500 mt-0.5">
            Adresse der Personalabteilung. Nach bestätigtem Zugang lässt sich im Dokumenteneingang per Knopfdruck eine
            Empfangsbestätigung mit dem Zugangszeitpunkt dorthin schicken – vor dem Senden änderbar.
          </span>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              type="email"
              value={hrAdresse}
              placeholder="personal@firma.de"
              onChange={e => { setHrAdresse(e.target.value); setHrGespeichert(false); }}
              className="w-full max-w-sm rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <button
              onClick={hrSpeichern}
              disabled={!stand || hrAdresse.trim().toLowerCase() === stand.hrAdresse}
              className="flex items-center gap-1.5 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
            >
              <Save size={14} /> Speichern
            </button>
            {hrGespeichert && <span className="text-xs text-green-700">✓ Gespeichert</span>}
          </div>
        </label>
      </div>
      {fehler && (
        <div className="px-6 py-3 bg-red-50 border-t border-red-100 text-red-700 text-sm">{fehler}</div>
      )}
    </div>
  );
}

// ── Löschfrist der Themenakten ───────────────────────────────────────

function ThemenLoeschfristBox() {
  const [jahre, setJahre]   = useState<number | null>(null);
  const [eingabe, setEingabe] = useState("");
  const [gespeichert, setGespeichert] = useState(false);
  const [fehler, setFehler] = useState("");

  useEffect(() => {
    api.themenakte.loeschfrist().then(r => { setJahre(r.jahre); setEingabe(String(r.jahre)); }).catch(e => setFehler(e instanceof Error ? e.message : "Fehler"));
  }, []);

  async function speichern() {
    setFehler("");
    try {
      const r = await api.themenakte.loeschfristSpeichern(Number(eingabe));
      setJahre(r.jahre);
      setGespeichert(true);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Fehler");
    }
  }

  const gueltig = /^\d+$/.test(eingabe) && Number(eingabe) <= 30;
  return (
    <div className="mt-6 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100">
        <h2 className="font-semibold text-gray-800">Themenakten</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Abgeschlossene Themen werden samt Beiträgen gelöscht, wenn sie so viele Jahre abgeschlossen sind.
          Verknüpfte Dokumente, TOPs und Aufgaben bleiben – für sie gelten ihre eigenen Fristen. 0 = nie automatisch.
        </p>
      </div>
      <div className="px-6 py-3 flex flex-wrap items-center gap-2">
        <input
          type="number" min={0} max={30} value={eingabe}
          onChange={e => { setEingabe(e.target.value); setGespeichert(false); }}
          className="w-24 rounded-lg border border-gray-300 px-3 py-2 text-sm"
          aria-label="Jahre nach Abschluss"
        />
        <span className="text-sm text-gray-600">Jahre nach „abgeschlossen“</span>
        <button
          onClick={speichern}
          disabled={jahre === null || !gueltig || Number(eingabe) === jahre}
          className="flex items-center gap-1.5 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
        >
          <Save size={14} /> Speichern
        </button>
        {gespeichert && <span className="text-xs text-green-700">✓ Gespeichert</span>}
      </div>
      {fehler && <div className="px-6 py-3 bg-red-50 border-t border-red-100 text-red-700 text-sm">{fehler}</div>}
    </div>
  );
}

// ── Löschfrist des Audit-Logs ──────────────────────────────────────────

function AuditLoeschfristBox() {
  const [jahre, setJahre]   = useState<number | null>(null);
  const [eingabe, setEingabe] = useState("");
  const [gespeichert, setGespeichert] = useState(false);
  const [fehler, setFehler] = useState("");

  useEffect(() => {
    api.einstellungen.auditLoeschfrist().then(r => { setJahre(r.jahre); setEingabe(String(r.jahre)); }).catch(e => setFehler(e instanceof Error ? e.message : "Fehler"));
  }, []);

  async function speichern() {
    setFehler("");
    try {
      const r = await api.einstellungen.auditLoeschfristSpeichern(Number(eingabe));
      setJahre(r.jahre);
      setGespeichert(true);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Fehler");
    }
  }

  const gueltig = /^\d+$/.test(eingabe) && Number(eingabe) <= 30;
  return (
    <div className="mt-6 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100">
        <h2 className="font-semibold text-gray-800">Audit-Log</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Protokolleinträge (wer hat was wann gemacht) werden nach so vielen Jahren automatisch gelöscht
          (DSGVO-Speicherbegrenzung). 0 = nie automatisch.
        </p>
      </div>
      <div className="px-6 py-3 flex flex-wrap items-center gap-2">
        <input
          type="number" min={0} max={30} value={eingabe}
          onChange={e => { setEingabe(e.target.value); setGespeichert(false); }}
          className="w-24 rounded-lg border border-gray-300 px-3 py-2 text-sm"
          aria-label="Jahre bis zur Löschung"
        />
        <span className="text-sm text-gray-600">Jahre Aufbewahrung</span>
        <button
          onClick={speichern}
          disabled={jahre === null || !gueltig || Number(eingabe) === jahre}
          className="flex items-center gap-1.5 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
        >
          <Save size={14} /> Speichern
        </button>
        {gespeichert && <span className="text-xs text-green-700">✓ Gespeichert</span>}
      </div>
      {fehler && <div className="px-6 py-3 bg-red-50 border-t border-red-100 text-red-700 text-sm">{fehler}</div>}
    </div>
  );
}

// ── Feiertage für die Fristberechnung ────────────────────────────────
// Fristen nach § 99/§ 102 BetrVG enden nach § 193 BGB nicht an Samstag, Sonntag
// oder Feiertag, sondern am nächsten Werktag. Welche Tage Feiertag sind, hängt
// vom Bundesland ab (backend/src/lib/feiertage.ts).
function FeiertageBox() {
  const [daten, setDaten]           = useState<FeiertagsEinstellung | null>(null);
  const [bundesland, setBundesland] = useState("");
  const [zusatz, setZusatz]         = useState<string[]>([]);
  const [speichert, setSpeichert]   = useState(false);
  const [gespeichert, setGespeichert] = useState(false);
  const [fehler, setFehler]         = useState("");

  function laden() {
    api.einstellungen.feiertage()
      .then(d => { setDaten(d); setBundesland(d.bundesland ?? ""); setZusatz(d.zusatz); })
      .catch(err => setFehler(err instanceof Error ? err.message : "Feiertage konnten nicht geladen werden"));
  }
  useEffect(laden, []);

  async function speichern() {
    setSpeichert(true);
    setFehler("");
    setGespeichert(false);
    try {
      await api.einstellungen.feiertageSpeichern(bundesland || null, zusatz);
      setGespeichert(true);
      laden();   // Vorschau neu berechnen
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler beim Speichern");
    } finally {
      setSpeichert(false);
    }
  }

  if (!daten) {
    return fehler
      ? <div className="mt-6 bg-red-50 border border-red-100 text-red-700 text-sm rounded-xl px-6 py-3">{fehler}</div>
      : null;
  }

  const geaendert = bundesland !== (daten.bundesland ?? "")
    || [...zusatz].sort().join() !== [...daten.zusatz].sort().join();
  const jahre = [...new Set(daten.vorschau.map(f => f.datum.slice(0, 4)))];

  return (
    <div className="mt-6 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100">
        <h2 className="font-semibold text-gray-800">Feiertage für die Fristberechnung</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          Fällt das Ende einer Frist (z. B. § 99 oder § 102 BetrVG) auf einen Samstag, Sonntag oder Feiertag,
          endet sie erst am nächsten Werktag (§ 193 BGB). Maßgeblich sind die Feiertage am Sitz des Betriebs.
        </p>
      </div>

      <div className="px-6 py-4 space-y-4">
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Bundesland</span>
          <select
            value={bundesland}
            onChange={e => { setBundesland(e.target.value); setGespeichert(false); }}
            className="mt-1 block w-full max-w-sm rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">– nicht festgelegt (nur bundesweite Feiertage) –</option>
            {Object.entries(daten.bundeslaender).map(([kuerzel, name]) => (
              <option key={kuerzel} value={kuerzel}>{name}</option>
            ))}
          </select>
        </label>
        {!daten.bundesland && (
          <p className="flex items-start gap-1.5 text-xs text-amber-700">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            Ohne Bundesland zählen nur bundesweite Feiertage. Fristen enden dann ggf. einen Tag früher als nötig – nie später.
          </p>
        )}

        <fieldset>
          <legend className="text-sm font-medium text-gray-700">Regionale Feiertage (nur wenn sie am Betriebssitz gelten)</legend>
          <div className="mt-1 space-y-1">
            {Object.entries(daten.zusatzFeiertage).map(([schluessel, beschreibung]) => (
              <label key={schluessel} className="flex items-start gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={zusatz.includes(schluessel)}
                  onChange={e => {
                    setGespeichert(false);
                    setZusatz(z => e.target.checked ? [...z, schluessel] : z.filter(x => x !== schluessel));
                  }}
                />
                {beschreibung}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex items-center gap-3">
          <button
            onClick={speichern}
            disabled={!geaendert || speichert}
            className="flex items-center gap-1.5 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
          >
            {speichert ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Speichern
          </button>
          {gespeichert && <span className="text-xs text-green-700">✓ Gespeichert – gilt für neu angelegte Fristen</span>}
        </div>
      </div>

      <details className="px-6 py-3 border-t border-gray-100 bg-gray-50 text-sm">
        <summary className="cursor-pointer text-gray-700">
          Feiertage {jahre.join(" und ")} ({daten.bundesland ? daten.bundeslaender[daten.bundesland] : "bundesweit"})
        </summary>
        <div className="mt-2 grid gap-x-8 sm:grid-cols-2">
          {jahre.map(jahr => (
            <ul key={jahr} className="text-xs text-gray-600 space-y-0.5">
              {daten.vorschau.filter(f => f.datum.startsWith(jahr)).map(f => (
                <li key={f.datum}>
                  <span className="inline-block w-28 tabular-nums">
                    {new Date(`${f.datum}T12:00:00`).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" })}
                  </span>
                  {f.name}
                </li>
              ))}
            </ul>
          ))}
        </div>
      </details>

      {fehler && (
        <div className="px-6 py-3 bg-red-50 border-t border-red-100 text-red-700 text-sm">{fehler}</div>
      )}
    </div>
  );
}

// ── Fristen-Erinnerungsmail testen ───────────────────────────────────
// Läuft normalerweise täglich 07:00 Uhr automatisch (nur an VORSITZ/STELLVERTRETER,
// nur wenn Fristen in den nächsten 7 Tagen fällig sind) – zum Nachprüfen, ob das
// wirklich funktioniert, hier direkt auslösbar statt bis morgen früh zu warten.
function FristenErinnerungTestBox() {
  const [laeuft, setLaeuft]     = useState(false);
  const [ergebnis, setErgebnis] = useState<Awaited<ReturnType<typeof api.fristen.erinnerungTesten>> | null>(null);
  const [fehler, setFehler]     = useState("");
  const [aktiv, setAktiv]       = useState<boolean | null>(null);
  const [umschaltet, setUmschaltet] = useState(false);

  useEffect(() => {
    api.einstellungen.fristenErinnerung().then(r => setAktiv(r.aktiv)).catch(() => {});
  }, []);

  async function umschalten() {
    if (aktiv === null) return;
    setUmschaltet(true);
    try {
      const r = await api.einstellungen.fristenErinnerungSpeichern(!aktiv);
      setAktiv(r.ok ? !aktiv : aktiv);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler beim Umschalten");
    } finally {
      setUmschaltet(false);
    }
  }

  async function testen() {
    setLaeuft(true);
    setFehler("");
    setErgebnis(null);
    try {
      setErgebnis(await api.fristen.erinnerungTesten());
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler beim Testen");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div className="mt-6 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold text-gray-800">Fristen-Erinnerungsmail</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Läuft automatisch täglich um 07:00 Uhr – schickt eine Zusammenfassung an VORSITZ/STELLVERTRETER,
            aber nur wenn in den nächsten 7 Tagen tatsächlich Fristen fällig werden. Hier direkt testen,
            statt bis morgen zu warten.
          </p>
        </div>
        <button
          onClick={testen}
          disabled={laeuft}
          className="flex items-center gap-1.5 shrink-0 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
        >
          {laeuft ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
          Jetzt testen
        </button>
      </div>

      <div className="px-6 py-3 border-b border-gray-100 flex items-center justify-between gap-4 bg-gray-50">
        <div>
          <p className="text-sm font-medium text-gray-800">Automatischer Versand (täglich 07:00 Uhr)</p>
          <p className="text-xs text-gray-500 mt-0.5">
            Zum Pausieren ausschalten – „Jetzt testen" oben funktioniert unabhängig davon immer.
          </p>
        </div>
        <button
          onClick={umschalten}
          disabled={aktiv === null || umschaltet}
          role="switch"
          aria-checked={aktiv ?? false}
          title={aktiv ? "Aktiv – klicken zum Pausieren" : "Pausiert – klicken zum Aktivieren"}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${
            aktiv ? "bg-[rgb(var(--accent))]" : "bg-gray-300"
          }`}
        >
          <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${aktiv ? "translate-x-6" : "translate-x-1"}`} />
        </button>
      </div>

      {ergebnis && (
        <div className="px-6 py-4 text-sm space-y-1">
          <p className="text-gray-700">
            {ergebnis.fristenAnzahl === 0
              ? "Keine Fristen in den nächsten 7 Tagen fällig – deshalb wurde nichts verschickt (kein Fehler)."
              : ergebnis.empfaengerAnzahl === 0
              ? `${ergebnis.fristenAnzahl} fällige Frist(en) gefunden, aber keine aktiven Benutzer mit Rolle VORSITZ/STELLVERTRETER.`
              : `${ergebnis.fristenAnzahl} fällige Frist(en) · ${ergebnis.gesendetAn.length}/${ergebnis.empfaengerAnzahl} Mail(s) erfolgreich versendet.`}
          </p>
          {ergebnis.gesendetAn.length > 0 && (
            <p className="text-green-700 text-xs">✓ Gesendet an: {ergebnis.gesendetAn.join(", ")}</p>
          )}
          {ergebnis.fehlgeschlagenAn.length > 0 && (
            <div className="text-red-700 text-xs">
              {ergebnis.fehlgeschlagenAn.map(f => (
                <p key={f.email}>✗ {f.email}: {f.fehler}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {fehler && (
        <div className="px-6 py-3 bg-red-50 border-t border-red-100 text-red-700 text-sm">{fehler}</div>
      )}
    </div>
  );
}

// ── Backup-Wochenübersicht testen ────────────────────────────────────
// Läuft normalerweise wöchentlich montags um 07:00 Uhr automatisch (nur an
// VORSITZ, nicht Stellvertretung) – hier direkt testen statt bis Montag zu warten.
function BackupStatusTestBox() {
  const [laeuft, setLaeuft]     = useState(false);
  const [ergebnis, setErgebnis] = useState<Awaited<ReturnType<typeof api.einstellungen.backupStatusTesten>> | null>(null);
  const [fehler, setFehler]     = useState("");

  async function testen() {
    setLaeuft(true);
    setFehler("");
    setErgebnis(null);
    try {
      setErgebnis(await api.einstellungen.backupStatusTesten());
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler beim Testen");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div className="mt-6 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold text-gray-800">Backup-Wochenübersicht</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Läuft automatisch montags um 07:00 Uhr – schickt nur an den Vorsitz eine Übersicht der Backups
            und warnt, wenn das jüngste älter als 2 Tage, unvollständig oder unverschlüsselt ist.
          </p>
        </div>
        <button
          onClick={testen}
          disabled={laeuft}
          className="flex items-center gap-1.5 shrink-0 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
        >
          {laeuft ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
          Jetzt testen
        </button>
      </div>

      {ergebnis && (
        <div className="px-6 py-4 text-sm space-y-1">
          <p className="text-gray-700">
            {ergebnis.empfaengerAnzahl === 0
              ? "Kein aktiver Vorsitz-Benutzer gefunden – es wurde niemand benachrichtigt."
              : `${ergebnis.anzahl} Backup(s) gefunden · ${ergebnis.gesendetAn.length}/${ergebnis.empfaengerAnzahl} Mail(s) erfolgreich versendet.`}
          </p>
          {ergebnis.warnung && (
            <p className="text-amber-700 text-xs">⚠ {ergebnis.warnung}</p>
          )}
          {ergebnis.gesendetAn.length > 0 && (
            <p className="text-green-700 text-xs">✓ Gesendet an: {ergebnis.gesendetAn.join(", ")}</p>
          )}
          {ergebnis.fehlgeschlagenAn.length > 0 && (
            <div className="text-red-700 text-xs">
              {ergebnis.fehlgeschlagenAn.map(f => (
                <p key={f.email}>✗ {f.email}: {f.fehler}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {fehler && (
        <div className="px-6 py-3 bg-red-50 border-t border-red-100 text-red-700 text-sm">{fehler}</div>
      )}
    </div>
  );
}

// ── Zeitmodell/Überstunden-Ablaufmail testen ─────────────────────────
// Läuft normalerweise monatlich am 15. um 07:00 Uhr automatisch (nur an
// VORSITZ/STELLVERTRETER, nur wenn im laufenden Kalendermonat Zeitmodell- oder
// Überstunden-Zeiträume auslaufen) – zum Nachprüfen hier direkt auslösbar statt
// bis zum nächsten 15. zu warten.
function AblaufErinnerungTestBox() {
  const [laeuft, setLaeuft]     = useState(false);
  const [ergebnis, setErgebnis] = useState<Awaited<ReturnType<typeof api.ablauf.testen>> | null>(null);
  const [fehler, setFehler]     = useState("");

  async function testen() {
    setLaeuft(true);
    setFehler("");
    setErgebnis(null);
    try {
      setErgebnis(await api.ablauf.testen());
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler beim Testen");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div className="mt-6 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold text-gray-800">Zeitmodell/Überstunden-Ablaufmail</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Läuft automatisch monatlich am 15. um 07:00 Uhr – schickt eine Zusammenfassung an VORSITZ/STELLVERTRETER,
            aber nur wenn im laufenden Monat (1. bis letzter Tag) tatsächlich Zeitmodell- oder Überstunden-Zeiträume
            auslaufen. Hier direkt testen, statt bis zum nächsten 15. zu warten.
          </p>
        </div>
        <button
          onClick={testen}
          disabled={laeuft}
          className="flex items-center gap-1.5 shrink-0 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
        >
          {laeuft ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
          Jetzt testen
        </button>
      </div>

      {ergebnis && (
        <div className="px-6 py-4 text-sm space-y-1">
          <p className="text-gray-700">
            {ergebnis.eintraegeAnzahl === 0
              ? "Keine Zeitmodell-/Überstunden-Zeiträume laufen diesen Monat aus – deshalb wurde nichts verschickt (kein Fehler)."
              : ergebnis.empfaengerAnzahl === 0
              ? `${ergebnis.eintraegeAnzahl} auslaufende(r) Zeitraum/Zeiträume gefunden, aber keine aktiven Benutzer mit Rolle VORSITZ/STELLVERTRETER.`
              : `${ergebnis.eintraegeAnzahl} auslaufende(r) Zeitraum/Zeiträume · ${ergebnis.gesendetAn.length}/${ergebnis.empfaengerAnzahl} Mail(s) erfolgreich versendet.`}
          </p>
          {ergebnis.gesendetAn.length > 0 && (
            <p className="text-green-700 text-xs">✓ Gesendet an: {ergebnis.gesendetAn.join(", ")}</p>
          )}
          {ergebnis.fehlgeschlagenAn.length > 0 && (
            <div className="text-red-700 text-xs">
              {ergebnis.fehlgeschlagenAn.map(f => (
                <p key={f.email}>✗ {f.email}: {f.fehler}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {fehler && (
        <div className="px-6 py-3 bg-red-50 border-t border-red-100 text-red-700 text-sm">{fehler}</div>
      )}
    </div>
  );
}

// ── Tab: Gesetzestexte (nur ADMIN) ───────────────────────────────────
function GesetzeTab() {
  const [status, setStatus]   = useState<GesetzStatus[] | null>(null);
  const [laden, setLaden]     = useState(true);
  const [aktualisiert, setAktualisiert] = useState(false);
  const [letzteAenderungen, setLetzteAenderungen] = useState<Record<string, { neu: string[]; geaendert: string[]; istErstimport: boolean }>>({});
  const [fehlerZeilen, setFehlerZeilen] = useState<Record<string, string>>({});
  const [fehler, setFehler]   = useState("");

  const [workerLaeuft, setWorkerLaeuft] = useState(false);
  const [workerErgebnis, setWorkerErgebnis] = useState<Awaited<ReturnType<typeof api.gesetze.workerTesten>> | null>(null);

  useEffect(() => { laden_(); }, []);

  async function laden_() {
    setLaden(true);
    try {
      setStatus(await api.gesetze.status());
    } catch {
      setFehler("Konnte Status nicht laden");
    } finally {
      setLaden(false);
    }
  }

  async function jetztAktualisieren() {
    setAktualisiert(true);
    setFehler("");
    setFehlerZeilen({});
    try {
      const { ergebnisse } = await api.gesetze.aktualisieren();
      const zeilenFehler: Record<string, string> = {};
      const aenderungen: Record<string, { neu: string[]; geaendert: string[]; istErstimport: boolean }> = {};
      for (const e of ergebnisse) {
        if (e.fehler) zeilenFehler[e.slug] = e.fehler;
        aenderungen[e.slug] = { neu: e.neu, geaendert: e.geaendert, istErstimport: e.istErstimport };
      }
      setFehlerZeilen(zeilenFehler);
      setLetzteAenderungen(aenderungen);
      await laden_();
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler beim Aktualisieren");
    } finally {
      setAktualisiert(false);
    }
  }

  async function workerTesten() {
    setWorkerLaeuft(true);
    setFehler("");
    setWorkerErgebnis(null);
    try {
      const ergebnis = await api.gesetze.workerTesten();
      setWorkerErgebnis(ergebnis);
      await laden_();
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Fehler beim Testen");
    } finally {
      setWorkerLaeuft(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold text-gray-800">Gesetzestexte</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              Statischer Import von gesetze-im-internet.de – macht die Paragraphen offline
              und volltextdurchsuchbar (über die Suche oben in der Seitenleiste).
              Läuft automatisch monatlich am 1. um 03:00 Uhr, hier auch manuell auslösbar.
            </p>
          </div>
          <button
            onClick={jetztAktualisieren}
            disabled={aktualisiert}
            className="flex items-center gap-1.5 shrink-0 bg-[rgb(var(--accent))] hover:brightness-90 disabled:opacity-60 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
          >
            {aktualisiert ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            Jetzt aktualisieren
          </button>
        </div>

        {laden ? (
          <div className="flex items-center justify-center h-32 text-gray-400">
            <Loader2 className="animate-spin mr-2" size={18} /> Laden…
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left text-xs text-gray-500 uppercase tracking-wide">
                <th className="px-6 py-3 font-medium">Gesetz</th>
                <th className="px-4 py-3 font-medium">Paragraphen</th>
                <th className="px-4 py-3 font-medium">Stand</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {status?.map(s => {
                const aenderung = letzteAenderungen[s.slug];
                return (
                  <tr key={s.slug}>
                    <td className="px-6 py-3 font-medium text-gray-800">{s.name}</td>
                    <td className="px-4 py-3 text-gray-600">
                      {s.anzahl > 0 ? s.anzahl : <span className="text-gray-400">noch nicht importiert</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {s.aktualisiertAm
                        ? new Date(s.aktualisiertAm).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
                        : "–"}
                      {fehlerZeilen[s.slug] && (
                        <span className="block text-red-600 text-xs mt-0.5">Fehler: {fehlerZeilen[s.slug]}</span>
                      )}
                      {aenderung && !aenderung.istErstimport && aenderung.geaendert.length > 0 && (
                        <span className="block text-amber-700 text-xs mt-0.5">Geändert: {aenderung.geaendert.join(", ")}</span>
                      )}
                      {aenderung && !aenderung.istErstimport && aenderung.neu.length > 0 && (
                        <span className="block text-green-700 text-xs mt-0.5">Neu: {aenderung.neu.join(", ")}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {fehler && (
          <div className="px-6 py-3 bg-red-50 border-t border-red-100 text-red-700 text-sm">{fehler}</div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold text-gray-800">Automatischen Ablauf testen</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              Führt genau das aus, was auch nachts um 3 Uhr automatisch passiert – inklusive
              Nachricht an VORSITZ/STELLVERTRETER, falls sich an einem bereits bekannten
              Paragraphen wirklich etwas geändert hat (der allererste Import zählt nicht als Änderung).
            </p>
          </div>
          <button
            onClick={workerTesten}
            disabled={workerLaeuft}
            className="flex items-center gap-1.5 shrink-0 border border-[rgb(var(--accent))] text-[rgb(var(--accent))] hover:bg-[rgb(var(--accent))] hover:text-white disabled:opacity-60 text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
          >
            {workerLaeuft ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            Jetzt testen
          </button>
        </div>

        {workerErgebnis && (
          <div className="px-6 py-4 text-sm space-y-1">
            {workerErgebnis.relevanteAenderungen.length === 0 ? (
              <p className="text-gray-700">Keine relevanten Änderungen gefunden – deshalb wurde keine Nachricht verschickt.</p>
            ) : (
              <>
                <p className="text-gray-700">
                  Änderungen gefunden, {workerErgebnis.benachrichtigt.length} Benutzer benachrichtigt:
                </p>
                {workerErgebnis.relevanteAenderungen.map(a => (
                  <p key={a.gesetz} className="text-amber-700 text-xs">{a.gesetz}: {a.paragraphen.join(", ")}</p>
                ))}
                {workerErgebnis.benachrichtigt.length > 0 && (
                  <p className="text-green-700 text-xs">✓ Nachricht an: {workerErgebnis.benachrichtigt.join(", ")}</p>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
