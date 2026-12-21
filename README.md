# Veille Cyclisme

Site de veille cyclisme : actualités (World Tour, ProTeams, amateurs, féminin) et résultats de la saison, mis à jour automatiquement.

**Sources** : DirectVelo, Cyclingnews, inrng, VeloNews, Sports.fr, Google Actualités (presse française), Wikipédia (résultats). Liens vers les classements UCI et ProCyclingStats.

## Lancer le site
Il faut [Node.js](https://nodejs.org) 18 ou plus. Aucune dépendance à installer.

```bash
node server.js
```

Puis ouvrir http://localhost:3000

Un petit serveur est nécessaire : il récupère les flux des sites, ce que le navigateur ne peut pas faire seul.
Sur Mac, un double-clic sur `lancer.command` fait la même chose.
