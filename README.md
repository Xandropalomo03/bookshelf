<h1 align="center">Bookshelf</h1>

<p align="center">
  Een zelfgehoste PDF-bibliotheek en -reader in de browser.
  <br />
  Lees op laptop, gsm of tablet; je leesvoortgang wordt per gebruiker op de server bewaard en op elk apparaat hersteld.
</p>

<p align="center">
  <img src="https://github.com/Xandropalomo03/bookshelf/actions/workflows/ci.yml/badge.svg" alt="CI" />
  <img src="https://github.com/Xandropalomo03/bookshelf/actions/workflows/security.yml/badge.svg" alt="Security" />
  <img src="https://github.com/Xandropalomo03/bookshelf/actions/workflows/codeql.yml/badge.svg" alt="CodeQL" />
  <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" />
  <img src="https://img.shields.io/badge/python-3.12-blue.svg" alt="Python 3.12" />
  <img src="https://img.shields.io/badge/frontend-React%2018-61DAFB.svg" alt="React 18" />
</p>

---

## Waarom Bookshelf

Wie een verzameling PDF-boeken of -reeksen heeft, leest die meestal in een losse PDF-viewer per
apparaat. Elke viewer onthoudt zijn eigen pagina, reeksen en covers bestaan niet, en wie van toestel
wisselt, begint met zoeken waar hij gebleven was.

Bookshelf zet de bestanden op één eigen server en serveert ze via een webapp. De bibliotheek is
gegroepeerd per reeks met covers uit de PDF zelf, de reader slaat de huidige pagina per gebruiker op,
en op een ander apparaat gaat het verder op die pagina. Alles draait in één Docker-container met een
SQLite-database, zonder externe diensten.

## Functionaliteit

| Onderdeel | Wat het doet |
|---|---|
| PDF-reader | Pagina-per-pagina of doorlopend scrollen, pijltoetsen en swipe op touchscreens |
| Hoofdstukken | Inhoudsopgave in een zijbalk, opgebouwd uit de bladwijzers (outline) van de PDF |
| Zoom en nachtmodus | Zoom van 50% tot 150%; filter normaal, sepia of donker (invert). Opgeslagen per gebruiker |
| Voortgang | Huidige pagina per gebruiker per boek; "uitgelezen" automatisch bij de laatste pagina of handmatig |
| Notities | Notities per pagina, zichtbaar in een aparte zijbalk |
| Bibliotheek | Reeksen als mappen, zoeken op titel of reeks, covers gegenereerd uit een kiesbare pagina, banner "doorgaan met lezen" |
| Reekspagina | Zoeken, filteren op status, sorteren; volumes herordenen met drag & drop en de reeks van meerdere boeken tegelijk wijzigen (admin) |
| Upload | Meerdere PDF's tegelijk met een gedeelde reeksnaam (admin) |
| Statistieken | Gelezen pagina's per dag (laatste 30 dagen), leesreeks in dagen, voortgang per reeks |
| Gebruikers | Meerdere accounts met eigen voortgang en voorkeuren; de admin maakt en verwijdert accounts; iedereen kan het eigen wachtwoord wijzigen |
| Thema | Licht of donker, onthouden in de browser (`localStorage`), standaard volgens de systeeminstelling |
| Back-up | De admin downloadt een zip met database, boekbestanden en covers |

## Hoe het werkt

```mermaid
graph TB
    person(["Gebruiker<br/>Browser op laptop, gsm of tablet"])
    proxy["Traefik<br/>Reverse proxy, HTTPS"]

    subgraph systeem ["Bookshelf-container"]
        direction TB
        frontend["React-frontend<br/>Vite-build, geserveerd als statische bestanden"]
        backend["FastAPI-backend<br/>REST onder /api, JWT-authenticatie"]
        db[("SQLite<br/>Gebruikers, boeken, voortgang, notities, leeslog")]
        files[("Bestanden<br/>PDF's en gegenereerde covers")]
    end

    person -->|HTTPS| proxy
    proxy -->|poort 8000| backend
    backend -->|serveert| frontend
    frontend -->|REST + Bearer-token| backend
    backend -->|leest en schrijft| db
    backend -->|leest en schrijft| files

    classDef person fill:#08427b,color:#fff,stroke:#052e56
    classDef container fill:#438dd5,color:#fff,stroke:#2d6ca8
    classDef external fill:#7f8c8d,color:#fff,stroke:#606b6d

    class person person
    class frontend,backend,db,files container
    class proxy external
```

De `Dockerfile` bouwt in twee stappen: eerst de frontend met Node 20 (`npm run build`), daarna een
Python 3.12-image waarin die build als `static/` naast de backend staat. FastAPI serveert zowel de API
(`/api/...`, interactieve documentatie op `/api/docs`) als de single-page app; onbekende paden vallen
terug op `index.html`. PDF's worden in de browser gerenderd met PDF.js (via `react-pdf`). De backend
levert het bestand, telt pagina's, haalt hoofdstukken uit de outline en maakt covers met `pdf2image`
(Poppler). Bij de eerste start maakt de backend een admin-account aan met de gegevens uit `.env`.

## Status

Releases zijn getagd als `v1.0.0`, `v1.1.0` en `v1.2.0`; de wijzigingen staan in
[CHANGELOG.md](CHANGELOG.md). De back-upexport en de nieuwe stijl zijn na `v1.2.0` toegevoegd en
staan nog niet in de changelog.

Gepland, nog niet gebouwd:

