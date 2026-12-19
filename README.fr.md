# KongAI Trending (孔爱 · AI观测站)

<div align="center">

<img src="screenshots/avatar-200.png" alt="KongAI Trending" width="110" />

**15 000+ projets open source de GitHub, réunis dans un atelier local que vous pouvez filtrer, comparer et utiliser hors ligne.**

[![License: Licence KongAI non-commerciale](https://img.shields.io/badge/license-NonCommercial-ff69b4.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-0078D4.svg)](https://github.com/kongshipinpai/kongai-trending/releases)
[![Version](https://img.shields.io/badge/version-v1.0.0-ff69b4.svg)](https://github.com/kongshipinpai/kongai-trending/releases)
[![GitHub stars](https://img.shields.io/github/stars/kongshipinpai/kongai-trending?style=social)](https://github.com/kongshipinpai/kongai-trending/stargazers)
[![Downloads](https://img.shields.io/github/downloads/kongshipinpai/kongai-trending/total?style=flat-square)](https://github.com/kongshipinpai/kongai-trending/releases)

[中文](README.md) · [English](README.en.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Français](README.fr.md) · [Русский](README.ru.md)

**· [📥 Télécharger l'installateur](https://github.com/kongshipinpai/kongai-trending/releases) · [🗺️ Feuille de route](#feuille-de-route) · [🤝 Contribuer](#contribuer) · [💬 Discussions](https://github.com/kongshipinpai/kongai-trending/discussions) ·**

</div>

<div align="center">
  <img src="screenshots/demo.gif" alt="Démo de KongAI Trending" width="800" />
  <br/><sub>Démo : tous les projets → nouvelles arrivées → recherche → détails → bascule en 6 langues</sub>
</div>

> Si vous le trouvez utile, mettez une ⭐ **Star** — c'est le moyen le plus simple de suivre les mises à jour.

## Pourquoi l'utiliser (30 secondes)

> GitHub Trending ne montre que « les 25 projets les plus chauds du jour ». KongAI Trending est une **carte de décision** que vous pouvez filtrer, comparer, enregistrer, consulter hors ligne et exporter.

- 📊 Classement global + 26 catégories × 7 classements, **10 000 entrées par classement**
- 🆕 Nouveautés basées sur la vraie date de création GitHub (7 derniers jours), actualisées toutes les 10 minutes
- 🌍 Interface et résumés de projets en six langues
- ⚡ Téléchargeur intégré qui privilégie l'installateur Release ; cache utilisable hors ligne

---


## Présentation

KongAI Trending est une **application de bureau locale** qui organise les projets open source de GitHub en 26 catégories et **7 classements** (Étoiles / Téléchargements / Tendance / Nouveautés / Hebdo / Mensuel / Étoiles montantes), 10 000 entrées par classement, 15 000+ projets au total, avec une interface en six langues et des résumés de projets.

Contrairement aux outils de tendance web, il s'installe sur votre machine : double-clic pour lancer, fonctionne hors ligne depuis le cache, et n'envoie aucune donnée personnelle. C'est un atelier complet **découvrir → filtrer → évaluer → favoriser → comparer → exporter**, pas un simple classement.

> Éditeur : Xuzhou Kongshi Brand Development Co., Ltd. · marque logicielle KongAI
> Site : [kongai.kongshi.vip](https://kongai.kongshi.vip) · [kongshi.asia](https://kongshi.asia)

![Interface principale](screenshots/01-main.png)

## Fonctionnalités

### Données (classement global + 26 catégories × 7 classements)
- 🌐 **Tous les projets** — fusion toutes catégories, déduplication et classement global (vue par défaut)
- ⭐ **Étoiles** — nombre réel de stargazers GitHub
- 📥 **Téléchargements** — téléchargements d'assets de releases (réels + estimation signalée)
- 🚀 **Tendance** — gain quotidien d'étoiles
- 🆕 **Nouveautés** — dépôts créés dans les 7 derniers jours avec des étoiles
- 📅 **Hebdo / 📆 Mensuel** — gains sur 7/30 jours depuis les snapshots locaux
- 🐎 **Étoiles montantes** — tri par taux de croissance, pour repérer les projets émergents

### Découvrir & filtrer
- 🔍 **Recherche globale** — nom chinois / nom original / description / tags / langage
- 🎛 **4 filtres** — langage / licence / date de mise à jour / tag
- 🚫 **Filtre anti-bruit** — 5 règles pour détecter listes awesome,-star farming, dépôts abandonnés, archivés
- 📊 **Santé** — ratio forks/stars, dernière mise à jour, nombre d'issues, statut d'archivage
- 💬 **Communauté** — watchers, réseau de forks, alternatives recommandées

### Évaluer & conserver
- 📈 **Courbe d'étoiles** — sparkline SVG intégrée (jusqu'à 90 jours de snapshots locaux)
- ⚡ **Téléchargement rapide intégré** — noyau de téléchargement ultra-rapide développé par KongAI (multi-thread, reprise, vérification d’intégrité). Priorité au paquet Windows de la Release (.exe/.msi/.zip, x64 d’abord) ; repli sur le zip source seulement si aucune release n’existe. Un clic depuis la liste ou la fiche
- 🤖 **Résumés multilingues** — qu'est-ce que c'est / pour qui / difficulté / risques
- ⚖️ **Comparaison** — métriques côte à côte
- ⭐ **Favoris à 3 niveaux** — approfondir / enregistrer / surveiller + à lire plus tard
- 🔔 **Alertes de classement** — notifications bureau + webhooks Feishu / DingTalk / Slack
- 🌙 **Mode sombre** · ⌨️ **Raccourcis** · ▦ **Vue grille** · ⬇️ **Export CSV / JSON / PNG**

### Internationalisation
Interface disponible en **chinois / anglais / coréen / japonais / français / russe**.

## Téléchargement

Récupérez l'installateur sur [Releases](https://github.com/kongshipinpai/kongai-trending/releases). **Gratuit à vie — aucune inscription, clé de licence ou liaison d'appareil.**

## Depuis les sources

```bash
git clone https://github.com/kongshipinpai/kongai-trending.git
cd kongai-trending
npm install
node server.js        # http://127.0.0.1:18788
npm start             # application Electron
npm run dist:win      # empaquetage de l'installateur
```

## Données

GitHub ne publie **pas** le nombre de téléchargements de projets. Les valeurs marquées « estimé » sont calculées à partir des étoiles / forks / âge / langage. Toutes les données restent locales, sauf les requêtes publiques GitHub.

## Feuille de route

- [x] Classement global + 26 catégories × 7 classements, 10 000 entrées chacun
- [x] Interface et résumés en six langues
- [x] API open source GitHub Trending (`change` réel jour/semaine/mois) + vrais gains via GitHub Archive + chaleur en temps réel
- [x] Nouveautés (vraie date de création) + Étoiles montantes
- [x] Téléchargeur intégré, installateur Release en priorité
- [x] Favoris / comparaison / alertes / export / webhooks
- [ ] Historique plus long et tendances plus fines
- [ ] Espaces d'équipe et classements partagés
- [ ] Installateurs pour plus de plateformes

Voir [CHANGELOG.md](CHANGELOG.md) et proposer dans [Discussions](https://github.com/kongshipinpai/kongai-trending/discussions).

## Contribuer

Issues, idées et PR bienvenus — lisez d'abord [CONTRIBUTING.md](CONTRIBUTING.md).

- 🐛 [Signaler un bug](https://github.com/kongshipinpai/kongai-trending/issues/new/choose)
- 💡 [Proposer une fonctionnalité](https://github.com/kongshipinpai/kongai-trending/discussions/categories/ideas)
- ⭐ Une Star est déjà une belle contribution.

## Licence (à lire)

Ce logiciel est **réservé à l’apprentissage et à un usage personnel. Tout usage commercial est interdit.** Toute réutilisation ou travail dérivé DOIT : (1) créditer "KongAI" et Xuzhou Kongshi Brand Development Co., Ltd. ; (2) afficher **https://kongai.kongshi.vip** bien visible comme lien cliquable ; (3) conserver les entrées « À propos » et « Soutenir » dans l’application. Voir [LICENSE](LICENSE).

> Gratuit · Usage commercial interdit · Crédit et lien officiel obligatoires

