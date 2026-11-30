# BR-DMS – Roadmap

Stand: 28. November 2026. Hier steht, was als Nächstes kommt und was dabei schon entschieden ist –
damit an jedem Rechner nach `git pull` klar ist, wo es weitergeht.

## Erledigt

| Paket | Inhalt | Stand |
|---|---|---|
| Fristen ohne Dokument | Fristen mit Bezeichnung/Notiz ohne Dokument (Wahl, Betriebsversammlung, Erinnerung); Fristen erledigen und wieder öffnen; „Überfällig“ nach Datum; Fristnamen zentral | Okt. 2026 |
| Aufgaben + Vorhaben | „Zeiträume“ in die Aufgaben-Seite integriert: Ansichten Board, Liste (nach Vorhaben gruppiert), Zeitplan (Gantt); Begriff „Vorhaben“; `/zeitraeume` leitet um | Okt. 2026 |
| Sitzungsarten + Betriebsversammlung | Neue Arten „konstituierend“ (Standard-TOPs nach § 29) und „Betriebsversammlung“: Standard-TOPs nach § 43, Teilnehmerzahl statt Anwesenheitsliste, keine Beschlüsse, Anträge (§ 45) per Knopf ins Themen-Backlog, Fragen aus dem Kummerkasten in einen TOP übernehmen, PDF als „Einladung“ (Aushang) und „Niederschrift“; automatische Quartals-Frist (§ 43 Abs. 1), erledigt sich mit der ersten Versammlung im Quartal | Okt. 2026 |
| Wahlen (BR und JAV) | Seite „Wahlen“: Fristen für normales und vereinfachtes Verfahren, Wählerliste mit Gremiumsgröße und Mindestsitzen, PDF zum Aushang und CSV, Ergebnis übernehmen mit konstituierender Sitzung; Mitarbeiter mit Geburtsdatum und Geschlecht (Dialog und CSV-Import) | Okt. 2026 |
| Admin ohne Inhaltszugriff | Einstellung unter Benutzerverwaltung (nur Vorsitz/Stellvertretung): Admin auf die technische Verwaltung beschränken – Positivliste zentral im Backend, Navigation nur Einstellungen und Nachrichten; kein Passwort-Reset für andere, keine eigene Rollenänderung, neue Konten werden dem Vorsitz gemeldet; Rundnachrichten (Tagesordnung, „an alle“) gehen nicht mehr an ihn | Okt. 2026 |
| Sitzungsliste + TOPs ziehen | Sitzungsliste in „Kommende“ (nächste zuerst, heute zählt dazu) und „Vergangene“ gegliedert, Spalte „Dokumente“ (verknüpfte Dokumente über alle TOPs, für die JAV ohne vertrauliche TOPs); TOPs im Entwurf am Griff per Drag & Drop verschieben, Pfeile bleiben | Okt. 2026 |
| Dokumente: Kategorien + Herkunft | Kategorie-Leiste mit Zählern statt Dropdown; neue Kategorien Abmahnung (3 Jahre), Information des Arbeitgebers, Arbeits- und Gesundheitsschutz, Schriftverkehr (je 5 Jahre) samt Watch-Folder-Unterordnern; Kategorien/Aufbewahrung zentral in `backend/src/lib/kategorien.ts`; „Behandelt in Sitzung/TOP“ in Liste und Vorschau; Löschdatum je Dokument mit Vorschlag nach Kategorie-Regel, nur in der Zukunft | Okt. 2026 |
| Kleinigkeiten | Protokoll-PDF zeigt angenommene Beschlüsse grün; HTTP-Weiterleitung behält den HTTPS-Port; Ort an den Unterschriften als Einstellung statt fest im Code; Fristen im Fristenkalender bearbeiten (Bezeichnung, Datum, Notiz) | Okt. 2026 |
| Einladung, Ladung und Sitzungspaket (Paket 4) | Ladung vorab, Zweitadresse für Einladungen, Einladung per E-Mail mit Versandnachweis; Unterschriftenseite (Version + Prüfsumme) statt Komplettausdruck, Scan-Upload direkt oder per Watch-Folder-Zuordnung (`protokoll_scan` → Eingang); Sitzungspaket als ZIP, „Sitzung abschließen“ mit Checkliste → Status „Abgeschlossen“ | Okt. 2026 |
| Geschäftsordnung + SBV-Rolle | Register der Geschäftsordnung (§ 36) unter „Dokumente & Wissen“, neueste Fassung „Aktuell gültig“, nur Vorsitz/Stellvertretung pflegen (ohne Prüfung nach § 33); Rolle SBV (§ 178 SGB IX) verhält sich wie JAV; Demodaten für beides | Okt. 2026 |
| Dokumente: Vertraulichkeit in drei Stufen | „Offen“, „Vertraulich: Betriebsrat“ (Vorsitz, Stellvertretung, Admin und ordentliche Mitglieder, nicht Ersatzmitglieder; für Kündigungen/Anhörungen) und „nur Vorsitz“; zwei Felder statt Enum, damit `prisma db push` bestehende Daten behält | Okt. 2026 |
| Vertraulichkeit einheitlich | Eine Regel in `backend/src/lib/vertraulich.ts`: Vorsitz, Stellvertretung und Admin sehen alles Vertrauliche, andere nur eigene Uploads bzw. Fremdprotokolle ihres Gremiums; Stellvertretung dem Vorsitz gleichgestellt (Kommentare löschen, Audit-Log im Menü) | Okt. 2026 |
| Dashboard „Auf einen Blick“ | Vier Karten oben auf dem Dashboard: nächste Sitzung, BVs die in 90 Tagen auslaufen oder gekündigt sind, ablaufende Qualifikationen + nächster Schulungstermin, Geschlechterquote (§ 15 Abs. 2); Module/Rechte blenden Karten einzeln aus | Okt. 2026 |
| Kopfbalken + Fremdprotokolle öffnen | Suche über die volle Breite, Einstellungen/Abmelden am rechten Rand, Suchfeld abgesetzt; Fremdprotokolle per Doppelklick öffnen; Fristen-Erinnerungsmail pausierbar | Okt. 2026 |
| Gremien und Fremdprotokolle (Paket 5) | Neue Seite „Gremien“ für Ausschüsse/JAV/SBV/GBR/Wirtschaftsausschuss (nicht den BR selbst); Sitzungen optional einem Gremium zuordnen; Fremdprotokolle (hochgeladenes Protokoll mit Gremium+Datum, ohne TOPs/Anwesenheit, mit vertraulich-Flag); neues togglebares Modul „Gremien“ | Okt. 2026 |
| Dokumente: Ordnerbaum (Ablage) | Ordner und Unterordner zusätzlich zu den Kategorien (Kategorie = was es ist und welche Fristen/Aufbewahrung gelten, Ordner = wo es liegt); Baum links neben der Liste mit „Alle Dokumente“ und „Ohne Ordner“, Pfadleiste, Unterordner als Zeilen, Dokumente per Drag & Drop einsortieren, Ordner im Baum verschieben, nur leere Ordner löschen; Ordnerwahl beim Hochladen (vorbelegt) und Bearbeiten; auf dem Handy Auswahlliste; Tabelle `ordner`, Routen `backend/src/routes/ordner.ts`; keine Rechte je Ordner (Vertraulichkeit bleibt am Dokument) | Okt. 2026 |
| E-Mails als Dokumente | `.eml` (Thunderbird, Webmailer) und `.msg` (Outlook) hochladen – per Klick oder Hineinziehen – und im Watch-Folder annehmen; Titel leer = Betreff; Von/An/Cc/Datum/Betreff und Anhangliste am Dokument (`email_kopf`), Kopf, Text und Anhangnamen in der Volltextsuche; Vorschau formatiert oder „Nur Text“ in abgeschottetem iframe (keine Skripte, keine externen Inhalte – kein Tracking); Anhänge herunterladen oder als eigenes Dokument ablegen (beim Hochladen alle auf einmal), abgelegte Anhänge erben Kategorie/Ordner/Vertraulichkeit, zeigen „Anhang aus …“, keine eigenen Fristen, nicht einzeln im Eingang; Parser in `backend/src/lib/email.ts` (mailparser, @kenjiuno/msgreader) | Okt. 2026 |
| Sicherheit: Rechte, Laufzeit, Header, Überwachung | Vertraulichkeit an allen Dokument-Routen geprüft; gespeichertes XSS über TOP-Text behoben; Mitarbeiterdaten lesen/anlegen nur Mitglieder + aktiv vertretende Ersatzmitglieder, ändern/Import/Standort/löschen nur Vorsitz/Stellvertretung (Gehaltstabellen-Schalter ausgenommen), Wählerliste nur Mitglieder; echte Client-IP im Audit-Log und beim Login-Limit (`PROXY_STATIONEN`); Rate-Limit für Passwort vergessen/zurücksetzen; Node 24, nginx 1.30, Fastify 5 u. a. (`npm audit` Backend 0); Proxy mit CSP, X-Frame-Options, nosniff, HSTS, Referrer-/Permissions-Policy; Update-Skripte mit `npm audit` und frischen Basis-Images; Dependabot und CodeQL auf GitHub | Okt. 2026 |
| Demo auf dem Server | `demo_modus.sh` (status/demo/neu/echt): echte Daten samt .env nach `sicherung_vor_demo/` sichern (außerhalb der 30-Tage-Rotation), Mailversand und Watch-Folder aus, Demodaten einspielen, später alles zurück; Bestätigung per eingetipptem Wort. `restore.sh` auch ohne Rückfragen (`<datei> --mit-storage --ja`) und transaktional (Fehler → Datenbank unverändert). Handbuch 13.4 mit Anleitung Befehl für Befehl (QNAP/Synology). Kompletter Durchlauf auf einer NAS-gleichen Test-Installation geprüft | Okt. 2026 |
| Backup-Wochenübersicht | Einstellungen → System zeigt jetzt die letzten 8 Backups einzeln (Zeitpunkt, Größe, Status) statt nur das jüngste; wöchentliche Mail montags 07:00 Uhr nur an Vorsitz mit derselben Liste, warnt wenn das jüngste Backup älter als 2 Tage, unvollständig oder unverschlüsselt ist (`backend/src/lib/backups.ts`, `workers/backup.worker.ts`) | Okt. 2026 |
| Backup mit Versionsprüfung | backup.sh legt `info_<Zeit>.txt` (Version, Commit, Schema-Prüfsumme) neben jedes Backup; restore.sh zeigt beide Versionen, verweigert Backups einer neueren Version (`--trotzdem` erzwingt), leert vor dem Einspielen das Schema – vorher scheiterte ein älteres Backup an Fremdschlüsseln neuerer Tabellen – und wartet, bis das Backend die Struktur ergänzt hat; Einstellungen → System zeigt die Version je Backup; demo_modus.sh nimmt die Infodatei mit. Alle Fälle mit Wegwerf-Containern getestet | Okt. 2026 |
| Abwesenheitskalender und Ladung | Seite „Abwesenheiten“ (Sitzungen → Abwesenheiten): ganztägige Abwesenheiten mit Grund (Urlaub, Krankheit, Schulung, Dienstreise, Sonstiges) im Monatskalender mit Sitzungsterminen; eigene eintragen, Vorsitz/Stellvertretung auch für andere (JAV/SBV erreichen die Seite nicht). In „Ladung & Verhinderung“ gleicht BR-DMS den Sitzungstag ab: Hinweis je Person, Konflikt wenn trotzdem geladen, Ersatz laut Wahlrang (abwesende Ersatzmitglieder übersprungen, auch im Einzel-Vorschlag), Prognose der Beschlussfähigkeit (§ 33 Abs. 2); „Aus Kalender übernehmen“ setzt Verhindert/Kommt/Ersatz mit einem Klick, die Einladungskarte warnt vorher. Grund sehen nur Betroffene + Vorsitz/Stv. (Art. 9 DSGVO); Ersatzmitglieder ohne Vertretung nur eigene Einträge (`backend/src/lib/verfuegbarkeit.ts`, `routes/abwesenheiten.ts`). Kein externer Kalender-Import (Intranet, entschieden 16.10.2026) | Okt. 2026 |
| Termin in der Einladungsmail | Jede Einladung per E-Mail bringt die Sitzung als `Termin.ics` mit (Outlook/Thunderbird: ein Klick → Kalender), Beginn wie eingegeben in Europe/Berlin, 2 Stunden, Erinnerung 15 Min. vorher; feste UID je Sitzung, erneute Einladung nach neuer Fixierung aktualisiert den Termin; JAV/SBV ohne vertrauliche TOPs in der Beschreibung (`backend/src/lib/kalender.ts`). Ersatz für das gestrichene Kalender-Abo | Okt. 2026 |
| Version mit Commit, Fehler melden | „Über BR-DMS“ zeigt `1.3.2 · <commit>` („+“ = mit nicht committeten Änderungen deployt); die Deploy-Skripte schreiben den Stand nach `frontend/src/buildinfo.json` (ignoriert), `vite.config.ts` liest ihn bzw. lokal git. Darunter Formular „Fehler melden“: vorausgefülltes GitHub-Issue (kein Token auf dem Server, Repo öffentlich → Warnhinweis) oder E-Mail an den Support, Version/Seite (IDs entfernt)/Browser automatisch angehängt | Okt. 2026 |
| Update-Hinweis (1.3) | Backend fragt täglich `/releases/latest` auf GitHub ab (ohne Token, mit ETag, 24 h Cache in `system_einstellungen`), meldet nur höhere Major-/Minor-Versionen; Banner nur für Vorsitz, Stellvertretung, Admin, je Version ausblendbar; Fehler bleiben still; `UPDATE_CHECK_ENABLED=false` schaltet ab | Okt. 2026 |
| Anhörung: Gründe nach Gesetz, Entwurf (1.3) | Gründe-Kataloge nach § 99 Abs. 2 (Nr. 1–6) und § 102 Abs. 3 (Nr. 1–5) – die erste Fassung wich ab, alte Codes werden abgebildet; Hinweis je Grund, was konkret in die Begründung gehört; Rückfrage beim Versand ohne Grund oder mit sehr knapper Begründung; „Entwurf als PDF“ mit Wasserzeichen; Satz zu § 102 Abs. 5 mit Kündigungsschutzklage; Handbuch 3.4 | Okt. 2026 |
| Anhörung: Schweigefiktion, Versandnachweis als PDF (1.7.1) | Hinweis auf die Rechtsfolge einer verstrichenen Frist ohne Stellungnahme (§ 99 Abs. 3 Satz 2 / § 102 Abs. 2 Satz 3) in Erinnerungsmail, Vorgang-Abschnitt und Fristenkalender, rot sobald die Frist tatsächlich verstrichen ist; Versandnachweis der Einladung im Sitzungspaket zusätzlich als PDF (bisher nur CSV) | Okt. 2026 |
| Beschlussfähigkeit (§ 33 Abs. 2) (1.7.2) | Beim Finalisieren eines Beschlusses wird geprüft, ob mindestens die Hälfte der ordentlichen Mitglieder (Vorsitz/Stellv./Mitglied) teilgenommen hat; kein Blocker, nur Warnung vor dem Finalisieren (mit Bestätigen/Abbrechen) und dauerhafte Kennzeichnung am Beschluss, im Beschlussregister und im Protokoll-PDF, falls unterschritten; Soll-Stärke/Ergebnis werden zum Zeitpunkt der Abstimmung eingefroren | Okt. 2026 |
| Protokoll-Archiv zur Amtsübergabe (1.7.3) | Einstellungen → Amtsübergabe: alle finalen Sitzungsprotokolle als ZIP, wählbar je Amtszeit (aus den BR-Wahlen abgeleitet, `Wahl.konstituierendeSitzungId` markiert den Beginn einer neuen Amtszeit – kein eigenes Datenmodell nötig); unabhängig von Löschfristen, da die echten Sitzungsprotokolle ohnehin nie automatisch gelöscht werden (nur die Watch-Folder-Kategorie „Sitzungsprotokoll" hat eine 4-Jahres-Frist, betrifft separat eingereichte Dateien) | Okt. 2026 |
| Einberufung auf Antrag (§ 29 Abs. 3) (1.7.4) | Neue Karte auf der Sitzungen-Seite: Arbeitgeber-Antrag (durch ein Mitglied stellvertretend erfasst, da der AG keinen Login hat) oder Mitglieder-Antrag (sammelt Unterschriften bis ein Viertel der Soll-Stärke erreicht ist, danach automatisch Wochenfrist bis zur Sitzung, wie bei den Anhörungsfristen über §§ 187/188/193 BGB); dazu eine rein clientseitige Prüfung der Pflicht aus Satz 1 (mindestens einmal im Monat tagen) mit Warnbanner, kein Blocker | Okt. 2026 |
| Aktivitäts-Feed + mehrere Mail-Signaturen (1.9.0) | Dashboard-Kachel „Aktivitäts-Feed“ zeigt bearbeitete/erledigte Aufgaben mit Zeitraum-Filter; benannte Mail-Signaturen mit Standard je Mailart (Einladung/Gäste/Empfangsbestätigung), im Versanddialog wählbar; Gäste-Einladung als Dialog statt Browser-Prompt | Okt. 2026 |
| Geschäftsordnung: mehrere Dokumente als Paket | Eine GO-Fassung kann jetzt mehrere Dokumente verknüpfen (vorher 1-zu-1) | Okt. 2026 |
| Dokumentenliste mit Pagination | 20 Dokumente laden, „Weitere laden“-Button, Zähler „x / gesamt“ – Performance bei großen Listen | Okt. 2026 |
| Backend auf TypeScript 7 | wie das Frontend bereits zuvor | Okt. 2026 |
| Update-Absicherung (1.9.2) | kein `--accept-data-loss` mehr beim Start; Geschäftsordnungs-Dokumente werden migriert | Nov. 2026 |
| Kummerkasten: anonymer Rückkanal (1.10.0) | Einreicher bekommt einmalig einen 6-stelligen Ticket-Code und kann ohne Login Status/Antwort abrufen – inzwischen als Chat mit Rückfragen statt einzelnem Antwortfeld; gespeichert wird nur ein HMAC des Codes, Einreicher bleibt für den BR intern erkennbar, bekommt aber nie eine Benachrichtigung (Anonymität); Rate-Limits und Zeichenbegrenzung gegen Missbrauch | Nov. 2026 |
| Performance: Indizes | Fremdschlüssel-Indizes für `aufgaben` (hatte keine); GIN-Trigram-Indizes (`pg_trgm`) für die Dokumentensuche statt sequentiellem Scan bei `ILIKE` | Nov. 2026 |
| Posteingang nach Zeitraum gruppiert (1.10.1) | Nachrichtenliste im Posteingang gruppiert statt einer langen Liste | Nov. 2026 |
| Prisma 7 Umstieg (1.10.2) | Treiber-Adapter (`@prisma/adapter-pg`) statt Datenbank-URL im Schema (Prisma 7 erlaubt Letzteres nicht mehr), eigene `prisma.config.ts` für die CLI | Nov. 2026 |
| ReDoS-Fund behoben (1.10.3) | `npm audit`-Fund in `effect` (transitive Prisma-CLI-Abhängigkeit) | Nov. 2026 |
| Datenbank-Übersicht als PDF | Neues Skript `generate_db_uebersicht.py` (wie `generate_manual.py`/`generate_backup_anleitung.py`) listet aus `schema.prisma` je Tabelle die echten Spalten (Name, PostgreSQL-Typ, PK/unique/default) und alle Enum-Werte im Anhang | Nov. 2026 |

## Als Nächstes

**Entschieden (07.10.2026), in dieser Reihenfolge:**

| # | Paket | Größe | Inhalt |
|---|---|---|---|
| ✓ | Backup verschlüsseln | S | erledigt 07.10.2026: `BACKUP_KEY` in der `.env`, backup.sh verschlüsselt DB-Dump und Storage-Archiv (AES-256/PBKDF2, `.enc`), restore.sh prüft den Schlüssel vorab; Einstellungen → System warnt bei unverschlüsselten Backups; Assistent erzeugt den Schlüssel. Damit kann eine Kopie bei der IT liegen. Restore-Test mit `.enc` auf ein zweites System am 09.10.2026 erfolgreich. Offen beim Nutzer: QNAP-Snapshots einrichten, Schlüssel ausdrucken |
| ✓ | Tests für Rechte und Rollen (A) | M | erledigt 09.10.2026: `bash backend/scripts/rollentests.sh` (bzw. `npm test` im Backend) startet eine Wegwerf-PostgreSQL per Docker und prüft alle API-Routen automatisch – ohne Anmeldung 401, JAV/SBV nur Sitzungen lesen, Admin ohne Inhaltszugriff, Mindestrollen aus `erfordert()` und die Rangfolge in beide Richtungen; dazu Szenarien mit echten Daten (vertrauliche Dokumente/Fremdprotokolle/TOPs, Mitarbeiterdaten, Kummerkasten, Kommentare, Admin-Umschalter). Alle Routen mit Mindestrolle stehen in `backend/test/rechte-uebersicht.json` – eine neue oder geänderte Route fällt auf. Läuft in `deploy_update.sh` vor dem Übertragen (`OHNE_TESTS=1` überspringt) und auf GitHub (`.github/workflows/rollentests.yml`). Dabei behoben: Ersatzmitglied mit aktiver Vertretung bekam bei Mitglieder-Routen trotzdem 403; Dokument-Schnellsuche und globale Suche zeigten fremde vertrauliche Titel; JAV/SBV konnten vertrauliche TOPs über Beschlüsse, Abstimmung, Protokollblöcke und TOP-Auszug lesen und bekamen das vollständige Protokoll-PDF/Sitzungspaket samt vertraulicher TOPs (jetzt gesperrt, solange die Sitzung vertrauliche TOPs hat – ein geschwärztes Protokoll gibt es noch nicht); Aufgaben und Passwortänderung prüfen die Anmeldung vor der Eingabe |
| ✓ | Zwei-Faktor-Anmeldung (2FA) + Mein Konto | M | erledigt 11.10.2026: Einstellungen → System (nur Admin) „Aus“ (Standard, dann fragt BR-DMS nie nach einem Code) oder „An“ mit Pflicht je Rolle; TOTP per Authenticator-App ohne eigene TOTP-Bibliothek (`backend/src/lib/zweiFaktor.ts`), QR-Code über `qrcode`, Schlüssel AES-256-GCM-verschlüsselt, jeder Code nur einmal, 10 Wiederherstellungscodes als SHA-256; Login in zwei Schritten mit kurzlebigem Zwischen-Token (öffnet keine API), Pflicht-Rollen werden beim Login durch die Einrichtung geführt; Vorsitz setzt zurück („2FA reset“, Audit). Neue Seite „Mein Konto“ (Klick auf den eigenen Namen, alle Rollen): Profil, Anmelde-E-Mail ändern (nur mit Passwort, Hinweis an die alte Adresse, Name vor dem @ muss frei sein), Einladungsadresse, Passwort, „Überall sonst abmelden“, 2FA, letzte Anmeldungen. Routen `backend/src/routes/konto.ts` |
| ✓ | Anhörung als Vorgang (§ 99 / § 102) | L | erledigt 08.10.2026: Status eingegangen → beraten → beschlossen → beantwortet im Dokument unter „Vorgang"; Stellungnahme aus einem finalisierten Beschluss am TOP erzeugen (Zustimmung, Zustimmungsverweigerung mit Gründen nach § 99 Abs. 2, Widerspruch nach § 102 Abs. 3), Brief-PDF mit echtem Briefkopf wird archiviert, Versanddatum als Nachweis, zugehörige Fristen erledigen sich automatisch mit dem Versand. Ersetzt die alte Platzhalter-Briefvorlage |
| ✓ | Kostenübersicht (§ 40) | M | erledigt 11.10.2026: Seite „Kosten (§ 40)“ (Planung, abschaltbares Modul) mit Jahreswahl, Summen (abgelehnte nicht mitgezählt), Aufteilung nach Art, Posten mit Status beantragt/zugesagt/bezahlt/abgelehnt, Beschluss aus dem Register und Rechnung aus der Ablage; Export PDF/CSV (Excel, Formel-Schutz). BR-Schulungen: Haken je Qualifikation, Termine mit Kosten erscheinen automatisch (Betrag/Datum aus der Schulung, Status/Beschluss/Rechnung in der Übersicht). Lesen Mitglieder + aktive Vertretung, ändern Vorsitz/Stv. Tabelle `kostenposten`, `backend/src/routes/kosten.ts`, `lib/kosten.ts`. Einigungsstelle unter „Später“ bleibt eigenes Thema |

**Dokumentablage ausbauen (entschieden 09.10.2026), in dieser Reihenfolge:**

| # | Paket | Größe | Inhalt |
|---|---|---|---|
| ✓ | Ordnerbaum | M | erledigt 09.10.2026, siehe oben |
| ✓ | E-Mails als Dokumente | M | erledigt 09.10.2026, siehe oben. Offen: mit einer echten Outlook-`.msg` testen (es lag keine Beispieldatei vor) |
| – | Kategorie „Muster/Vorlage“ (optional) | S | nur falls Muster (z. B. Arbeitsverträge) eine eigene Aufbewahrungsregel brauchen, etwa „nie löschen“ – zurückgestellt 11.10.2026, erst wieder bei Bedarf |

Offen aus dem Sicherheits-Update vom 09.10.2026 (Backend: `npm audit` 0 Lücken nach Fastify 5, @fastify/jwt 10, nodemailer 10, adm-zip 0.6, node-cron 4):
Frontend erledigt 10.10.2026: React Router 7.18 (Open-Redirect über `<Link>`/`navigate`) und Tiptap 3.31 (`mergeAttributes`) – `npm audit` Frontend 0. Tiptap-Pakete exakt gepinnt (gegenseitige Peer-Abhängigkeiten); im Editor Underline/Link aus dem StarterKit abgeschaltet und `shouldRerenderOnTransaction` gesetzt, damit die Werkzeugleiste mitzieht. Dabei behoben: Mehr-Menü (⋯) am TOP wurde bei wenigen TOPs von der Kachel abgeschnitten, liegt jetzt als Overlay darüber.
Token-Widerruf erledigt 10.10.2026: `token_version` am Benutzer steckt als `tv` im Token; Abmelden (`POST /api/auth/logout`, auch beim automatischen Abmelden) und jeder Passwortwechsel zählen sie hoch, ältere Tokens bekommen 401. Eigener Passwortwechsel liefert einen neuen Token, die aktuelle Sitzung bleibt. Falsches aktuelles Passwort jetzt 400 statt 401 (meldete vorher ab). Deaktivieren und Rollenwechsel griffen schon vorher sofort (Rolle/aktiv kommen bei jeder Anfrage aus der Datenbank).

Bewusst später: E-Mails per IMAP selbst aus einem Postfach abholen – dafür müsste ein weiteres Passwort auf dem NAS liegen.

Bewusst nicht: Fachkommentare/Fachzeitschriften (Lizenzthema der Verlage – Gesetzestexte + Wissensarchiv
reichen) und Beschlüsse im Umlaufverfahren (BR-Beschlüsse brauchen eine Sitzung, auch per Video nach § 30 Abs. 2).

Ideen aus der Demo eines Cloud-Anbieters für Betriebsratssoftware (05.10.2026). Dessen Software läuft beim Anbieter,
BR-DMS ist der Gegenansatz (eigener Server) – einzelne Ideen übernehmen wir trotzdem.
Pakete 1–5 erledigt.

| # | Paket | Größe | Inhalt |
|---|---|---|---|
| 1 | ~~Sitzungsliste: kommend / vergangen~~ | S | erledigt, siehe oben |
| 2 | ~~TOPs per Drag & Drop~~ | S | erledigt, siehe oben |
| 3 | ~~Dokumente: Kategorien sichtbar + Herkunft~~ | S–M | erledigt, siehe oben |
| 4 | ~~Einladung, Ladung und Sitzungspaket~~ | L | erledigt, siehe oben |
| 5 | ~~Gremien und Fremdprotokolle~~ | M–L | erledigt, siehe unten |

**Paket 4 – Einladung, Ladung und Sitzungspaket** (erledigt, in Stufen)

| Stufe | Inhalt | Stand |
|---|---|---|
| 1 | Ladung vorab: Anwesenheit heißt vor der Sitzung „Ladung & Verhinderung“ (Kommt / Verhindert / Als Ersatz geladen); Anwesenheitsliste-PDF gegliedert (Mitglieder · geladene Ersatzmitglieder „für X“ · JAV · weitere Ersatzmitglieder) | erledigt |
| 2 | Zweitadresse für Einladungen je Benutzer, Absenderadresse als Einstellung | erledigt |
| 3 | Einladung per E-Mail mit Tagesordnung als PDF, Versandnachweis je Empfänger (Tabelle `einladung_versand`); neue Sitzungen laden nur noch ordentliche Mitglieder + JAV vor | erledigt (API getestet, Oberfläche noch vom Nutzer zu prüfen) |
| 4 | Unterschriftenseite des Protokolls (Version + Prüfsumme) und zwei Upload-Plätze für Scans (Anwesenheitsliste, Protokoll-Unterschriften; eine kombinierte Datei darf beide füllen); Scans auch per Watch-Folder-Unterordner `protokoll_scan` → Zuordnung im Eingang (`ScanEingang`) | erledigt (noch nicht in der Demo getestet – kein Docker/Node auf diesem Rechner verfügbar) |
| 5 | Sitzungspaket als ZIP (Tagesordnung/Einladung-PDF, Versandnachweis-CSV, Protokoll/Niederschrift-PDF, Scans) und „Sitzung abschließen“ mit Checkliste → neuer Status „Abgeschlossen“ | erledigt (noch nicht in der Demo getestet) |

Entschieden (06.10.2026): Sitzungspaket als **ZIP**, nicht als zusammengefügtes PDF – braucht keine
neue Abhängigkeit (`adm-zip` war schon im Projekt) und jede Datei (insbesondere Scans als Nachweis)
bleibt im Original statt in ein Sammel-PDF konvertiert zu werden. Checkliste für „Sitzung abschließen“
bewusst schlank gehalten: nur Protokoll final (ohnehin Voraussetzung) + beide Scans, nicht „alle
Beschlüsse finalisiert“.

- *Ladung vorab:* Verhinderung eines Mitglieds schon vor der Sitzung erfassen → Ersatzmitglied laden
  (bestehender Nachrück-Vorschlag). Steht dann auf Einladung und Unterschriftenliste als „Ersatz für X“
  und wird in die Anwesenheit übernommen. Heute erscheint „(Vtg. f. X)“ erst, wenn die Anwesenheit erfasst ist.
- *Zweite E-Mail-Adresse je Benutzer* (z. B. `br-tvanderhoven@…`, `jav-jklaus@…`); Login bleibt die Hauptadresse.
- *Einladung per E-Mail* an alle Geladenen, mit Tagesordnung als PDF, von einer einstellbaren Absenderadresse.
- *Versand dokumentieren:* wer wann an welche Adresse eingeladen wurde – nachweisbar (§ 29 Abs. 2 BetrVG).
- *Sitzungspaket:* Tagesordnung/Einladung, Versandnachweis, Protokoll/Niederschrift und Scans gesammelt
  zur Sitzung, Download als ein ZIP; fehlende Teile werden ausgelassen statt den Download abzubrechen.
- *Sitzung abschließen:* letzter Schritt wird aktiv abgehakt (Checkliste: Protokoll final, beide Scans
  hochgeladen) → neuer Status „Abgeschlossen“, danach ist nichts mehr änderbar (Downloads bleiben möglich).

**Paket 5 – Gremien und Fremdprotokolle** (erledigt, noch nicht in der Demo getestet)
- Neue Seite „Gremien” verwaltet die anderen Gremien (Ausschüsse § 28, JAV, SBV, Gesamtbetriebsrat,
  Wirtschaftsausschuss, ASA, …) – der Betriebsrat selbst bleibt bewusst exklusiv auf der bestehenden
  Sitzungen-Seite, taucht dort nicht als Gremium auf.
- Sitzungen können beim Anlegen/Bearbeiten optional einem Gremium zugeordnet werden (`Sitzung.gremiumId`,
  leer = Betriebsrat) – falls ein Ausschuss seine Sitzungen doch voll im System führen will.
- *Fremdprotokoll:* Protokoll eines Gremiums, das der BR nicht selbst führt (ASA, Wirtschaftsausschuss,
  GBR …), als einzelnes hochgeladenes Dokument mit Gremium und Datum abgelegt – ohne TOPs/Anwesenheit,
  eigenes Modell `Fremdprotokoll` mit AES-256-GCM-Verschlüsselung wie bei Dokumenten/Scans. Eigenes
  `vertraulich`-Flag (z.B. für Wirtschaftsausschuss-Protokolle), beschränkt Ansicht/Download auf Vorsitz,
  Stellvertretung, Admin und die Mitglieder des Gremiums (seit 07.10.2026).
- Je Gremium zeigt die Detailansicht eine chronologische, gemischte Liste aus eigenen Sitzungen und
  Fremdprotokollen.
- Neues togglebares Modul „Gremien” (Einstellungen → Module).
- Überschneidet sich mit „Ausschüsse”, „Schwerbehindertenvertretung” und „Wirtschaftsausschuss” unter „Später” –
  mit dem Gremien-Register sind diese jetzt zumindest dokumentierbar, auch ohne eigene Fachlogik.

**Entschieden (05.10.2026):**
- Kategorien: vorerst fest (erweitert). Zusätzlich die Aufbewahrungsfrist *pro Dokument* nachträglich
  ändern können (z. B. wenn beim Hochladen die falsche Kategorie/Frist gewählt wurde).
- Anmeldung mit der Hauptadresse, Einladungen an die zweite Adresse (falls vorhanden). Dafür ein
  Kontaktdatensatz je Benutzer, der später auch Personen anderer Gremien, Protokollführung oder
  Assistenz aufnehmen kann.
- Die unterschriebene Unterschriftenliste wird als Scan hochgeladen und gehört zum Sitzungspaket –
  alles unter einem Dach, nichts mehr abheften.
- Gremien: oberste Gliederung nach Gremium, darunter die Protokolle. Je Gremium frei, ob die Sitzung
  im System geführt oder ein Fremdprotokoll abgelegt wird – auch gemischt (ASA mal selbst, mal von
  anderen). Hauptsache dokumentiert.

Weiter offen beim Wahl-Modul: Fristen und Paragrafen juristisch gegenlesen lassen; klären, ob dual
Studierende bei der JAV als Auszubildende zählen.

**Spontan-TOP rechtlich absichern (Notiz 18.10.2026):**

- Ein Spontan-TOP (neuer TOP während der Sitzung) heilt den Ladungsmangel nach § 29 Abs. 2 S. 3 BetrVG nur, wenn
  alle Mitglieder einschließlich Ersatzmitglieder rechtzeitig geladen waren und die beschlussfähig Anwesenden die
  Ergänzung der Tagesordnung einstimmig beschließen (Rechtsprechung, BAG 7 ABR 6/13 vom 22.01.2014 – Fundstelle
  vor Verwendung im Volltext prüfen, nicht aus dem Gesetz). Heute legt BR-DMS beim Spontan-TOP nur einen
  Aufnahme-Beschluss an und weist im Dialog auf die Einstimmigkeit hin.
- ✓ erledigt 24.10.2026 (Warnung im Dialog, siehe Paket 1 unten): **Bedingung „alle rechtzeitig geladen“ prüfen** (Versandnachweis der Einladung vorhanden, kein Mitglied
  und kein Ersatzmitglied ohne Ladung) und im Dialog warnen, wenn sie nicht erfüllt ist.
- Offen: Einstimmigkeit beim Aufnahme-Beschluss **technisch erzwingen oder deutlich anzeigen**, statt nur im Hinweistext.

**Juristisch gegenlesen lassen (Notiz 18.10.2026):** interne Wochenfrist bei „Einberufung auf Antrag“ (§ 29 Abs. 3
nennt keine Frist; heute als interne Bearbeitungsfrist gekennzeichnet), Monatserinnerung „keine Sitzung seit
35 Tagen“ (kein Gesetzesgebot), die Voraussetzungen des Spontan-TOPs (siehe oben) sowie die Fristen des Wahl-Moduls.

**Rechtsgrundlagen-Übersicht aus dem Handbuch genommen (18.10.2026):** Die Zuordnung Funktion → Paragraph war
ungeprüft (bei der Prüfung waren rund ein Dutzend Angaben falsch) und wirkte im Handbuch verbindlich. Der Anhang ist
aus `generate_manual.py` entfernt; die Tabellen liegen jetzt als **ungeprüfte Arbeitsnotiz** in `RECHTSGRUNDLAGEN.md`,
jede Zeile mit Status `ungeprüft` / `geprüft TT.MM.JJJJ`. Auch von der Webseite ist der Abschnitt entfernt.
Offen: Zeile für Zeile gegen den Gesetzestext prüfen (Link je Zeile) und den Status nachtragen. Wiedereinbau in
Handbuch oder Webseite erst, wenn alles geprüft und anwaltlich gegengelesen ist. Auch die Fließtexte der
Funktionskarten prüfen, nicht nur die Zitate.

**Einladungsmail, Benachrichtigungen, Protokollführung, Videositzung (besprochen 20.10.2026), in dieser Reihenfolge:**

| # | Paket | Größe | Inhalt |
|---|---|---|---|
| ✓ | Einladungsmail datensparsam | M | **erledigt 24.10.2026** (`lib/einladungDetail.ts`, Abrufnachweis in `routes/sitzungen.ts` GET /:id, `EinladungVersand.detail`/`abgerufenAm`, `TOP.einladungTitel`, Tests in `backend/test/einladung.test.ts`). Detailgrad beim Versand wählbar (Voreinstellung in den Einstellungen, je Versand änderbar): **Vollständig** (wie heute: TOP-Liste, PDF, `.ics`) · **Nur TOP-Titel** (ohne PDF) · **Nur Link** („Ich lade dich zur Sitzung am … ein, die Tagesordnung findest du unter …“). Die `.ics`-Beschreibung folgt derselben Stufe. Dazu je TOP ein optionaler **neutraler Titel für die Einladung** (z. B. „Personelle Einzelmaßnahme § 99“), damit keine Namen in fremd mitgelesenen Postfächern landen – Favorit als Standard. Bei „Nur Link“ Hinweis im Versanddialog: BR-DMS ist nur im Intranet erreichbar, § 29 Abs. 2 verlangt die Mitteilung der Tagesordnung – wer verhindert zu Hause ist, kommt evtl. nicht dran. Darum **Abrufnachweis**: erstes Öffnen der Sitzung je geladener Person nach dem Versand festhalten, neben dem Versandnachweis anzeigen und ins Sitzungspaket. Betrifft `lib/mailer.ts` (`sendeEinladung`), `lib/kalender.ts`, `routes/einladung.ts`, `EinladungKarte.tsx` |
| ✓ | Benachrichtigungen: im System, E-Mail als Rückfall | M–L | **erledigt 26.10.2026** (`lib/benachrichtigung.ts`, `lib/kommentarBenachrichtigung.ts`, `workers/benachrichtigung.worker.ts`, Einstellungen in „Mein Konto“, @Person im Kommentar-Editor über `PersonErwaehnungExtension.ts`, Tests `backend/test/benachrichtigung.test.ts`). Umgesetzt mit diesen Festlegungen: Mail entfällt auch, wenn die Person nach dem Eingang in BR-DMS war (nicht nur, wenn gelesen); höchstens eine Mail pro Stunde, alles Fällige gesammelt; JAV/SBV/Externe haben keinen Posteingang, bei ihnen geht die Mail sofort; „Antwort in Kommentaren“ = neuer Kommentar dort, wo man schon kommentiert hat (Kommentare haben keine Fäden); Erwähnung/Antwort nur an Personen, die das Objekt sehen dürfen; Ladung als Ersatz nur vor der Sitzung; „Protokoll zur Unterschrift“ beim Finalisieren an Vorsitz, Stellvertretung und Protokollführung (nie Externe). Ursprünglicher Plan: Jede Benachrichtigung entsteht als interne Nachricht (Modell `Nachricht` gibt es schon). Ist sie nach **15 Minuten noch ungelesen**, geht eine E-Mail raus (Worker) – wer im System ist, liest sie vorher und bekommt keine Mail. „Zuletzt aktiv“ wird über die vorhandene 60-Sekunden-Abfrage im `Layout.tsx` mitgeschrieben (nur bei sichtbarem Tab), aber **nur intern** genutzt: kein Online-Status für andere sichtbar (BR baut selbst keine Verhaltenskontrolle, vgl. § 87 Abs. 1 Nr. 6). In „Mein Konto“ je Ereignis: aus / nur im System / mit E-Mail. Mails enthalten nur Art + Link, keine Inhalte (gleiche Logik wie Paket 1). Ereignisse zum Start: **Aufgabe zugewiesen**, Aufgabe fällig, Ladung als Ersatzmitglied, Protokoll zur Genehmigung/Unterschrift bereit, als Protokollführung eingetragen, Erwähnung/Antwort in Kommentaren, neuer Kummerkasten-Eintrag (nur Vorsitz/Stv.). Fristsachen- und Eingangsmails später in dasselbe System überführen. Änderungen der Tagesordnung entfallen: nach der Fixierung kommen nur Spontan-TOPs in der Sitzung dazu, da sind alle im Raum |
| ✓ | Protokollführung (Haken + Zuordnung je Sitzung) | M | **erledigt 24.10.2026** (`lib/protokollfuehrung.ts`, Haken in der Benutzerverwaltung, Auswahl im Kopf der Sitzung bis zur Finalisierung, Unterschriftszeile „weiteres Mitglied“ mit Namen vorbelegt, wer nicht zum Gremium gehört nur als Vermerk; Tests `backend/test/protokollfuehrung.test.ts`). Haken **„Protokollführung“** am Benutzer = *darf* protokollieren (bei Mitgliedern z. B. die ständige Schriftführung laut Geschäftsordnung). **Wer konkret** protokolliert, legt die Sitzung fest (`protokollfuehrerId`): bei neuen Sitzungen mit der Person mit Haken vorbelegt, änderbar (Urlaub, Vertretung). Name auf der Unterschriftenseite (§ 34) vorbelegt. Mitglieder dürfen das Protokoll heute ohnehin bearbeiten (`routes/protocol.ts`, Mindestrolle MITGLIED) – für sie ändert sich an Rechten nichts, der Haken ist Grundlage für Paket 4 |
| ✓ | Rolle „Extern“ (externe Protokollführung) | L | **erledigt 24.10.2026** (Positivliste und Sitzungsprüfung in `middleware/auth.ts`, Rang -1 in `rbac.ts`, TOP-Sichtbarkeit in `lib/vertraulich.ts`, `TOP.externAusgeschlossen`; vertrauliche TOPs sind für Externe automatisch ausgeblendet; Zugriff endet mit „Protokoll final“; Konto erst aktiv mit Bestätigung **und** Scan der Erklärung (`POST /api/benutzer/:id/verschwiegenheit`); Zugriffsprotokoll `EXTERN_ZUGRIFF` für jedes Öffnen/Ändern; Tests `backend/test/extern.test.ts` und Rollentests). Neuer Rollenwert `EXTERN`, **nur zusammen mit dem Haken „Protokollführung“** – soll jemand Externes protokollieren, wird dafür ein Konto angelegt (z. B. Bürokraft nach § 40 Abs. 2). Zugriff wie bei JAV/SBV über eine Positivliste in `middleware/auth.ts`, Rang unterhalb aller anderen: **nur die Sitzungen, in denen die Person als Protokollführung eingetragen ist** (Tagesordnung, Anwesenheit, Protokoll-Editor), nach Abschluss des Protokolls endet der Zugriff. Keine Dokumente, kein Kummerkasten, keine Mitarbeiterdaten, keine Wahlen, keine Rundnachrichten. Je TOP Vermerk **„Externe verlässt den Raum“** → TOP für sie unsichtbar, diesen Teil protokolliert Vorsitz/ein Mitglied (Logik in `lib/vertraulich.ts`). Darf **nie als „weiteres Mitglied“ nach § 34 unterschreiben**. Beim Anlegen **Verschwiegenheitserklärung** (Häkchen + Upload; § 79 erfasst Externe nicht automatisch). Rollentests (`test/rechte-uebersicht.json`) um die neue Rolle erweitern – größter Aufwand, weil jede Route sie abweisen muss |
| ✓ | Gäste je TOP (ohne Konto) | S–M | **erledigt 27.10.2026** (`routes/gaeste.ts`, Tabelle `top_gaeste`, `components/TopGaeste.tsx`, Tests `backend/test/gaesteVideo.test.ts`). Vorsitz/Stellvertretung tragen über das ⋯-Menü am TOP Gäste ein: Name, Funktion (Arbeitgeber § 29 Abs. 4, Gewerkschaft § 31, Sachverständige § 80 Abs. 3, Auskunftsperson § 80 Abs. 2, Sonstige), Organisation, optional E-Mail. **Kein Login.** Gäste hängen am TOP – wer den TOP nicht sieht (JAV/SBV bei vertraulichen, Externe bei „Externe verlässt den Raum“), sieht auch die Gäste nicht; im geschwärzten Protokoll fehlen sie. Protokoll-PDF unter Anwesenheit „Gäste: Name (Funktion, Organisation) zu TOP n“, im Protokoll per Haken „erschienen“ abwählbar (Mitglieder und externe Protokollführung). Das Anwesenheitsliste-PDF trägt sie in die Gästezeilen vor. Mail an den Gast: Termin, Ort, nur sein TOP (neutraler Titel, falls gesetzt), `.ics`, Hinweis auf Nichtöffentlichkeit, optional ein Zusatz (z. B. Uhrzeit) – kein Link in BR-DMS und kein Einwahllink |
| ✓ | Sitzung per Video/Telefon (§ 30 Abs. 2) | M | **erledigt 27.10.2026** (`lib/videoSitzung.ts`, `routes/videoSitzung.ts`, `components/VideoSitzungKarte.tsx`, Tests `backend/test/gaesteVideo.test.ts`). **Geschäftsordnung:** je Fassung „Video-/Telefonteilnahme erlaubt“, „nicht bei vertraulichen TOPs“, Freitext für Bedingungen; maßgeblich ist die neueste Fassung. **Sitzung:** Karte im Kopf der Sitzung, Form Präsenz / Präsenz mit Zuschaltung / reine Videositzung – anders als Präsenz nur, wenn die GO es erlaubt (nie bei Betriebsversammlungen); Hinweis auf den Vorrang der Präsenz, bei konstituierender Sitzung Hinweis, dass die Zulässigkeit offen ist; bei „nicht bei vertraulichen TOPs“ Hinweis, welche TOPs betroffen sind (keine Sperre). **Einladung:** Form, Einwahllink und Widerspruchsfrist in der Mail (JAV/SBV ohne Widerspruchszeile), Einwahllink auch im `.ics`. **Widerspruch:** per Klick durch Mitglieder und geladene Ersatzmitglieder bis Fristende, zurücknehmbar; ab einem Viertel der Soll-Stärke ist Zuschalten gesperrt, Zugeschaltete stehen dann wieder auf „vor Ort“, Vorsitz und Geladene werden benachrichtigt (`VIDEO_WIDERSPRUCH`); wer widersprochen hat, sieht nur der Vorsitz. **Anwesenheit:** je Person vor Ort / per Video / per Telefon, zählt nach § 33 als anwesend; Zugeschaltete bestätigen per Klick (ab dem Sitzungstag), Erinnerung beim Start des Protokolls (`TEILNAHME_BESTAETIGEN`); ein Wechsel der Teilnahmeart verwirft die Bestätigung. **Protokoll-PDF:** „– per Video/Telefon“ am Namen, Vermerk „Teilnahme per Video nach § 30 Abs. 2, keine Aufzeichnung, Nichtöffentlichkeit sichergestellt“ und Anlage mit den Bestätigungen (§ 34 Abs. 1); auf der Anwesenheitsliste statt Unterschriftslinie „per Video – Bestätigung in Textform“. **Noch juristisch gegenlesen:** Reicht der Klick als Textform-Bestätigung nach § 34? Gelten Widerspruch und Vorrang der Präsenz auch für die konstituierende Sitzung? Dürfen geladene Ersatzmitglieder widersprechen, und zählt das Viertel gegen die Soll-Stärke? Gesetzesangaben gegen den Wortlaut prüfen |

Beim Umsetzen gleich mitnehmen:

- ✓ **Mit Paket 1 (erledigt 24.10.2026):** Spontan-TOP-Dialog prüft die Ladung gegen den Versandnachweis
  (`lib/ladungPruefen.ts`, GET `/api/sitzungen/:id/ladung-pruefung`): jedes ordentliche Mitglied mit „Kommt“ bzw.
  für Verhinderte das Ersatzmitglied braucht eine erfolgreiche Einladung, sonst rote Warnung (keine Sperre).
  „Rechtzeitig“ beurteilt weiter der Mensch.
- ✓ **Mit Paket 2 (erledigt 26.10.2026):** Mehrere ungelesene Benachrichtigungen als **eine Sammelmail**,
  höchstens eine pro Stunde. **Eingangsmeldungen erledigt 27.10.2026:** Fristsachen (`FRIST_EINGANG`, Mail sofort, auch bei Anwesenheit und ohne Stunden-Sperre) und übrige Eingänge (`EINGANG`, Mail nach 15 Minuten ungelesen) laufen über dasselbe System, einstellbar je Person unter „Mein Konto“ (`lib/eingangMeldung.ts`); die globalen Schalter unter Einstellungen und der Stunden-Worker entfallen, die Mail nennt nur Art und Link (keine Titel mehr).
- ✓ **Mit Paket 4 (erledigt 24.10.2026):** **Geschwärztes Protokoll** – JAV/SBV bekommen bei Sitzungen mit
  vertraulichen TOPs das Protokoll-PDF als geschwärzte Fassung (TOP-Nummer bleibt, Titel/Inhalt/Beschlüsse fehlen,
  Hinweis unter der Überschrift), frisch erzeugt und nicht gespeichert (`routes/pdf.ts`, `geschwaerzteFassung`).
  Sitzungspaket und Scans bleiben für sie gesperrt. **Zugriffsprotokoll für Externe** (`EXTERN_ZUGRIFF`) ebenfalls erledigt.

**Themenakte (besprochen 24.10.2026; entschieden 26.10.2026: kommt direkt nach Paket 2 Benachrichtigungen, vor den Paketen 5 und 6):**

| # | Paket | Größe | Inhalt |
|---|---|---|---|
| ✓ | Themenakte mit Verlauf | L | **erledigt 26.10.2026** (`lib/themenakte.ts`, `routes/themenakte.ts` unter `/api/themenakte` – `/api/themen` ist die Themensammlung –, Seiten `ThemenBacklog.tsx` (Board nach Status) und `ThemaAkte.tsx`, PDF in `pdf.service.ts`, Tests `backend/test/themenakte.test.ts`). Umgesetzt mit diesen Festlegungen: automatische Einträge entstehen beim Lesen aus den verknüpften Objekten (Dokumente samt Fristen, TOPs samt Beschlüssen, Aufgaben, BVs) und zeigen nur, was die lesende Person dort sehen darf; wer ein Thema anlegt, ist zuständig; Vertraulichkeit und „nur Projektteam schreibt“ legt nur Vorsitz/Stv. fest; „Als TOP vormerken“ legt einen TOP in einer Sitzung im Entwurf an (vertrauliches Thema → vertraulicher TOP), der TOP verlinkt zurück; Rückfragen als Kommentare am Beitrag; Benachrichtigung „Neuer Beitrag in meinem Thema“ an Beteiligte und @Erwähnungen; Löschfrist Standard 3 Jahre nach „abgeschlossen“ (Einstellungen → Löschfristen, 0 = nie). Die Karten des alten Themen-Backlogs übernimmt das Backend beim ersten Start einmalig als Themen (Beschreibung → erster Beitrag, private Karten → „nur Vorsitz“ mit der anlegenden Person als Beteiligter). **Noch offen:** JAV/SBV/Externe als Beteiligte (heute kein Zugang zu `/api/themenakte`), Themen in der globalen Suche, Spalte `Aufgabe.kanbanStatus` später entfernen. Ursprünglicher Plan: Eigenes Objekt **„Thema“** (z. B. „Einführung Schichtplan-Software“, „BV mobiles Arbeiten“) als roter Faden über Wochen und Monate – nicht als Reiter am Vorhaben, weil Aufgaben nur ein Teil davon sind. **Kopf:** Status (offen / in Verhandlung / ruht / abgeschlossen), Zuständige, nächster Schritt und Termin. **Zeitstrahl** aus zwei Arten von Einträgen: (a) **Beiträge** – Notiz, Gesprächsvermerk (z. B. mit der Personalleitung), Idee/Frage, Recherche; Tiptap-Text, Dokumente anhängen oder verlinken, wichtige Beiträge oben anheften; **nicht veränderbar** (wie ein Protokoll – Korrektur nur als neuer Beitrag); (b) **automatische Einträge** aus verknüpften Objekten: Dokument eingegangen/abgelegt, als TOP in Sitzung X behandelt (mit Ergebnis), Beschluss gefasst, Frist gesetzt/erledigt, Aufgabe erledigt, BV abgeschlossen. **Rechte:** schreiben dürfen alle Mitglieder, Ersatzmitglieder nur in aktiver Vertretung; optional ein **Projektteam** je Thema, Vorsitz und Stellvertretung haben immer alle Rechte. Vertraulichkeit in denselben drei Stufen wie Dokumente (alle / Betriebsrat / nur Vorsitz+Stv.), JAV/SBV/Extern nur, wenn ausdrücklich beteiligt. **Keine Abstimmung** in der Akte – beschlossen wird nur in der Sitzung (§ 33, kein Umlaufbeschluss); stattdessen Knopf „Als TOP vormerken“. Das **Themen-Backlog** wird zur Übersicht der Akten. Export als PDF-Chronik (auch für die Amtsübergabe), Löschfrist X Jahre nach „abgeschlossen“. Einzelfälle mit Personenbezug laufen weiter über die Anhörung als Vorgang (§ 99/§ 102). **Entschieden 26.10.2026: Akte** (umgesetzt) – Einträge nacheinander auf einer Zeitachse, Bezug auf einen früheren Eintrag möglich; Rückfragen laufen über Kommentare am Eintrag (wie bei Dokumenten), in die PDF-Chronik kommen nur die Einträge. Offen: Übernahme der heutigen Backlog-Karten (`Aufgabe.backlogStatus`) in das neue Objekt |

Beim Umsetzen gleich mitnehmen:

- ✓ **Mit Paket 2 (erledigt 26.10.2026):** „Neuer Beitrag in meinem Thema“ und @Erwähnungen in Beiträgen als Ereignisse.

## Wahl-Modul (BR und JAV) – Entscheidungen

Werkzeug des **Betriebsrats**, nicht des Wahlvorstands: Wahlvorstand bestellen, Fristen überwachen,
Wählerliste vorbereiten, Ergebnis übernehmen. Im Wahlvorstand sitzt jeweils ein BR-Mitglied – der
Wahlvorstand braucht keinen eigenen Zugang. Wahlvorschläge und Stimmauszählung bleiben beim Wahlvorstand.
**Alle Fristen und Paragrafen vor dem Einsatz juristisch gegenlesen lassen.**

**Stufe 1 – Wahl anlegen, Fristen überwachen** ✓ (Okt. 2026: Seite „Wahlen“, Fristen in `backend/src/lib/wahlFristen.ts` mit Rechtsgrundlage und Kennzeichnung „Empfehlung“; Handbuch-Kapitel 5.5 vorhanden)
- Wahl anlegen: Art (BR/JAV), Verfahren (normal/vereinfacht), erster Tag der Stimmabgabe, Ende der Amtszeit
- Fristen rückwärts berechnen → Fristen ohne Dokument + Vorhaben im Zeitplan, z. B. (normales Verfahren):
  Wahlvorstand bestellen (BR: 10 Wochen vor Amtszeitende, § 16; JAV: 8 Wochen, § 63 Abs. 2),
  Wahlausschreiben (6 Wochen vor Stimmabgabe, § 3 WO), Einspruch Wählerliste und Wahlvorschläge
  (2 Wochen nach Ausschreiben, §§ 4, 6 WO), Bekanntmachung der Vorschläge (1 Woche vor Stimmabgabe, § 10 WO),
  konstituierende Sitzung (1 Woche nach der Wahl, § 29), Ende der Anfechtungsfrist (2 Wochen, § 19)
- Vereinfachtes Verfahren (§ 14a, für die JAV § 63 Abs. 4) mit eigenen, kürzeren Fristen – **für uns
  der Regelfall bei der JAV** (18 Azubis)
- Die laufende JAV-Wahl 2026 lässt sich dann sofort eintragen

**Stufe 2 – Wählerliste und Gremiumsgröße** ✓ (Okt. 2026: Bereich auf der Seite „Wahlen“, Berechnung in `backend/src/lib/waehlerliste.ts`; PDF zum Aushang ohne Geburtsdaten, CSV für den Wahlvorstand, Ausschluss von Hand je Wahl)
- Wählerliste aus den Mitarbeiterdaten zum Stichtag: BR ab 16 (§ 7), JAV unter 18 bzw. Azubis unter 25
  (§§ 60, 61); Zeitarbeit markieren (wahlberechtigt erst nach > 3 Monaten Einsatz)
- Getrennt nach Geschlechtern (§ 2 WO), Abdruck zum Aushang ohne Geburtsdaten
- Schalter je Wahl: **dual Studierende als Auszubildende zählen** (Standard: aus). Entscheidet bei uns
  über 1 oder 3 JAV-Sitze (18 Azubis + 3 dual Studierende, Grenze 20/21 nach § 62) – ob sie mitzählen,
  hängt vom Vertrag ab (ausbildungsintegriert eher ja, praxisintegriert umstritten) → vorher klären
- Gremiumsgröße (§ 9 bzw. § 62) und Mindestsitze des Minderheitengeschlechts (§ 15, d'Hondt nach § 5 WO) vorschlagen

**Stufe 3 – Ergebnis übernehmen** ✓ (Okt. 2026: Dialog mit Vorschau, `backend/src/lib/wahlErgebnis.ts`; nicht Wiedergewählte optional deaktivieren, Quote in die Einstellungen, konstituierende Sitzung anlegen)
- Gewählte als Benutzer mit Wahlrang und Geschlecht → speist die Nachrück-Logik
- Konstituierende Sitzung gleich mit anlegen (Standard-Tagesordnung gibt es schon)
- Historie der Wahlen

Regelwahlen: BR alle 4 Jahre 1.3.–31.5. (2026, 2030); JAV alle 2 Jahre 1.10.–30.11. (2026, 2028).

**Schon erledigt (Okt. 2026):** Mitarbeiter haben Geburtsdatum und Geschlecht, beides im Bearbeiten-Dialog
und im CSV-Import (Spalten „Geburtsdatum“, „Geschlecht“ oder „Anrede“). Vor jeder Wahl liefert die
Personalabteilung aktuelle Listen; der Import gleicht über die PNR ab und korrigiert abweichende Werte.

## Später (unpriorisiert)

- Ausschüsse des BR (§ 28) mit eigener Mitgliederliste und Sitzungen
- Wirtschaftsausschuss (§§ 106–110)
- Einigungsstelle: eskalierte Fälle (Antrag, Spruch, Kosten)
- Weitere Gesetzestexte
- Freistellung/Lohnausgleich (§ 37) – niedrige Priorität

## Bewusst nicht geplant

- **Kalender-Abo und mobile Ansicht (früher Paket E, gestrichen 10.10.2026):** BR-DMS läuft im Intranet,
  private Geräte (BYOD) sind nicht zugelassen – ein Abo-Link wäre von Handy/Cloud-Outlook aus nicht erreichbar,
  und für eine eigene Handy-Ansicht gibt es keine Geräte. Stattdessen: Termin als `.ics` in der Einladungsmail (erledigt).
- **Arbeitsschutzausschuss als eigener Bereich:** wird vom Arbeitgeber/HR geleitet; die Infos kommen
  über das ASA-Mitglied als Bericht in die BR-Sitzung. Abbildung über einen Standard-TOP
  „Bericht aus dem Arbeitsschutzausschuss“ in der Sitzungsvorlage (in der Demo-Vorlage „Ordentliche
  Sitzung“ als Beispiel enthalten).

## Bekannte Kleinigkeiten

- Betriebsversammlung: Fragen aus dem Kummerkasten lassen sich im Entwurf und in der Niederschrift (Protokoll-Entwurf) übernehmen, nicht dazwischen (fixierte Tagesordnung = Einladung ist raus, TOP-Inhalt gesperrt).

## Arbeitsweise

- Versionsnummer (`frontend/package.json`, `backend/package.json`; Über-Ansicht und Handbuch lesen sie
  von dort) wird hochgezählt, wenn ein Stand aufs NAS geht, nicht pro Commit – dazu ein Tag `vX.Y.Z`.
  Hintere Zahl: nur Fehlerbehebungen; mittlere: neue Funktionen; vordere: großer Umbruch
  (z. B. Update passt nicht mehr ohne Weiteres auf alte Daten).
- Neue Funktionen zuerst in der Demo-Instanz prüfen (`./demo/demo.sh reset`), dann aufs NAS deployen.
- Handbuch nach Änderungen neu erzeugen: Demo starten, `npx -y node@22 tools/handbuch-screenshots/screenshots.mjs`
  (braucht Node ≥ 22; findet google-chrome oder chromium selbst),
  `python3 generate_manual.py`, PDF auch nach `br-dms-website/assets/` kopieren. Ebenso
  `python3 generate_backup_anleitung.py` (Sicherung und Wiederherstellung) → `br-dms-website/assets/`.
