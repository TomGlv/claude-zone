# Claude Zone

Trace un rectangle sur une page web : Claude ne voit et ne touche que cette zone, comprend la tâche (quiz, exercice, petit jeu...) et la fait.

> Projet personnel non officiel, sans lien avec Anthropic.

## Prérequis
- Windows, avec Edge ou Chrome
- [Node.js](https://nodejs.org) 20 ou plus
- [Claude Code](https://code.claude.com/docs) installé (`claude.exe`) et connecté à ton compte, avec un abonnement payant. Chaque lancement consomme **ton** quota.

## Installation
1. Code > Download ZIP, puis décompresse dans un dossier que tu ne déplaceras plus.
2. Double-clique `installer.cmd`.
3. Dans `edge://extensions` ou `chrome://extensions` : active le mode développeur, puis charge l'extension décompressée depuis le dossier `extension`.
4. Ferme toutes les fenêtres du navigateur et rouvre-le avec le raccourci « Edge Claude Zone » ou « Chrome Claude Zone » du bureau.

## Utilisation
Sur ta page (zoom 100 %), icône Claude Zone > **Choisir les 2 points**. Claude démarre au 2e point. L'icône affiche `…`, puis `OK` ou `!` : clique dessus pour lire le résultat, arrêter ou relancer.

## À savoir avant d'installer
- **Claude clique et valide sans demander confirmation.** Il a pour instruction de s'arrêter avant un achat, un message, une suppression ou un mot de passe, mais ce n'est pas un blocage technique. Ne trace pas de rectangle sur une banque, un paiement ou une boîte mail.
- **Le bandeau d'avertissement est masqué.** Les raccourcis créés lancent le navigateur avec `--silent-debugger-extension-api` : *aucune* extension n'affichera plus « a commencé à déboguer ce navigateur ». Pour garder cette protection, utilise l'icône habituelle du navigateur : Claude Zone marche aussi, avec le bandeau.
- L'image de la zone est envoyée à Claude. Le reste de la page ne l'est pas.
- Un serveur local (`127.0.0.1:8787`) démarre avec Windows, sans fenêtre. Il n'accepte que l'extension.

## Limites
- Un clic dans la zone peut avoir des effets ailleurs sur la page.
- Un éditeur ou une iframe qui dépasse de la zone reste modifiable en entier.
- Clic gauche uniquement. Les listes déroulantes natives et les boîtes de dialogue n'apparaissent pas dans l'image.
- Un vrai changement de page arrête Claude : vérifie la zone, puis clique sur Relancer.

## Désinstallation
`desinstaller.cmd`, puis supprime l'extension dans le navigateur.
