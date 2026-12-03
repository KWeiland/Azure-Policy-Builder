# Azure Policy Builder (Deutsch)

Point-and-Click-Editor für **Azure Policy Definitions** und **Initiativen (Policy Sets)**.
Kacheln (Ressourcentyp, Bedingung, UND/ODER/NICHT, Effekt, Parameter) werden auf einer Fläche
mit Pfeilen verbunden – daraus entsteht live importierbarer Code.

**App öffnen: https://kweiland.github.io/Azure-Policy-Builder/**

Läuft komplett im Browser, ohne Backend. Der Arbeitsstand wird nur lokal im Browser (localStorage) gespeichert.
Oberfläche Deutsch/Englisch, Umschalter oben rechts. English: [README.md](README.md).

## Bedienung

**Vorschläge** (oben links auf der Fläche) führen Klick für Klick durch:
Ressourcentyp wählen → typische Prüfungen für genau diesen Typ (z. B. HTTPS, TLS, öffentlicher Zugriff, Löschschutz)
→ Effekt → exportieren. Name, Beschreibung, Kategorie und Modus werden automatisch gesetzt, solange du sie nicht selbst änderst.
Wählst du in einer Bedingung ein Feld, werden Operator und Wert sinnvoll vorbelegt.

**Katalog:** rund 2.300 aktive Built-in-Policies und 277 Initiativen von Microsoft, sortiert nach Anwendungsfällen
(z. B. „KI-Dienste absichern“, „Öffentlichen Zugriff schließen“), 15 Bereichen und 11 Schutzzielen, mit Suche und
Effekt-Filter. Je Policy: Klartext-Erklärung, JSON, „Im Builder anpassen“ (als eigene Kopie) oder „Zur Initiative“.
Mehrere anhaken → „Als Initiative übernehmen“.

**Importieren:** Policy Definition (JSON aus Portal, GitHub, `az policy definition show`, ARM-escaped `[[…]`) einfügen
oder mit **Strg+V auf die Fläche** kopieren. Sie wird in Kacheln zerlegt; danach wird geprüft, ob der erzeugte Code
dem Original entspricht. Nicht abbildbare Ausdrücke wie `count` landen 1:1 in einer Kachel **JSON-Ausdruck**.

**Assistent:** typische Policies per Formular (Namenskonvention, Ressourcentypen, Standorte, Pflicht-Tag, Tag vererben,
SKUs, öffentlicher Zugriff, TLS, Eigenschaft erzwingen, Löschschutz, Diagnoseeinstellungen).

**Namensschemata ohne Regex:** Der Muster-Baukasten setzt das Schema aus Bausteinen zusammen, testet Namen live und
erzeugt die passenden `like`/`match`-Bedingungen.

**Frei bauen:**

1. Bausteine links anklicken oder auf die Fläche ziehen.
2. Farbigen **Ausgang** (rechts oben an der Kachel) auf einen passenden **Eingang** ziehen:
   Bedingungen/Logik → **WENN (if)**, Effekt → **DANN (then)**, Parameter → „Wert ← Parameter“ oder „Effekt ← Parameter“.
   Bei AuditIfNotExists/DeployIfNotExists gibt es zusätzlich den Eingang „Existenzbedingung“.
3. Kachel anklicken → rechts Eigenschaften bearbeiten. Mehrere Kacheln direkt an WENN = automatisch `allOf`.
4. Tab **Code**: Portal-JSON, vollständige Definition (REST/Policy-as-Code), Bicep, Azure CLI/PowerShell oder Erklärung.
5. Tab **Prüfung**: Fehler und Hinweise (fehlender Effekt, unbenutzte Parameter, fehlende `roleDefinitionIds` …).
6. **In Bibliothek** merkt die Policy; im Modus **Initiative** daraus plus Built-ins ein Policy Set bauen.
   Der Bicep-Export legt Custom-Policies **und** Initiative in einem Deployment an.

> Die erzeugten Policies ersetzen keine fachliche Prüfung. Jede Policy zuerst mit dem Effekt `Audit` testen.

## Lokal starten (Entwicklung)

Zum Benutzen nicht nötig – einfach den Link oben öffnen. Für die Entwicklung (Python 3):

```powershell
python tools/serve.py 8765
```

Dann http://localhost:8765 öffnen – oder `start.cmd` doppelklicken.

## Katalog aktualisieren

```powershell
git clone --depth 1 --filter=blob:none --sparse https://github.com/Azure/azure-policy.git ..\azpol
git -C ..\azpol sparse-checkout set built-in-policies/policyDefinitions built-in-policies/policySetDefinitions
node tools/build-catalog.js ..\azpol
```

## Autor und Kontakt

Erstellt von **Kim Weiland**. Fragen, Feedback oder Ideen? Schreib mir auf [LinkedIn](https://www.linkedin.com/in/kim-weiland)
oder lege ein [Issue](https://github.com/KWeiland/Azure-Policy-Builder/issues) an.

## Hinweise

- Alias-Vorschläge vor produktivem Einsatz prüfen: `Get-AzPolicyAlias -NamespaceMatch 'Microsoft.Storage'`
- Neue Oberflächentexte übersetzen: in der App auf EN stellen und in der Browser-Konsole `PB_I18N_MISSING` ansehen;
  Übersetzungen in `js/i18n-en.js` ergänzen.
- Copyright (c) 2026 Kim Weiland, Lizenz: [MIT](LICENSE), Drittkomponenten: [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
