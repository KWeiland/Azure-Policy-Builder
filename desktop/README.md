# Azure Policy Builder – Desktop-App (Windows)

Eigenständige App auf Basis von Electron, Oberfläche Deutsch/Englisch (Umschalter oben rechts). Läuft komplett offline, braucht weder Python noch Browser noch Claude.

## Weitergeben

Im Ordner `dist/`:

| Datei | Wofür |
|---|---|
| `AzurePolicyBuilder-Setup-1.1.0.exe` | Installer: Installation pro Benutzer (keine Admin-Rechte nötig), Startmenü- und Desktop-Verknüpfung, deinstallierbar über „Apps & Features“ |
| `AzurePolicyBuilder-Portable-1.1.0.exe` | Ohne Installation: einfach starten, z. B. vom USB-Stick oder Netzlaufwerk |

Die EXE-Dateien sind **nicht signiert**. Windows SmartScreen zeigt beim ersten Start „Der Computer wurde durch Windows geschützt“ → **Weitere Informationen → Trotzdem ausführen**.
Für eine Verteilung im Unternehmen ohne Warnung: mit einem Code-Signing-Zertifikat signieren (electron-builder: `CSC_LINK` / `CSC_KEY_PASSWORD`).

Gespeichert wird lokal pro Benutzer (`%APPDATA%\Azure Policy Builder`). Die App baut keine Netzwerkverbindungen auf; externe Links öffnen im Standardbrowser.

## Neu bauen (nach Änderungen an der Web-App)

```powershell
cd desktop
npm install          # einmalig
npm start            # testen
npm run dist         # Installer + portable EXE nach dist/
```

`npm run sync` kopiert `index.html`, `css/`, `js/` und `data/` aus dem Projektordner nach `desktop/app`. Version in `package.json` (`version`) vor dem Weitergeben erhöhen.
Icon neu erzeugen: `npm run icon`. Lizenzhinweise: `build/THIRD-PARTY-NOTICES.txt` (wird mit installiert).
