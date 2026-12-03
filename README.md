# Azure Policy Builder

Point-and-click builder for **Azure Policy definitions** and **initiatives (policy sets)**.
Connect tiles for resource types, conditions, AND/OR/NOT logic, effects and parameters on a canvas and get
importable code live: Portal JSON, REST / policy-as-code JSON, Bicep or Azure CLI / PowerShell.

**Open the app: https://kweiland.github.io/Azure-Policy-Builder/**

Runs entirely in your browser. There is no backend; your work is stored in the browser's local storage only.
UI in German and English (switch top right). Deutsche Anleitung: [README.de.md](README.de.md).

## Features

- **Visual editor** – drag tiles onto the canvas and connect outputs to inputs. Several conditions on *if* become `allOf`.
- **Suggestions** – pick a resource type and get typical checks for it (HTTPS, TLS, public access, local auth,
  delete lock …), matching operators and values, an effect and a generated name, description, category and mode.
- **Catalog** – about 2,300 active Microsoft built-in policies and 277 initiatives, grouped by use case
  (e.g. "Secure AI services", "Close public access"), area and protection goal, with search and effect filter.
  Each policy comes with a plain-language explanation and its JSON, and can be copied into the editor or added to an initiative.
- **Import** – paste an existing policy definition (Portal, `az policy definition show`, GitHub, ARM-escaped `[[…]`)
  or press Ctrl+V on the canvas. It is split into tiles; a round-trip check shows whether the output matches the original.
- **Wizard** – generate common policies from a form: naming convention, allowed resource types, locations, required tag,
  inherit tag, SKUs, public access, TLS, enforce a property, delete lock, diagnostic settings.
- **Naming patterns without regex** – build `like`/`match` conditions from blocks and test names live.
- **JSON expressions** – templates for `count`, functions and context values, explained in plain language.
- **Initiatives** – combine your own policies and built-ins; parameters are passed through automatically.
  The Bicep export deploys custom definitions and the initiative together.
- **Checks** – missing effect, unused parameters, missing `roleDefinitionIds`, parameter limits (20 per policy, 400 per initiative).

> Generated policies do not replace a review. Test every policy with the `Audit` effect before you use `Deny` or `DeployIfNotExists`.

## Desktop app (offline)

For environments without internet access there is a Windows app (installer and portable EXE) on the
[Releases](https://github.com/KWeiland/Azure-Policy-Builder/releases) page. The EXE files are not code-signed:
Windows SmartScreen shows a warning on first start – choose **More info → Run anyway**.
Build instructions: [desktop/README.md](desktop/README.md).

## Run locally

Requires Python 3 (a local web server is needed because browsers block some scripts on `file://`).

```powershell
python tools/serve.py 8765
```

Then open http://localhost:8765 – or double-click `start.cmd`.

## Update the catalog

Source: [github.com/Azure/azure-policy](https://github.com/Azure/azure-policy) (MIT). Requires Node.js.

```powershell
git clone --depth 1 --filter=blob:none --sparse https://github.com/Azure/azure-policy.git ..\azpol
git -C ..\azpol sparse-checkout set built-in-policies/policyDefinitions built-in-policies/policySetDefinitions
node tools/build-catalog.js ..\azpol
```

Topics and classification rules: `js/topics.js`.

## Project structure

| Path | Content |
|---|---|
| `index.html`, `css/` | UI |
| `js/app.js` | Canvas, properties panel, initiative mode |
| `js/generator.js` | Graph → JSON / Bicep / CLI |
| `js/importer.js` | JSON → graph, round-trip check |
| `js/data.js` | Resource types, aliases, checks, operators, effects, roles |
| `js/suggest.js`, `js/wizard.js`, `js/patterns.js` | Suggestions, wizard, naming-pattern builder |
| `js/catalog.js`, `js/topics.js`, `data/` | Built-in catalog and topic classification |
| `js/explain.js` | Plain-language explanations |
| `js/i18n.js`, `js/i18n-en.js` | German/English (source texts are German; `PB_I18N_MISSING` in the console lists untranslated texts) |
| `desktop/` | Electron wrapper for the Windows app |
| `tools/` | Catalog build script, local dev server |

## License

[MIT](LICENSE). Third-party notices (Azure Policy built-in definitions – MIT, icons based on Lucide – ISC, Electron – MIT):
[THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).

Not affiliated with or endorsed by Microsoft. Azure is a trademark of Microsoft Corporation.
