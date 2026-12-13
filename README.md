# Mein Leben – Version mit Google Drive

Deine App für Verträge, Schäden, Fristen, Geld, Dokumente und Steuerbelege, auf Android und iPhone.
**Alle Daten liegen in deinem Google Drive**, im Ordner `Mein Leben`. Sie werden **auf dem Handy verschlüsselt**, bevor sie hochgeladen werden. Google sieht nur unlesbare `.enc`-Dateien.

- Kein eigener Server und kein VPN nötig
- Beide Handys gleichen sich über Google Drive ab
- Offline nutzbar: Änderungen werden hochgeladen, sobald du wieder verbunden bist
- Tägliche Sicherung in `Mein Leben/Sicherungen` (30 Tage)

⚠️ **Passwort vergessen = Daten weg.** Speichere es im Passwort-Manager.

---

## Einrichtung (einmalig, ca. 20 Minuten)

### Schritt 1: App ins Internet stellen (GitHub Pages, kostenlos)

1. Auf **github.com** ein Konto anlegen und ein neues Repository erstellen, zum Beispiel `lebensordner`, **Public**.
2. *Add file → Upload files*: alle Dateien aus diesem Ordner hochladen und dann *Commit changes*.
3. *Settings → Pages*: unter *Source* „Deploy from a branch“ wählen, Branch `main`, Ordner `/ (root)`, *Save*.
4. Nach etwa einer Minute ist die App erreichbar unter: `https://DEIN-NAME.github.io/lebensordner/`

> Auf GitHub liegt nur der Programmcode, **nie deine Daten**. Ohne Schritt 2 läuft die App im **Demo-Modus**. Dann bleiben die Daten nur in diesem Browser, das ist gut zum Ausprobieren.

### Schritt 2: Google-Zugang anlegen (Google Cloud Console)

1. **console.cloud.google.com** öffnen und ein neues Projekt anlegen, zum Beispiel „Mein Leben“.
2. *APIs & Dienste → Bibliothek*: **Google Drive API** suchen und **Aktivieren**.
3. *Google Auth Platform* (bzw. *OAuth-Zustimmungsbildschirm*):
   - App-Name „Mein Leben“, deine E-Mail als Support- und Kontaktadresse, Zielgruppe **Extern**.
   - *Datenzugriff → Bereiche hinzufügen*: `.../auth/drive.file` (Zugriff nur auf Dateien, die diese App selbst anlegt).
   - *Zielgruppe*: deine Gmail-Adresse als **Testnutzer** eintragen.
   - Empfehlung: *App veröffentlichen* („In Produktion“). `drive.file` ist ein nicht sensibler Bereich und braucht nach meinem Stand keine Google-Prüfung. Im Testmodus musst du die Freigabe sonst etwa alle 7 Tage neu bestätigen.
4. *Clients → Client erstellen*:
   - Typ **Webanwendung**
   - *Autorisierte JavaScript-Quellen*: `https://DEIN-NAME.github.io` (ohne `/lebensordner` am Ende)
   - Die **Client-ID** kopieren. Sie endet auf `.apps.googleusercontent.com`.

### Schritt 3: Client-ID eintragen

Auf GitHub die Datei `config.js` öffnen, auf den Stift klicken und die ID eintragen:

```js
window.LO_CONFIG = {
  googleClientId: '1234567890-abc123.apps.googleusercontent.com',
};
```

Dann *Commit changes*. Nach etwa einer Minute ist die App aktiv.

### Schritt 4: Auf die Handys

- **iPhone (Safari):** App-Adresse öffnen, dann *Teilen* und *Zum Home-Bildschirm*.
- **Android (Chrome):** App-Adresse öffnen, dann ⋮ und *App installieren* bzw. *Zum Startbildschirm*.

Beim ersten Start: *Mit Google anmelden*, Zugriff erlauben und **Passwort festlegen**. Auf dem zweiten Handy: anmelden, gleiches Passwort, fertig.
Wenn dein Handy anbietet, das Passwort zu speichern, kannst du danach mit **Face ID oder Fingerabdruck** entsperren. Mit „Auf diesem Gerät merken“ musst du es gar nicht mehr eingeben.

---

## Echte Android-App (APK)

Die Web-App lässt sich in eine **echte Android-App** verpacken. Sie läuft dann über Chrome im Hintergrund, deshalb funktioniert die Google-Anmeldung.

1. Zuerst Schritt 1–3 oben erledigen, damit die App unter `https://DEIN-NAME.github.io/lebensordner/` läuft.
2. Am PC **pwabuilder.com** öffnen und die App-Adresse eingeben, dann *Start*.
3. *Package For Stores* → **Android** → *Generate Package*. Package-ID zum Beispiel `de.mselmi.lebensordner`, App-Name „Mein Leben“. Signierung: *Create new* auswählen.
4. Das ZIP herunterladen. Darin liegen:
   - `*.apk`: die App zum Installieren
   - `signing.keystore` und `signing-key-info.txt`: **gut aufbewahren!** Damit signierst du spätere Updates.
   - `assetlinks.json`: siehe Punkt 6
