<p align="center">
  <img src="https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/branding/dsh-btw-banner.png" alt="DSH BTW" width="100%">
</p>

<div align="center">

# DSH BTW

**Nebenfragen in DeepSeek Harness: in derselben Blase nachfragen und abgeschlossene Fragen und Antworten in den Entwurf des Hauptchats übernehmen.**

[简体中文](README.zh-CN.md) · [English](README.en.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Português](README.pt.md)

[Änderungsprotokoll](CHANGELOG.md) · [Apache-2.0](LICENSE)

[![Lizenz: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![DSH Web Plugin](https://img.shields.io/badge/DSH%20Web-Plugin-0f766e.svg)](https://github.com/deepseek-ai/deepseek-harness)
[![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org/)

</div>

> DSH BTW ist ein von der Community gepflegtes DeepSeek Harness-Plugin und kein offizielles Produkt von DeepSeek AI. Geben Sie in der aktuellen Konversation `/btw Ihre Frage` ein, um eine kontextbezogene Antwort in einer separaten Sprechblase zu erhalten, ohne die Hauptaufgabe zu unterbrechen. Unterstützt DSH Web sowie Desktop-Apps, die DSH Web integrieren. Ab Version `1.0.0` werden nicht unterstützte Host-Versionen durch die Versionsschranke sicher abgefangen (installierte Konfigurationen und Konversationsdaten bleiben erhalten).

## Funktionsübersicht

- **Kontextbezogene Nebenfragen**: Erklären Sie Konzepte, fassen Sie Ergebnisse zusammen oder klären Sie spontane Fragen zum aktuellen Chatverlauf.
- **Standardmäßig nur Antworten**: Liest keine neuen Dateien, ruft kein Internet auf, führt keine Befehle aus und ändert keinen Code.
- **Unabhängige Antwortblasen**: Unterstützt Markdown, mathematische Formeln, Kopieren, Einklappen, Ausklappen und Schließen. Mehrere Antworten können gleichzeitig betrachtet werden.
- **Im selben Thema nachfragen**: Jede Blase setzt ihre eigene Untersitzung fort. Ein neues `/btw` öffnet eine separate Blase ohne den Verlauf der anderen.
- **Verlauf in den Entwurf übernehmen**: **Verlauf in den Hauptchat einfügen** hängt alle abgeschlossenen Fragen und Antworten der Blase der Reihe nach an den Entwurf an, ohne ihn zu überschreiben oder zu senden. Antworten lassen sich weiterhin einzeln kopieren.
- **Nur die aktuelle Antwort stoppen**: Wenn Sie eine Folgefrage stoppen, bleiben frühere Antworten erhalten. Schließen Sie die Blase, um das ganze Thema zu entfernen.
- **Umfassende Lokalisierung & Themes**: Folgt dem hellen und dunklen DSH-Design. Alle 8 offiziellen Sprachen (Deutsch, Englisch, Chinesisch, Japanisch, Spanisch, Französisch, Russisch, Portugiesisch) werden nativ unterstützt.

## Benutzeroberfläche

### Nebenfragen im Standard-DSH

Die Hauptkonversation bleibt an ihrem Platz, während die Nebenfrage-Antwort direkt über dem Eingabefeld erscheint.

![BTW Antwortblase in der Konversation](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-conversation.png)

### Befehlsmenü

Geben Sie `/` ein und wählen Sie `btw` unter Befehle oder tippen Sie direkt `/btw Ihre Frage`.

![Der Befehl btw im offiziellen Menü](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-command-menu.png)

### Unabhängige Antwortblasen

Jede Blase enthält ein Thema mit seinen Fragen und Antworten. Die ganze Blase lässt sich einklappen oder schließen.

![Mehrere Antwortblasen mit Bedienelementen](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-bubbles.png)

### Einstellungen für Nebenfragen

Öffnen Sie **Plugins** und wählen Sie `@michengai/dsh-btw`, um die erlaubten Tools und den Antwortstil auf der Detailseite festzulegen. Das Prompt-Feld zeigt den integrierten Antwortstil, den Sie direkt bearbeiten können.

![Einstellungsformular für Nebenfragen](assets/screenshots/btw-settings-panel.png)

### Diagramme in Nebenfragen zeichnen

Mit `pele_draw` auf der Whitelist kann eine Nebenfrage Diagramme generieren, ohne den Hauptchat zu verändern.

![Diagrammerstellung mit pele_draw](assets/screenshots/btw-pele-draw.png)

## DSH Produkt-Ökosystem

Für eine vollwertige Desktop-Workbench laden Sie [DSH Codex Desktop](https://github.com/MichengAI/dsh-codex-desktop/releases) herunter. In bestehenden [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)-Umgebungen können Plugins nach Bedarf installiert werden. Im Folgenden sind 11 eigens entwickelte Plugins aufgeführt; der tatsächliche Lieferumfang der Desktop-Version richtet sich nach den entsprechenden Versionshinweisen und dem integrierten Katalog.

| Plugin | Zweck |
| --- | --- |
| [Codex UI](https://github.com/MichengAI/dsh-codex-ui) | Projekte & Sitzungen organisieren, Aufgabensuche und Runden-Navigation |
| [Agency Agents](https://github.com/MichengAI/dsh-agency-agents) | Fachagenten je nach Aufgabe auswählen und aufrufen |
| [Skills Manager](https://github.com/MichengAI/dsh-skills-manager) | Lokale Skills finden, aktivieren, erstellen und importieren |
| [Archive Manager](https://github.com/MichengAI/dsh-archive-manager) | Archivierte Sitzungen durchsuchen, wiederherstellen oder bereinigen |
| [IM Connect](https://github.com/MichengAI/dsh-im-connect) | Aufgaben über Messenger-Plattformen zuweisen und Antworten erhalten |
| [Automation](https://github.com/MichengAI/dsh-automation) | Geplante Aufgaben ausführen und Ausführungsverläufe einsehen |
| [BTW](https://github.com/MichengAI/dsh-btw) | Spontane Nebenfragen im Kontext stellen, ohne die Hauptaufgabe zu stören |
| [Simplify](https://github.com/MichengAI/dsh-simplify) | Git-Änderungsbereiche mit `/simplify` aufräumen und optimieren |
| [PUA](https://github.com/MichengAI/dsh-pua) | Agenten bei Fehlern anleiten, Ansätze zu korrigieren und Ergebnisse zu prüfen |
| [Code Review](https://github.com/MichengAI/dsh-code-review) | Unabhängige Code-Reviews mit `/review` starten und Berichte im Chat erhalten |
| [Codex Pet](https://github.com/MichengAI/dsh-codex-pet) | Sitzungsbenachrichtigungen, Tool-Genehmigungen und Antworten via Desktop-Pet |

## Voraussetzungen

- DeepSeek Harness installiert.
- Host-Kompatibilitätsbereich: DeepSeek Harness ab `0.2.2-rc.1` (`>=0.2.2-rc.1 <0.4.0-0`), verifiziert mit `0.2.2-rc.1`, `0.2.2-rc.5`, `0.3.0-rc.1` und `0.3.0-rc.2`. Upgrades innerhalb derselben Generation erfordern keine neuen Plugin-Releases. Auf 0.3.x-Hosts wählt die Subagent-Laufzeit die geerbte Historie selbst (nur abgeschlossene Runden); die Nebenfrage übergibt die laufende Runde der Hauptunterhaltung daher als reinen Lesetext, sodass das Verhalten älteren Hosts entspricht.
- Sprachunterstützung: Alle 8 integrierten Sprachen (Deutsch, Englisch, Chinesisch, Japanisch, Spanisch, Französisch, Russisch, Portugiesisch) sind nativ auswählbar.
- Ältere Hosts vor `0.2.2-rc.1` (einschließlich 0.2.0 und 0.2.1) werden nicht mehr unterstützt. Nicht unterstützte Hosts und destruktive Änderungen der `0.4.0`-Generation werden durch die Versionsschranke abgefangen. Benutzer früherer Hosts sollten auf `1.3.12` bleiben, Benutzer von `0.1.x` sollten Version `0.1.24` installieren.
- Node.js 22+, Befehl `dsh` im Terminal verfügbar.

## Installation

Die folgenden Befehle verwenden das Profil `web`. Bitte an die tatsächliche Umgebung anpassen. Deaktivieren Sie vor der Installation andere Plugins, die den Befehl `/btw` bereitstellen.

### Aus dem Quellcode installieren

Führen Sie im Stammverzeichnis des Repositorys (mit `package.json`) Folgendes aus:

```sh
npm ci --ignore-scripts
npm run build
dsh plugin --profile web add . --ignore-scripts
```

Alternativ geben Sie den absoluten Pfad des gebauten Projekts unter **Plugins → Plugin hinzufügen** in DSH ein. `@latest` installiert die npm-Version ohne unveröffentlichte lokale Änderungen.

### Installation von npm durch einen Agenten

Senden Sie die folgende Anweisung an einen beliebigen Agenten mit Terminalzugriff:

```text
Bitte installieren Sie das DSH-Plugin @michengai/dsh-btw im lokalen Web-Profil mit: dsh plugin --profile web add @michengai/dsh-btw@latest --registry=https://registry.npmjs.org/. Führen Sie danach dsh --profile web --dump-config aus, um sicherzustellen, dass michengai-btw enthalten ist, und erklären Sie mir, wie ich DSH neu lade und verwende.
```

### Manuelle Installation von npm

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

dsh plugin --profile web add @michengai/dsh-btw@latest --registry=https://registry.npmjs.org/
```

### Neu laden

Installieren oder aktualisieren Sie nach Abschluss laufender Aufgaben; Desktop-Anwendungen starten unter Umständen automatisch neu. Falls die Änderungen nicht wirksam werden, nutzen Sie die Neulade-Funktion der Desktop-App oder starten Sie den `dsh web`-Dienst neu. Das reine Neuladen im Browser genügt nicht.

Auf Hosts vor `0.2.2-rc.1` (einschließlich 0.2.0 und 0.2.1) wird die Installation von `@latest` durch die Versionsschranke abgelehnt und das Plugin nicht ausgeführt. Für frühere 0.2.x-Hosts bleiben Sie bitte auf `1.3.12`; für `0.1.x` installieren Sie bitte `0.1.24`. Bestehende Konfigurationen und Konversationsaufzeichnungen bleiben erhalten.

## Nutzung

### Ausgewählten Text befragen

Markieren Sie Text innerhalb einer Nachricht und wählen Sie in der Leiste darüber „Zu diesem Text fragen“. Geben Sie Ihre Frage ein und drücken Sie die Eingabetaste oder klicken Sie auf „Dies erklären“. Shift+Eingabe für einen Zeilenumbruch, Esc zum Abbrechen. Die Antwort erscheint in einer separaten BTW-Sprechblase; das Originalzitat kann ausgeklappt werden.

- Unterstützt Standardabsätze, Listen und Codeblöcke; bis zu 8.000 UTF-16-Codeeinheiten pro Zitat (inklusive Leerzeichen). Bei Überschreitung erfolgt ein Hinweis ohne Abschneiden des Textes.
- Das Zitat wird beim Markieren fixiert und ändert sich auch bei weiterer Textgenerierung nicht. Der übrige Kontext stammt aus dem Hauptchat zum Zeitpunkt des Sendens.
- Verbraucht oder leert den Entwurf im Haupteingabefeld nicht; nachrichtenübergreifende Markierungen, Eingabefelder und Tool-Ausgaben bieten dieses Menü nicht an.
- Die Leiste bietet zudem „Zur Konversation hinzufügen“, womit das Zitat an den bestehenden Entwurf angehängt und das Eingabefeld fokussiert wird, ohne automatisch zu senden. Während des Sendens wird das Hinzufügen pausiert. Ein Rechtsklick behält das Browser-Standardmenü bei.
- Unterstützt Tastaturmarkierungen innerhalb von Textelementen; nach dem Loslassen von Shift wird die Leiste fokussiert. Browser ohne Popover-API-Unterstützung fallen auf ein fixiertes Overlay (fixed) zurück.
- Bereichstrennung zu `dsh-better-sidebar`: BTW verarbeitet ausschließlich den Chat-Körper; Dateivorschau und Editor behalten die ursprüngliche Option der Seitenleiste bei, wodurch doppelte Leisten vermieden werden.
- Neue Einstiegspunkte stützen sich auf Host-DOM-Markierungen. Bei nicht erkannten Layouts bleibt das reguläre Rechtsklick-Verhalten bestehen und `/btw` kann weiterhin genutzt werden.

### Befehlsbasierte Nebenfrage

In einer Sitzung mit bestehendem Kontext:

```text
/btw Fasse den vorherigen Lösungsansatz in einem einzigen Satz zusammen
```

Unter macOS öffnet **⌘⌥Y** standardmäßig eine separate Eingabe, sofern der DSH-Host Tastenkürzel unterstützt. Enter sendet die Frage, Shift+Enter fügt einen Zeilenumbruch ein und Esc bricht ab. Der Hauptentwurf bleibt unverändert. Suchen Sie in den Tastenkürzel-Einstellungen nach `BTW`, um die Belegung zu ändern.

| Ziel | Aktion |
| --- | --- |
| Nebenfrage stellen | `/btw Ihre Frage` eingeben und senden oder `btw` aus dem Menü `/` wählen |
| Antwort ansehen | Warten, bis die unabhängige Blase über dem Eingabefeld antwortet |
| Nachfragen | Die Folgefrage unten in derselben Blase eingeben. Enter oder **Nachfragen** sendet sie; Shift+Enter fügt einen Zeilenumbruch ein. |
| Antwort kopieren | Die Kopierschaltfläche der Antwort anklicken. |
| Verlauf in den Entwurf übernehmen | Oben in der Blase auf **Verlauf in den Hauptchat einfügen** klicken. Nur abgeschlossene Fragen und Antworten werden angehängt. Der bestehende Entwurf bleibt erhalten und kann vor dem manuellen Senden bearbeitet werden. |
| Ein- oder ausklappen | Falt-Symbol in der oberen rechten Ecke anklicken |
| Aktuelle Antwort stoppen | **Beantwortung stoppen** wählen. Sobald die Folgefrage gestoppt ist, bleiben frühere Antworten verfügbar und Sie können weiter nachfragen. Stoppen Sie die erste Frage vor der Antwort, schließt sich die Blase. Bei einem Fehler können Sie den Stopp erneut versuchen. |
| Blase entfernen | Abgeschlossene Blasen schließen |

Die eingefügten Paare stehen in der Reihenfolge der Fragen. Über dem unveränderten Markdown stehen die fett gesetzten Bezeichnungen **Frage** und **Antwort**. Unbeantwortete, fehlgeschlagene oder gestoppte Runden sowie separat angezeigte Zitate werden nicht eingefügt. Das Einfügen ist auch bei eingeklappter Blase möglich.

Falls Befehle ausgeführt, Code geändert oder die Hauptaufgabe fortgesetzt werden soll, verwenden Sie die reguläre Konversation. BTW antwortet standardmäßig nur auf Basis des bestehenden Kontexts.

BTW akzeptiert ausschließlich Text. Sind im Eingabefeld Bilder oder Dateien angehängt, wird die Nebenfrage abgewiesen und Text sowie Anhänge bleiben erhalten; entfernen Sie die Anhänge und versuchen Sie es erneut.

### Kontext von Folgefragen und Wiederherstellung

- Bei der ersten Frage in einer neuen Blase erstellt DSH einen nativen Fork des Hauptchats zu diesem Zeitpunkt. So entsteht eine dauerhaft gespeicherte Untersitzung mit fester ID. Für Folgefragen stellt die Agent-Factory des Hosts ihr Protokoll anhand derselben ID wieder her. Nach der Antwort wird die laufende Instanz freigegeben. Der Hauptchat wird nicht erneut verzweigt, und frühere Paare werden nicht erneut übertragen. Das ursprüngliche Zitat bleibt in der Blase. Spätere Nachrichten im Hauptchat und Fragen und Antworten anderer Blasen werden nicht automatisch übernommen. Das normale Kontextfenster des Hosts gilt weiterhin.
- Die erste Frage trägt die Überschrift **Aktuelle Nebenfrage des Nutzers:**. Wenn dieselbe Untersitzung fortgesetzt wird, enthält die Nutzernachricht nur den Originaltext der Folgefrage. BTW stellt die festen Regeln, den Antwortstil und die Tool-Berechtigungen separat im Laufzeitkontext der Untersitzung bereit. Der geerbte Verlauf des Hauptchats, der System-Prompt und die Tool-Definitionen bleiben unverändert.
- Ist die Blase nach 50 abgeschlossenen Paaren oder einer Million UTF-16-Codeeinheiten voll, lassen Sie sie geöffnet und beginnen Sie mit `/btw` ein neues Thema.
- Nach dem Neuladen können abgeschlossene Fragen und Antworten aus dem `sessionStorage` desselben Browser-Tabs in derselben Unterhaltung wiederhergestellt werden. Der Platz ist begrenzt; noch offene Blasen mit kürzlich erhaltenen Antworten haben Vorrang. Laufende Anfragen werden nicht erneut gesendet. Beim Schließen der Blase wird ihre Sicherung gelöscht; eine geräteübergreifende Synchronisierung gibt es nicht.
- Für die Untersitzungen der Blasen muss der Host Sitzungen dauerhaft speichern. Kann eine bestehende Untersitzung nicht wiederhergestellt werden, erstellt BTW aus dem unvollständigen Verlauf im Browser keinen Ersatz. Frühere Fragen und Antworten lassen sich weiter in den Entwurf einfügen. Öffnen Sie mit `/btw` eine neue Blase, um fortzufahren.
- Gibt es für eine Blase nur die lokale Sicherung der alten Testversion, erstellt die erste Folgefrage nach dem Upgrade eine neue Untersitzung mit den jüngsten abgeschlossenen Paaren als Referenz: bis zu 8 Paare und insgesamt 16.000 UTF-16-Codeeinheiten. Danach setzt BTW die Untersitzung anhand ihres Protokolls fort, ohne diese Paare erneut zu übertragen.

## Konfiguration

Beide Felder sind optional. Standardmäßig gilt der integrierte Antwortstil, und es können keine Tools aufgerufen werden.

Öffnen Sie **Plugins**, suchen Sie `@michengai/dsh-btw` und klicken Sie auf **Konfiguration**. Die Seite befindet sich an derselben Stelle wie bei `dsh-subagent-default-model`.

| Option | Funktion |
| --- | --- |
| **Erlaubte Tools** | Administratoren können Tools ausdrücklich freigeben, eines pro Zeile (z. B. `pele_draw`). Nicht aufgeführte Tools können nicht aufgerufen werden. |
| **Benutzerdefinierter Prompt** | Ersetzt nur den integrierten Antwortstil. Bearbeiten Sie den vorgegebenen Text oder speichern Sie den Originaltext, um den Standard wiederherzustellen. |

Hinweise:

- Die Freigabeliste gilt nur für Nebenfragen, nicht für den Hauptchat. Ein nicht vorhandenes Tool wird durch den Eintrag nicht verfügbar.
- `send_message` ist in jeder Runde gesperrt, auch wenn es in der Freigabeliste steht. BTW sendet den Austausch nie automatisch zurück. Klicken Sie auf **Verlauf in den Hauptchat einfügen**, um abgeschlossene Fragen und Antworten zum Entwurf hinzuzufügen, und senden Sie ihn anschließend selbst ab.
- Der benutzerdefinierte Prompt kann weder die festen Regeln für Nebenfragen noch die Tool-Berechtigungen ändern.
- Änderungen greifen ab der nächsten Nebenfrage sofort, ohne dass das Plugin neu geladen werden muss.

### Beispiel: Zeichnen in Nebenfragen

[`dsh-pele`](https://github.com/hesheng01/dsh-pele) stellt das Tool `pele_draw` bereit, um Mermaid-Quellcode als SVG-Diagrammkarten in der Sitzung zu rendern. Trägt man `pele_draw` in **Erlaubte Tools** ein, kann die Nebenfrage ebenfalls Diagramme erstellen.

> Hinweis: `dsh-pele` ist ein neues Plugin, das noch nicht auf npm veröffentlicht und nicht im Plugin-Marktplatz gelistet ist. Zur Installation klonen Sie das GitHub-Repository und fügen das Verzeichnis `plugin` Ihrem Profil hinzu:
>
> ```bash
> git clone https://github.com/hesheng01/dsh-pele.git
> dsh plugin --profile <profile> add <absoluter_pfad>/dsh-pele/plugin
> ```
>
> Beim ersten Einbinden ist ein Neustart des Hosts erforderlich.

## Deinstallation

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

dsh plugin --profile web remove @michengai/dsh-btw
```

Wird nach dem Neuladen von DSH wirksam. Das Deaktivieren oder Aktualisieren löscht keine Daten der Hauptkonversation.

## Lokale Entwicklung

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
npm ci --ignore-scripts
npm run check
```

`npm run check` führt Typprüfung, Tests und den Build aus.

Die Entwicklungs- und Build-Basislinie ist `0.3.0-rc.2`. `npm run test:compat` kompiliert mit dieser Basislinie und führt die Testsuite auf den isolierten Host-Versionen aus. DOM-Komponententests ersetzen keine manuelle Browserabnahme.

Sowohl GitHub als auch npm enthalten das ausführbare Verzeichnis `lib`; führen Sie nach Änderungen am Quellcode vor dem Commit `npm run build` aus.

## Lizenz

[Apache-2.0](LICENSE) © 2026 MichengAI.