- OPDS-catalogusfeed (voor e-reader-apps)
- Volumenummer automatisch herkennen uit de bestandsnaam bij upload
- Zoeken in de PDF-tekst
- Leesreeksen en achievements
- EPUB lezen in de browser: uitgesteld tot er een renderer zonder bekende kwetsbaarheden is

## Tech stack

| Laag | Technologie |
|---|---|
| Backend | Python 3.12, FastAPI, Uvicorn |
| Database | SQLite (WAL-modus), schema en migraties in `backend/database.py` |
| Authenticatie | JWT (PyJWT, HS256, 30 dagen geldig), wachtwoorden met bcrypt |
| PDF-verwerking | pypdf (pagina's, hoofdstukken), pdf2image + Poppler (covers) |
| Frontend | React 18, Vite 8, React Router 6, Axios |
| PDF-weergave | react-pdf (PDF.js) |
| Grafieken | Recharts |
| Styling | Tailwind CSS 3 |
| Container | Docker (multi-stage), Docker Compose met Traefik-labels |
| CI en security | GitHub Actions, ruff, npm audit, pip-audit, CodeQL, Gitleaks, Trivy, Syft (SBOM), Dependabot |

## Installeren met Docker

Vereist Docker met Docker Compose en Traefik op een extern Docker-netwerk met de naam `proxy`.
`docker-compose.yml` publiceert zelf geen poort; zonder Traefik moet je het bestand aanpassen.

```bash
git clone https://github.com/Xandropalomo03/bookshelf.git
cd bookshelf
cp .env.example .env
```

Vul `.env` in:

| Variabele | Betekenis | Standaard |
|---|---|---|
| `SECRET_KEY` | Sleutel waarmee JWT's worden ondertekend, minstens 32 tekens (`openssl rand -hex 32`) | verplicht, anders start de backend niet |
| `ADMIN_USERNAME` | Gebruikersnaam van het admin-account dat bij de eerste start wordt aangemaakt | `admin` |
| `ADMIN_PASSWORD` | Wachtwoord van dat account, minstens 8 tekens | verplicht zolang het account nog niet bestaat |

Pas het domein aan in de Traefik-label in `docker-compose.yml`
(`` Host(`books.jouwdomein.local`) ``), laat die naam in je DNS naar de server wijzen en start:

```bash
docker compose up -d --build
```

De data staat in twee Docker-volumes:

| Volume | Pad in de container | Inhoud |
|---|---|---|
| `bookshelf_db` | `/app/data` | SQLite-database en gegenereerde covers |
| `bookshelf_pdfs` | `/app/pdfs` | Geüploade boekbestanden |

`docker compose down -v` verwijdert ook deze volumes en dus alle data.

## Ontwikkelen

Backend en frontend draaien lokaal apart; de Vite-dev-server stuurt `/api` door naar
`http://localhost:8000` (zie `frontend/vite.config.js`). De backend leest `.env` niet zelf (dat doet
Docker Compose), dus zet de variabelen in je shell. De standaardpaden wijzen naar `/app/...`; buig ze
lokaal om met `DB_PATH`, `PDF_DIR` en `COVERS_DIR`. Voor covers moet Poppler geïnstalleerd zijn.

```bash
# Terminal 1: backend (vanuit backend/, de imports gaan uit van die map)
cd backend
pip install -r requirements.txt
export SECRET_KEY=... ADMIN_PASSWORD=... \
       DB_PATH=./data/bookshelf.db PDF_DIR=./data/pdfs COVERS_DIR=./data/covers
uvicorn main:app --reload --port 8000

# Terminal 2: frontend
cd frontend
npm install
npm run dev
```

Dezelfde stappen in PowerShell:

```powershell
# Terminal 1: backend
cd backend
pip install -r requirements.txt
$env:SECRET_KEY = "..."; $env:ADMIN_PASSWORD = "..."
$env:DB_PATH = "./data/bookshelf.db"; $env:PDF_DIR = "./data/pdfs"; $env:COVERS_DIR = "./data/covers"
uvicorn main:app --reload --port 8000

# Terminal 2: frontend
cd frontend
npm install
npm run dev
```

CI (`.github/workflows/ci.yml`) bouwt de frontend met `npm run build` en lint de backend met
`ruff check backend`. Er zijn geen geautomatiseerde tests.

## Documentatie

| Onderdeel | README |
|---|---|
| Backend: API, database, authenticatie, back-up | [backend/README.md](backend/README.md) |
| Frontend: pagina's, componenten, contexts | [frontend/README.md](frontend/README.md) |
| Wijzigingen per versie | [CHANGELOG.md](CHANGELOG.md) |
| Securitybeleid | [SECURITY.md](SECURITY.md) |

## Security

Bookshelf is bedoeld voor gebruik op een lokaal netwerk achter Traefik. Elke push en pull request naar
`main` doorloopt:

| Check | Tool | Workflow |
|---|---|---|
| Kwetsbare dependencies (frontend) | `npm audit --audit-level=high` | `security.yml` |
| Kwetsbare dependencies (backend) | `pip-audit` | `security.yml` |
| Gecommitte secrets | Gitleaks | `security.yml` |
| Kwetsbaarheden in de image | Trivy (CRITICAL/HIGH, laat de job falen) | `security.yml` |
| Software bill of materials | Syft, CycloneDX als build-artifact | `security.yml` |
| Statische code-analyse | CodeQL voor Python en JavaScript, daarnaast wekelijks op maandag | `codeql.yml` |

Dependabot opent wekelijks updates voor npm, pip, Docker en GitHub Actions. Beleid en melden van
kwetsbaarheden: [SECURITY.md](SECURITY.md).

## Licentie

MIT, zie [LICENSE](LICENSE).
