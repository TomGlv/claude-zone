# Claude Zone

Trace un rectangle sur une page web : Claude ne voit et ne touche que cette zone, comprend la tâche (quiz, exercice, petit jeu...) et la fait.

> Projet personnel non officiel, sans lien avec Anthropic.

[![Claude Zone en 24 secondes](https://raw.githubusercontent.com/TomGlv/claude-zone/media/promo.webp)](https://github.com/TomGlv/claude-zone/blob/media/promo.mp4)

**[▶ Voir la promo avec le son](https://github.com/TomGlv/claude-zone/blob/media/promo.mp4)** · **[▶ Tuto d'installation (55 s)](https://github.com/TomGlv/claude-zone/blob/media/tuto.mp4)**

## Prérequis
- Windows, avec Edge ou Chrome
- [Node.js](https://nodejs.org) 20 ou plus
- [Claude Code](https://code.claude.com/docs) installé (`claude.exe`) et connecté à ton compte, avec un abonnement payant. Chaque lancement consomme **ton** quota.

## Installation
[![Tuto vidéo : installer Claude Zone](https://raw.githubusercontent.com/TomGlv/claude-zone/media/tuto.png)](https://github.com/TomGlv/claude-zone/blob/media/tuto.mp4)

**[Télécharger ClaudeZone-Setup.cmd](https://github.com/TomGlv/claude-zone/releases/latest/download/ClaudeZone-Setup.cmd)**, puis double-clique dessus.

Ou dans PowerShell : `irm https://raw.githubusercontent.com/TomGlv/claude-zone/main/setup.ps1 | iex`

- **Edge** : ferme toutes ses fenêtres, puis ouvre « Edge Claude Zone » sur le bureau. L'extension est déjà chargée (icône puzzle pour l'épingler).
- **Chrome** : il interdit le chargement automatique. Dans `chrome://extensions`, active le mode développeur, puis charge le dossier `%LOCALAPPDATA%\ClaudeZone\extension`. Ouvre ensuite Chrome avec le raccourci « Chrome Claude Zone ».

Le setup copie les fichiers dans `%LOCALAPPDATA%\ClaudeZone`. Relance-le pour mettre à jour.

## Utilisation
Sur ta page (zoom 100 %), icône Claude Zone > **Choisir les 2 points**. Claude démarre au 2e point. L'icône affiche `…`, puis `OK` ou `!` : clique dessus pour lire le résultat, arrêter ou relancer.

## À savoir avant d'installer
- **Claude clique et valide sans demander confirmation.** Il a pour instruction de s'arrêter avant un achat, un message, une suppression ou un mot de passe, mais ce n'est pas un blocage technique. Ne trace pas de rectangle sur une banque, un paiement ou une boîte mail.
- **Le bandeau d'avertissement est masqué.** Les raccourcis créés lancent le navigateur avec `--silent-debugger-extension-api` : *aucune* extension n'affichera plus « a commencé à déboguer ce navigateur ». Pour garder cette protection, utilise l'icône habituelle du navigateur : Claude Zone marche aussi, avec le bandeau, à condition d'avoir chargé l'extension à la main dans la page des extensions.
- L'image de la zone est envoyée à Claude. Le reste de la page ne l'est pas.
- Un serveur local (`127.0.0.1:8787`) démarre avec Windows, sans fenêtre. Il n'accepte que l'extension.

## Limites
- Un clic dans la zone peut avoir des effets ailleurs sur la page.
- Un éditeur ou une iframe qui dépasse de la zone reste modifiable en entier.
- Clic gauche uniquement. Les listes déroulantes natives et les boîtes de dialogue n'apparaissent pas dans l'image.
- Un vrai changement de page arrête Claude : vérifie la zone, puis clique sur Relancer.

## Désinstallation
`desinstaller.cmd` dans `%LOCALAPPDATA%\ClaudeZone`, puis supprime ce dossier (et l'extension dans Chrome).

## Licence
[MIT](LICENSE)