5. Die APK aufs Android-Handy schicken (zum Beispiel per Google Drive oder E-Mail), antippen und installieren. Beim ersten Mal *Installation aus unbekannten Quellen erlauben*.
6. *Optional, damit oben keine Adressleiste erscheint:* Ein zweites GitHub-Repository mit dem Namen `DEIN-NAME.github.io` anlegen und darin die Datei `.well-known/assetlinks.json` ablegen. Diese Datei liefert PWABuilder mit. Danach GitHub Pages auch für dieses Repository einschalten.

**Updates:** Die APK lädt die App immer frisch von GitHub. Wenn du Dateien auf GitHub ersetzt, ist die App auf dem Handy automatisch aktuell, ohne neue APK.

## iPhone

Safari → App-Adresse öffnen → *Teilen* → **Zum Home-Bildschirm**. Damit hast du ein App-Symbol und die App startet ohne Browserleiste. Eine echte iPhone-App ginge nur über Apples App Store mit Entwicklerkonto (99 €/Jahr).

## Kontoauszüge importieren (Geld)

**Bank (CSV):** Im Online-Banking „Umsätze exportieren“ als **CSV** wählen. Im PDF-Format geht es nicht. Dann in der App *Geld → 📥 CSV-Import*. Die App erkennt die Exporte von Sparkasse, ING, DKB, Volksbank, comdirect, Commerzbank, Postbank, N26 und anderen automatisch. Wenn eine Spalte falsch zugeordnet ist, hilft *Spalten anpassen*.

**PayPal:** paypal.com → *Aktivitäten* → *Kontoauszüge* → *Aktivität herunterladen* → **CSV**. Umbuchungen zwischen PayPal und Bank werden automatisch abgewählt. Wenn du beides importierst, wähle im Bank-Auszug die Sammelbuchungen „PayPal“ ab, sonst zählen sie doppelt.

**Screenshot:** Screenshot der Umsätze öffnen, den Text kopieren (iPhone: Text lange drücken → *Alle auswählen* → *Kopieren*; Android: *Lens/Text* → *Kopieren*) und unter *Geld → 📋 Screenshot* einfügen. Mit **±** drehst du das Vorzeichen, falls es nicht erkannt wurde.

**Doppelte Buchungen:** Bereits importierte Buchungen erkennt die App und wählt sie ab. Du kannst denselben Zeitraum also gefahrlos noch einmal importieren.

**Kategorien:** Die App schlägt die Kategorie selbst vor, für Ausgaben (−) und Einnahmen (+): REWE wird zu Lebensmittel, Aral zu Auto, deine Versicherungen zu Versicherungen, Gehalt und Kindergeld werden erkannt. Änderst du eine Kategorie, **merkt sich die App das** für diesen Namen (*Geld → 🏷️ Regeln*).

**Steuer automatisch:** Buchungen, die steuerlich interessant sein können, landen automatisch unter *Steuer*: Versicherungen, Spenden, Kita, Arzt/Apotheke, Handwerker, Fortbildung, Arbeitsmittel und Gewerkschaft. Bei älteren Buchungen siehst du unter *Steuer* „Vorschläge aus Kontoauszügen“. Das sind nur Vorschläge. Ob und wie viel absetzbar ist, entscheidet das Finanzamt.

## Gut zu wissen

- **Grünes ✓ oben rechts:** alles synchronisiert. **⚠ Verbinden:** Die Google-Anmeldung läuft nach etwa einer Stunde ab. Einmal antippen, dann wird abgeglichen. Deine Daten bleiben in der Zwischenzeit sichtbar, Änderungen werden gemerkt.
- **Popups erlauben:** Google meldet dich in einem kleinen Fenster an.
- **Erinnerungen:** *Einstellungen → Kalenderdatei exportieren*. Auf dem iPhone die Datei öffnen und *Alle hinzufügen* tippen. Bei neuen Fristen erneut exportieren.
- **Steuer:** *Steuer → ZIP für ELSTER*. Das ZIP enthält eine Übersicht als HTML und CSV mit Summen pro Formular (Anlage N, Vorsorgeaufwand …) und alle Belege nummeriert. Die Summen trägst du in Mein ELSTER ein. *Keine Steuerberatung.*
- **Gleichzeitig auf zwei Handys bearbeiten:** Bei unterschiedlichen Einträgen ist das kein Problem. Wird derselbe Eintrag auf beiden Handys geändert, gewinnt die neuere Änderung.
- **In Google Drive** siehst du den Ordner `Mein Leben`. **Nicht umbenennen und nichts darin löschen.** Der Inhalt ist verschlüsselt.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html`, `style.css` | Seite und Aussehen |
| `app.js` | Oberfläche: Verträge, Schäden, Fristen, Geld, Steuer, Dokumente |
| `bank.js` | Kontoauszug-Import (CSV, PayPal, Screenshot-Text), Kategorien, Steuer-Vorschläge |
| `store.js` | Verschlüsselung (AES-256-GCM, PBKDF2 mit 600.000 Runden), Google Drive, Abgleich, ZIP und Kalender |
| `config.js` | deine Google-Client-ID |
| `sw.js`, `manifest.json`, Icons | Installation als App, Offline-Start |
