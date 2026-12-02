<p align="center">
  <img src="https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/branding/dsh-btw-banner.png" alt="DSH BTW" width="100%">
</p>

<div align="center">

# DSH BTW

**Posez vos questions dans DeepSeek Harness, poursuivez dans la même bulle et collez les échanges terminés dans le brouillon principal.**

[简体中文](README.zh-CN.md) · [English](README.en.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [Português](README.pt.md)

[Journal des modifications](CHANGELOG.md) · [Apache-2.0](LICENSE)

[![Licence : Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![DSH Web Plugin](https://img.shields.io/badge/DSH%20Web-Plugin-0f766e.svg)](https://github.com/deepseek-ai/deepseek-harness)
[![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org/)

</div>

> DSH BTW est un plugin DeepSeek Harness maintenu par la communauté, et non un produit officiel de DeepSeek AI. Saisissez `/btw votre question` dans la session en cours pour obtenir une réponse contextuelle dans une bulle autonome, sans interrompre la tâche principale. Compatible avec DSH Web et les applications de bureau intégrant DSH Web. À partir de la version `1.0.0`, les hôtes non pris en charge sont rejetés en toute sécurité par la barrière de version (la configuration installée et les données de conversation restent intactes).

## Vue d'ensemble

- **Questions contextuelles** : obtenez l'explication d'un concept, un récapitulatif ou des clarifications sans perdre le fil.
- **Par défaut, des réponses sans exécution** : ne lit pas de nouveaux fichiers, ne navigue pas sur le web, n'exécute pas de commandes et ne modifie aucun code.
- **Bulles de réponse indépendantes** : prise en charge du Markdown, des formules mathématiques, de la copie, du repli, du déploiement et de la fermeture. Plusieurs réponses peuvent être consultées simultanément.
- **Poursuivre dans la même bulle** : chaque bulle reprend sa propre session secondaire. Une nouvelle commande `/btw` ouvre une autre bulle, sans l’historique des autres.
- **Coller le fil dans le brouillon** : **Coller le fil dans la conversation principale** ajoute les échanges terminés dans l’ordre, sans remplacer le brouillon ni l’envoyer. Vous pouvez toujours copier les réponses une par une.
- **Arrêter le tour en cours** : arrêter la réponse à une question de suivi conserve les réponses précédentes. Fermer la bulle supprime le sujet entier.
- **Internationalisation complète & thèmes** : suit le thème clair/sombre de DSH. Les 8 langues officielles (français, anglais, chinois, japonais, espagnol, allemand, russe, portugais) sont prises en charge nativement.

## Aperçu de l'interface

### Question secondaire dans DSH

La conversation principale reste à sa place et la réponse secondaire s'affiche au-dessus de la zone de saisie.

![Bulle de réponse indépendante](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-conversation.png)

### Menu de commandes

Tapez `/` et choisissez `btw` dans le menu des commandes, ou tapez directement `/btw votre question`.

![Entrée btw dans le menu de commandes](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-command-menu.png)

### Bulles de réponse autonomes

Chaque bulle regroupe les questions et les réponses d’un même sujet. Vous pouvez réduire ou fermer la bulle entière.

![Bulles de réponse multiples](https://raw.githubusercontent.com/MichengAI/dsh-btw/2d8dd7752cec1b29dd705969eaa932635ba0bf4f/assets/screenshots/btw-bubbles.png)

### Configuration des questions secondaires

Ouvrez **Plugins** et sélectionnez `@michengai/dsh-btw` pour régler les outils autorisés et le style de réponse sur la page de détails. Le champ de l’invite affiche le style intégré et peut être modifié directement.

![Formulaire de configuration du plugin](assets/screenshots/btw-settings-panel.png)

### Générer des diagrammes

En ajoutant `pele_draw` à la liste blanche, la question secondaire peut également générer des diagrammes Mermaid dans son propre panneau sans modifier la conversation principale.

![Rendu de diagramme avec pele_draw](assets/screenshots/btw-pele-draw.png)

## Écosystème DeepSeek Harness

Pour utiliser l'espace de travail sur bureau, téléchargez [DSH Codex Desktop](https://github.com/MichengAI/dsh-codex-desktop/releases). Pour une installation existante de [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness), installez les plugins selon vos besoins. Voici 11 plugins développés en interne ; le contenu réel de la version de bureau dépend des notes de version et du catalogue intégré correspondants.

| Plugin | Description |
| --- | --- |
| [Codex UI](https://github.com/MichengAI/dsh-codex-ui) | Gestion des projets, recherche de tâches et navigation par tour |
| [Agency Agents](https://github.com/MichengAI/dsh-agency-agents) | Sélectionner et invoquer des agents experts par tâche |
| [Skills Manager](https://github.com/MichengAI/dsh-skills-manager) | Recherche, activation, création et importation de compétences |
| [Archive Manager](https://github.com/MichengAI/dsh-archive-manager) | Recherche, restauration et nettoyage des sessions archivées |
| [IM Connect](https://github.com/MichengAI/dsh-im-connect) | Assigner des tâches et recevoir les réponses via messagerie instantanée |
| [Automation](https://github.com/MichengAI/dsh-automation) | Exécution planifiée de tâches et historique des runs |
| [BTW](https://github.com/MichengAI/dsh-btw) | Questions annexes rapides sans interrompre la tâche principale |
| [Simplify](https://github.com/MichengAI/dsh-simplify) | Nettoyer et simplifier le code modifié avec `/simplify` |
| [PUA](https://github.com/MichengAI/dsh-pua) | Guider l'agent pour corriger ses approches et valider les résultats |
| [Code Review](https://github.com/MichengAI/dsh-code-review) | Lancer des revues de code indépendantes avec `/review` |
| [Codex Pet](https://github.com/MichengAI/dsh-codex-pet) | Alertes, approbations d'outils et réponses via un compagnon de bureau |

## Prérequis

- DeepSeek Harness installé.
- Compatibilité de l'hôte : DeepSeek Harness `0.2.2-rc.1` et ultérieur (`>=0.2.2-rc.1 <0.4.0-0`), validée sur `0.2.2-rc.1`, `0.2.2-rc.5`, `0.3.0-rc.1` et `0.3.0-rc.2`. Les mises à niveau de la même génération ne nécessitent pas de nouvelles versions du plugin. Sur les hôtes 0.3.x, le runtime de sous-agents choisit lui-même l'historique hérité (tours terminés uniquement) ; la question secondaire transmet donc le tour en cours de la conversation principale comme texte de référence en lecture seule, comme sur les hôtes antérieurs.
- Support linguistique : l'ensemble des 8 langues intégrées (français, anglais, chinois, japonais, espagnol, allemand, russe, portugais) est nativement sélectionnable.
- Les hôtes antérieurs à `0.2.2-rc.1` (y compris les séries 0.2.0 et 0.2.1) ne sont plus pris en charge. Les hôtes incompatibles et les modifications destructives de la génération `0.4.0` sont interceptés par la barrière de version. Les utilisateurs d'hôtes antérieurs doivent rester sur `1.3.12` ; pour `0.1.x`, installez `0.1.24`.
- Node.js 22+, avec la commande `dsh` disponible dans le terminal.

## Installation

Les exemples ci-dessous utilisent le profil `web`. Adaptez-les selon votre environnement. Désactivez tout autre plugin fournissant la commande `/btw` avant l'installation.

### Installer depuis le code source

Lancez ces commandes à la racine du dépôt (là où se trouve `package.json`) :

```sh
npm ci --ignore-scripts
npm run build
dsh plugin --profile web add . --ignore-scripts
```

Vous pouvez aussi saisir le chemin absolu du projet compilé dans **Plugins → Ajouter un plugin** dans DSH. `@latest` installe la version publiée sur npm, sans les modifications locales non publiées.

### Installer depuis npm avec un agent

Transmettez ce message à un agent ayant accès au terminal local :

```text
Veuillez installer le plugin DSH @michengai/dsh-btw dans le profil web local en exécutant : dsh plugin --profile web add @michengai/dsh-btw@latest --registry=https://registry.npmjs.org/. Après l'installation, exécutez dsh --profile web --dump-config pour confirmer la présence de michengai-btw et expliquez-moi comment recharger DSH et commencer à l'utiliser.
```

### Installer depuis npm manuellement

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

dsh plugin --profile web add @michengai/dsh-btw@latest --registry=https://registry.npmjs.org/
```

### Rechargement

Installez ou mettez à jour après avoir terminé les tâches en cours. L'application de bureau peut se recharger automatiquement. Si les modifications ne s'appliquent pas, utilisez la fonction « Recharger » de l'application ou redémarrez le service `dsh web`. Actualiser le navigateur ne suffit pas.

Sur les hôtes antérieurs à `0.2.2-rc.1` (y compris les séries 0.2.0 et 0.2.1), l'installation de `@latest` est rejetée par la barrière de version et le plugin ne s'exécutera pas. Pour les hôtes 0.2.x antérieurs, restez sur `1.3.12` ; pour `0.1.x`, installez `0.1.24`. Ce rejet ne supprime ni les configurations existantes ni l'historique des conversations.

## Utilisation

### Poser une question sur un texte sélectionné

Sélectionnez du texte dans un message de la conversation et cliquez sur « Poser une question sur ce texte » dans la barre flottante supérieure. Saisissez votre question et appuyez sur Entrée, ou cliquez sur « Expliquer cela ». Shift+Entrée pour un saut de ligne, Échap pour annuler. La réponse s'affiche dans une bulle dédiée BTW et la citation d'origine peut être dépliée.

- Prise en charge des paragraphes ordinaires, listes et blocs de code ; jusqu'à 8 000 unités de code UTF-16 par sélection (espaces compris). Tout dépassement est signalé sans tronquer le texte.
- La citation est figée lors de la sélection et ne change pas si la réponse continue de se générer. Le reste du contexte provient de la conversation principale au moment de l’envoi.
- Ne consomme ni ne vide le brouillon de la zone de saisie principale ; les sélections couvrant plusieurs messages, la zone de saisie ou les retours d'outils n'affichent pas ce menu.
- La barre propose également « Ajouter à la conversation », ajoutant la citation au brouillon existant et plaçant le focus sur la zone de saisie sans envoi automatique. L'ajout est suspendu pendant l'envoi d'un message. Le clic droit conserve le menu natif du navigateur.
- Prise en charge des sélections au clavier dans les éléments de texte ; relâcher Shift place le focus sur la barre. Les navigateurs sans support de l'API Popover basculent sur une couche fixe (fixed), susceptible d'être rognée par l'agencement de l'hôte.
- Séparation des zones avec `dsh-better-sidebar` : BTW ne traite que le corps de la conversation ; la prévisualisation de fichiers et l'éditeur conservent l'option d'origine « Ajouter à la conversation » du panneau latéral sans doublons.
- Les nouvelles entrées dépendent des balises DOM de l'hôte. Les agencements non reconnus conservent le comportement du clic droit d'origine et permettent toujours d'utiliser `/btw`.

### Poser une question via une commande

Dans une conversation disposant d'un contexte préalable :

```text
/btw Résume la solution précédente en une seule phrase
```

Si l’hôte DSH prend en charge les raccourcis, **⌘⌥Y** ouvre par défaut une saisie séparée sous macOS. Entrée envoie la question, Maj+Entrée insère un saut de ligne et Échap annule. Le brouillon principal reste intact. Recherchez `BTW` dans les paramètres de raccourcis pour modifier la combinaison.

| Objectif | Action |
| --- | --- |
| Poser une question secondaire | Tapez `/btw votre question` et validez, ou choisissez `btw` dans le menu `/` |
| Consulter la réponse | Attendez l'apparition de la bulle dédiée au-dessus de la saisie |
| Poursuivre l’échange | Saisissez votre question en bas de la même bulle. Entrée ou **Poser une question de suivi** l’envoie ; Maj+Entrée insère un saut de ligne. |
| Copier la réponse | Cliquez sur le bouton de copie de cette réponse. |
| Coller le fil dans le brouillon | Cliquez sur **Coller le fil dans la conversation principale** en haut de la bulle. Seuls les échanges terminés sont ajoutés. Le brouillon est conservé et reste modifiable avant que vous l’envoyiez vous-même. |
| Réduire ou développer | Cliquez sur l'icône de pliage ou de dépliage en haut à droite |
| Arrêter le tour en cours | Cliquez sur **Arrêter la réponse**. Une fois la réponse de suivi arrêtée, vous pouvez consulter les réponses précédentes et poser une autre question. Arrêter le premier tour avant toute réponse ferme la bulle. En cas d’échec de l’arrêt, vous pouvez réessayer. |
| Supprimer la bulle | Fermez les bulles finalisées |

Les échanges sont collés dans l’ordre des questions. Chaque paire porte les libellés en gras **Question** et **Réponse** au-dessus du Markdown d’origine. Les tours sans réponse, en échec ou arrêtés et les citations affichées séparément ne sont pas collés. Le collage fonctionne même quand la bulle est réduite.

Pour exécuter des commandes, modifier du code ou poursuivre la tâche principale, utilisez la conversation principale. Par défaut, BTW ne répond qu’à partir du contexte existant.

BTW n'accepte que du texte. Si des images ou des fichiers sont attachés à la saisie, la question secondaire est refusée tout en conservant le texte et les pièces jointes ; retirez-les et réessayez.

### Contexte des questions de suivi et récupération après actualisation

- À la première question d’une nouvelle bulle, DSH crée une branche native (fork) de la conversation principale telle qu’elle est à cet instant. Cette session secondaire est conservée sous un identifiant stable. Pour chaque question de suivi, la fabrique d’agents de l’hôte restaure le journal de la même session par son identifiant. L’instance est libérée à la fin de la réponse. BTW ne crée pas de nouvelle branche du chat principal et ne renvoie pas les échanges précédents. La citation d’origine reste dans la bulle. Le suivi ne récupère pas automatiquement les messages ajoutés depuis à la conversation principale ni les échanges d’autres bulles ; la fenêtre de contexte habituelle de l’hôte s’applique.
- La première question est précédée du titre **Question secondaire actuelle de l’utilisateur :**. À la reprise de la même session secondaire, le message de l’utilisateur ne contient que le texte original de sa question de suivi. BTW fournit séparément les règles fixes, le style de réponse et les autorisations des outils dans le contexte d’exécution de la session secondaire, sans modifier l’historique hérité de la conversation principale, l’invite système ni les définitions des outils.
- Au bout de 50 échanges terminés ou d’un million d’unités de code UTF-16, gardez la bulle ouverte et lancez un nouveau sujet avec `/btw`.
- Après actualisation, la même conversation dans le même onglet peut retrouver les échanges terminés dans `sessionStorage`. L’espace étant limité, la priorité va aux bulles encore ouvertes ayant reçu des réponses récemment. Les demandes en cours ne sont pas renvoyées. Fermer une bulle efface sa sauvegarde ; il n’y a pas de synchronisation entre appareils.
- Les bulles nécessitent l’enregistrement persistant des sessions côté hôte. Si une session secondaire déjà établie ne peut pas être restaurée, BTW ne la remplace pas par une session fondée sur l’historique partiel du navigateur. Vous pouvez toujours coller les échanges précédents dans le brouillon. Ouvrez une nouvelle bulle avec `/btw` pour continuer.
- Si une bulle ne dispose que de la sauvegarde locale de l’ancienne version d’essai, la première question de suivi après mise à jour crée une nouvelle session secondaire avec les échanges terminés récents en référence : jusqu’à 8 tours et 16 000 unités de code UTF-16 au total. Ensuite, BTW reprend le journal de cette session sans renvoyer ces échanges.

## Configuration

Les deux options sont facultatives. Par défaut, les réponses suivent le style intégré et aucun outil ne peut être appelé.

Ouvrez **Plugins**, trouvez `@michengai/dsh-btw` et cliquez sur **Configuration**. L'emplacement correspond à celui de `dsh-subagent-default-model`.

| Paramètre | Description |
| --- | --- |
| **Outils autorisés** | Les administrateurs peuvent autoriser explicitement des outils, un par ligne (par exemple `pele_draw`). Seuls les outils de la liste peuvent être appelés. |
| **Invite personnalisée** | Remplace uniquement le style de réponse intégré. Modifiez le texte prérempli ou enregistrez le texte d’origine pour rétablir le style par défaut. |

Remarques :

- La liste ne concerne que les questions secondaires, pas la conversation principale. Inscrire un outil inexistant ne le rend pas disponible.
- `send_message` est bloqué à chaque tour, même s’il figure dans la liste. BTW ne renvoie jamais les échanges automatiquement. Pour les reprendre dans la conversation principale, cliquez sur **Coller le fil dans la conversation principale** afin d’ajouter les échanges terminés au brouillon, puis envoyez-le vous-même.
- L’invite personnalisée ne peut modifier ni les règles fixes des questions secondaires ni les autorisations des outils.
- Les modifications s'appliquent dès la question secondaire suivante sans nécessiter de rechargement.

### Exemple : dessiner des diagrammes

[`dsh-pele`](https://github.com/hesheng01/dsh-pele) fournit l'outil `pele_draw`, qui convertit du code Mermaid en cartes de diagrammes SVG dans la session. En renseignant `pele_draw` dans les **Outils autorisés**, la question secondaire peut également produire des diagrammes.

> Remarque : `dsh-pele` est un plugin récent non publié sur npm et non répertorié sur le store. Il s'installe en clonant le dépôt GitHub et en ajoutant le dossier `plugin` à votre profil :
>
> ```bash
> git clone https://github.com/hesheng01/dsh-pele.git
> dsh plugin --profile <profile> add <chemin_absolu>/dsh-pele/plugin
> ```
>
> Un redémarrage du Host est nécessaire lors du premier ajout.

## Désinstallation

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

dsh plugin --profile web remove @michengai/dsh-btw
```

Prend effet après rechargement de DSH. La désactivation ou la mise à jour ne supprime aucun historique de conversation principale.

## Développement local

```powershell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
npm ci --ignore-scripts
npm run check
```

`npm run check` exécute la vérification de types, les tests et le build.

La version de référence pour le développement est `0.3.0-rc.2`. `npm run test:compat` compile avec cette référence et exécute la suite de tests sur chaque version isolée de l'hôte. Les tests de composants DOM ne remplacent pas la validation sur un navigateur réel.

GitHub et npm contiennent tous deux le dossier `lib` directement exécutable ; après modification du code source, exécutez `npm run build` avant de valider votre commit.

## Licence

[Apache-2.0](LICENSE) © 2026 MichengAI.
