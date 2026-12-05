# frontend

De React-app die in de browser draait: inloggen, de bibliotheek, de reekspagina's, de PDF-reader en
de statistieken. Gebouwd met Vite; de build (`dist/`) wordt in de Docker-image als `static/` door de
backend geserveerd. Alle data komt uit de REST-API van de [backend](../backend/README.md#endpoints).
Terug naar de [hoofd-README](../README.md).

## Development

```bash
npm install
npm run dev
```

Vereist de backend op `http://localhost:8000`; `vite.config.js` stuurt `/api` daarnaartoe door. Hoe je
de backend lokaal start, staat in [Ontwikkelen](../README.md#ontwikkelen).

| Script | Doel |
|---|---|
| `npm run dev` | Dev-server met hot reload |
| `npm run build` | Productie-build naar `dist/` (gebruikt door de `Dockerfile` en CI) |
| `npm run preview` | De build lokaal bekijken |

## Structuur

| Pad | Inhoud |
|---|---|
| `index.html`, `src/main.jsx` | Opstart: mount `App` in `#root` en laadt `index.css` |
| `src/App.jsx` | Providers (`ThemeProvider`, `AuthProvider`) en de routes |
| `src/pages/` | Eén component per route |
| `src/components/` | Herbruikbare onderdelen |
| `src/contexts/` | Gedeelde staat: login en thema |
| `src/index.css`, `tailwind.config.js`, `postcss.config.js` | Styling met Tailwind CSS |
| `vite.config.js` | React-plugin, `/api`-proxy, voorbundeling van `react-pdf` |

## Routes

| Pad | Pagina | Doel |
|---|---|---|
| `/login` | `Login` | Inlogformulier; wie al ingelogd is, gaat naar `/` |
| `/` | `Library` | Reeksen, zoeken, "doorgaan met lezen", upload, gebruikersmenu |
| `/series/:seriesName` | `SeriesPage` | Volumes van één reeks met zoeken, filteren, sorteren en herordenen |
| `/read/:bookId` | `Reader` | De PDF-reader |
| `/stats` | `StatsPage` | Leesstatistieken |
| `*` | | Doorverwijzing naar `/` |

Alle routes behalve `/login` zitten achter `ProtectedRoute`, die zonder ingelogde gebruiker naar
`/login` doorverwijst.

```mermaid
flowchart LR
    login["/login<br/>Login"] --> library["/<br/>Library"]
    library --> series["/series/:seriesName<br/>SeriesPage"]
    library --> reader["/read/:bookId<br/>Reader"]
    series --> reader
    library --> stats["/stats<br/>StatsPage"]
```

## Pagina's

| Bestand | Doel |
|---|---|
| `Login.jsx` | Inloggen via `AuthContext.login`, thema wisselen |
| `Library.jsx` | Overzicht per reeks (`SeriesFolderCard`), zoeken op titel of reeks, banner met het laatst gelezen boek. Bevat ook `UploadModal` (meerdere PDF's met gedeelde reeksnaam, admin), `ChangePasswordModal` en de back-updownload (admin) |
| `SeriesPage.jsx` | Volumes van een reeks; sorteren op volume, voortgang, titel of datum; filteren op niet gestart, bezig of uitgelezen; drag & drop-herordening en bulk de reeks wijzigen (admin); "uitgelezen" omschakelen |
| `Reader.jsx` | PDF via `react-pdf` met het token in de request-header; pagina- of scrollmodus, pijltoetsen en swipe, hoofdstukken, notities, zoom en filter (normaal, sepia, donker) |
| `StatsPage.jsx` | Samenvatting, staafdiagram van pagina's per dag (Recharts) en voortgang per reeks |

`Reader.jsx` slaat de pagina 1,5 seconde na de laatste wijziging op (`POST /api/progress/{id}`) en
de readervoorkeuren (`readerZoom`, `readerFilter`, `scrollMode`) na 0,8 seconde via
`AuthContext.updatePreferences`.

## Componenten

| Component | Doel | Gebruikt door |
|---|---|---|
| `AdminPanel.jsx` | Gebruikers bekijken, aanmaken en verwijderen | `Library` |
| `BookCard.jsx` | `BookCard` (cover, voortgang, uitgelezen-badge) en `EditModal` (titel, reeks, volume, coverpagina met voorbeeld) | `Library`, `SeriesPage` |
| `Cover.jsx` | `BookCover` en `useAuthedImage`: haalt de cover met het token op als blob; zonder cover een kleurverloop op basis van reeks en id | `BookCard`, `Library` |

## Contexts

| Context | Inhoud |
|---|---|
| `AuthContext.jsx` | Token in `localStorage` en als standaard `Authorization`-header van Axios; `user`, `login`, `logout`, `updatePreferences` |
| `ThemeContext.jsx` | Licht of donker via de klasse `dark` op `<html>`; keuze in `localStorage`, anders de systeeminstelling |

## Uitbreiden

- **Nieuwe pagina:** component in `src/pages/`, route in `src/App.jsx` binnen `ProtectedRoute`, en een
  link of `navigate(...)` vanuit een bestaande pagina.
- **Nieuw endpoint gebruiken:** roep het met `axios` aan; de `Authorization`-header staat al globaal
  gezet door `AuthContext`. Afbeeldingen of bestanden die een token nodig hebben, laad je zoals
  `useAuthedImage` in `Cover.jsx`.
- **Nieuwe gebruikersvoorkeur:** schrijf hem met `updatePreferences({...})`; de backend voegt hem samen
  met de bestaande voorkeuren.

## Tests

Er zijn geen frontend-tests. CI controleert alleen dat `npm run build` slaagt.

## Bekende beperkingen

- De uploadknop accepteert alleen `.pdf`. Er is geen EPUB-reader: opent iemand een EPUB die via de
  API is geüpload, dan toont `Reader` de melding dat EPUB-bestanden niet in de browser te lezen zijn.
- Het thema staat alleen in de browser, niet in het account: op een ander apparaat geldt de
  systeeminstelling of de keuze die daar is gemaakt.
- Boeken verwijderen en de gedeelde voortgang van andere gebruikers zitten wel in de API, maar niet in
  de interface.
