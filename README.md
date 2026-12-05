# 📚 Bookshelf

Een zelfgehoste, lichte PDF-reader die je persoonlijke bibliotheek beheert in de browser. Lees boeken op je laptop, gsm of tablet — je leesvoortgang wordt automatisch gesynchroniseerd tussen alle apparaten.

![License](https://img.shields.io/badge/license-MIT-blue)
![Docker](https://img.shields.io/badge/docker-ready-2496ED)
![FastAPI](https://img.shields.io/badge/backend-FastAPI-009688)
![React](https://img.shields.io/badge/frontend-React-61DAFB)
![Security](https://img.shields.io/badge/security-SecDevOps-brightgreen)

---

## ✨ Features

### Leeservaring
- **📖 PDF reader** — pagina-per-pagina of doorlopende scroll modus
- **📑 Hoofdstuk navigatie** — inhoudsopgave sidebar op basis van PDF bookmarks
- **🔍 Zoom** — 50% tot 150%, voorkeur opgeslagen per gebruiker
- **🌙 Nachtmodus** — normaal, sepia of volledig donker (invert), opgeslagen per gebruiker
- **🔖 Automatische voortgang** — exacte pagina opgeslagen en hersteld op elk apparaat
- **📱 Mobiel vriendelijk** — swipe links/rechts op gsm en tablet
- **📝 Notities** — notities toevoegen per pagina, bekijken in aparte sidebar

### Bibliotheek
- **📚 Series-folders** — bibliotheek gegroepeerd per reeks, klikken toont alle volumes
- **🖼️ Echte covers** — eerste PDF-pagina als boekomslag, pagina aanpasbaar per boek
- **⏩ Doorgaan met lezen** — banner toont altijd het meest recent gelezen boek
- **✅ Uitgelezen markering** — handmatig of automatisch bij laatste pagina
- **🔎 Zoeken en filteren** — binnen een reeks filteren op status, sorteren op volume/voortgang/titel
- **↕️ Drag & drop** — volumes herordenen binnen een reeks (admin)
- **📤 Multi-upload** — meerdere PDFs tegelijk met gedeelde serienaam

### Gebruikers & beheer
- **👥 Multi-user** — eigen accounts met eigen voortgang, notities en voorkeuren
- **👁️ Gedeelde voortgang** — optioneel zien waar anderen zijn in hetzelfde boek
- **🔐 JWT authenticatie** — tokens 30 dagen geldig, blijft ingelogd op alle apparaten
- **🔑 Wachtwoord wijzigen** — elke gebruiker kan eigen wachtwoord aanpassen
- **🛡️ Admin panel** — gebruikers aanmaken, verwijderen, bulk serie wijzigen
- **🌙 Thema per gebruiker** — licht of donker, opgeslagen in account

### Technisch & beveiliging
- **🐳 Docker ready** — één commando om alles op te starten
- **🔀 Traefik compatible** — labels voor reverse proxy met HTTPS
- **🔒 SecDevOps pipeline** — wekelijkse scans op CVEs, secrets en container vulnerabilities
- **📦 SBOM** — automatische software ingrediëntenlijst bij elke build

---

## 🛠️ Tech Stack

| Laag | Technologie | Reden |
|------|------------|-------|
| **Backend** | [FastAPI 0.138](https://fastapi.tiangolo.com/) (Python) | Licht, snel, ARM-compatible |
| **Database** | SQLite | Geen extra container nodig |
| **Authenticatie** | JWT via `PyJWT` + `bcrypt` | Actief onderhouden, veilig |
| **PDF verwerking** | `pypdf` + `pdf2image` | Pure Python, werkt op ARM |
| **Frontend** | [React 18](https://react.dev/) + [Vite 8](https://vitejs.dev/) | Snel en modern |
| **PDF rendering** | [react-pdf](https://react-pdf.renderer.js.org/) (PDF.js) | Beste PDF viewer in browser |
| **Grafieken** | [Recharts](https://recharts.org/) | Leesstatistieken |
| **Styling** | [Tailwind CSS v3](https://tailwindcss.com/) | Utility-first, compact |
| **Routing** | React Router v6 | SPA navigatie |
| **HTTP client** | Axios | Request interceptors voor auth |
| **Container** | Docker + Docker Compose | Reproduceerbaar, isolatie |
| **Reverse proxy** | Traefik | HTTPS, DNS routing |

---

## 📁 Project structuur

```
bookshelf/
├── backend/
│   ├── main.py                # FastAPI app + startup
│   ├── database.py            # SQLite setup & migraties
│   ├── auth.py                # JWT + bcrypt helpers
│   ├── requirements.txt
│   └── routers/
│       ├── auth_router.py     # /api/auth
│       ├── books_router.py    # /api/books — CRUD, cover, chapters, reorder
│       ├── progress_router.py # /api/progress — voortgang, finished, shared
│       ├── notes_router.py    # /api/notes — pagina-notities
│       ├── users_router.py    # /api/users — beheer, wachtwoord, voorkeuren
│       └── stats_router.py    # /api/stats — leesstatistieken
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Login.jsx      # Inlogpagina
│   │   │   ├── Library.jsx    # Bibliotheek + upload + wachtwoord modal
│   │   │   ├── SeriesPage.jsx # Series volumes + sort/filter/drag&drop
│   │   │   ├── StatsPage.jsx  # Leesstatistieken
│   │   │   └── Reader.jsx     # PDF reader + chapters + notes + zoom + filter
│   │   ├── components/
│   │   │   ├── AdminPanel.jsx # Gebruikersbeheer modal
│   │   │   ├── BookCard.jsx   # Boekkaart + bewerk modal
│   │   │   └── Cover.jsx      # Cover afbeelding + kleur fallback
│   │   ├── contexts/
│   │   │   ├── AuthContext.jsx    # Inlogstatus + JWT + voorkeuren
│   │   │   └── ThemeContext.jsx   # Licht/donker thema
│   │   └── App.jsx
│   ├── package.json
│   └── vite.config.js
├── .github/
│   ├── dependabot.yml         # Wekelijkse dependency updates
│   └── workflows/
│       ├── ci.yml             # Build + lint bij elke push
│       ├── security.yml       # SCA, secret scan, container scan, SBOM
│       └── codeql.yml         # SAST analyse Python + JavaScript
├── docker-compose.yml
├── Dockerfile                 # Multi-stage: Node build → Python serve
├── .env.example
├── .gitignore
├── SECURITY.md
├── CHANGELOG.md
└── README.md
```

---

## 🚀 Installatie

### Vereisten

- [Docker](https://docs.docker.com/get-docker/) + [Docker Compose](https://docs.docker.com/compose/)
- Traefik als reverse proxy (of pas de labels aan naar jouw setup)

### 1. Repository klonen

```bash
git clone https://github.com/Xandropalomo03/bookshelf.git
cd bookshelf
```

### 2. Omgevingsvariabelen instellen

```bash
cp .env.example .env
```

Bewerk `.env`:

```env
# Genereer een veilige key met: openssl rand -hex 32
SECRET_KEY=vervang-dit-met-een-willekeurige-string
ADMIN_USERNAME=jouw-gebruikersnaam
ADMIN_PASSWORD=jouw-wachtwoord
```

### 3. DNS record toevoegen

Voeg in je DNS beheer (bv. AdGuard Home) een A-record toe:

```
books.jouwdomein.local  →  IP van je server
```

### 4. Opstarten

```bash
docker compose up -d --build
```

De app is bereikbaar op `https://books.jouwdomein.local`.  
Bij de eerste opstart wordt automatisch een admin account aangemaakt met de credentials uit `.env`.

---

## ⚙️ Configuratie

| Variabele | Beschrijving | Standaard |
|-----------|-------------|-----------|
| `SECRET_KEY` | JWT signing key, min. 32 tekens (`openssl rand -hex 32`) | verplicht |
| `ADMIN_USERNAME` | Gebruikersnaam van het eerste admin account | `admin` |
| `ADMIN_PASSWORD` | Wachtwoord van het eerste admin account, min. 8 tekens | verplicht |

### Traefik domein aanpassen

```yaml
# docker-compose.yml
- "traefik.http.routers.books.rule=Host(`books.jouwdomein.local`)"
```

### Data persistentie

| Docker volume | Inhoud |
|---------------|--------|
| `bookshelf_db` | SQLite database (gebruikers, boeken, voortgang, notities) |
| `bookshelf_pdfs` | Geüploade PDF bestanden |

```bash
# Volumes verwijderen (⚠️ wist alle data)
docker compose down -v
```

---

## 📖 Gebruik

### Boeken uploaden

1. Log in als admin
2. Klik op **+ Upload** in de navigatiebalk
3. Sleep één of meerdere PDFs naar het uploadvenster
4. Vul de serienaam in bovenaan (wordt op alle geselecteerde boeken toegepast)
5. Geef elk boek een titel en volumenummer
6. Klik **Uploaden** — covers worden automatisch gegenereerd

### Lezen

- Klik op een reeks → selecteer een volume → lees
- **Pagina modus**: klik links/rechts, gebruik pijltoetsen, of swipe op mobiel/tablet
- **Scroll modus**: toggle via 📜-knop in de reader
- **Zoom**: pas aan via ⚙️ → zoom slider (50%–150%)
- **Nachtmodus**: kies sepia of donker via ⚙️ in de reader
- **Hoofdstukken**: klik 📑 om de inhoudsopgave te openen (als PDF bookmarks heeft)
- **Notities**: klik 📝 om notities toe te voegen aan de huidige pagina
- Voortgang wordt automatisch opgeslagen — hervat op elk apparaat

### Beheer (admin)

- **Gebruikers**: avatar rechtsboven → 👥 Gebruikers beheren
- **Cover aanpassen**: hover op boek → ✎ → voer pagina nr. in bij "Cover pagina"
- **Herordenen**: sleep volumes in de series pagina om de volgorde te wijzigen
- **Bulk bewerken**: klik "Selecteren" → selecteer boeken → "Bulk bewerken"
- **Uitgelezen**: hover op boek → klik ✓ om handmatig te markeren

---

## 🔒 Security

Bookshelf gebruikt een geautomatiseerde SecDevOps pipeline die bij elke push draait:

| Check | Tool | Wat |
|-------|------|-----|
| SCA frontend | `npm audit` | CVEs in JavaScript dependencies |
| SCA backend | `pip-audit` | CVEs in Python dependencies |
| SAST | CodeQL | Beveiligingspatronen in broncode |
| Secret scanning | Gitleaks | Gecommitte API keys of wachtwoorden |
| Container scan | Trivy | CVEs in Docker image en OS packages |
| SBOM | Syft (CycloneDX) | Volledige ingrediëntenlijst van elke build |
| Dependency updates | Dependabot | Wekelijkse PR's voor verouderde packages |

Zie [SECURITY.md](SECURITY.md) voor het volledige beleid.

---

## 🗺️ Roadmap

- [ ] OPDS catalogus feed (voor compatibiliteit met e-reader apps)
- [ ] Auto-detect volumenummer uit bestandsnaam bij upload
- [ ] Zoeken binnen PDF-tekst
- [ ] Leesstreaks en achievements
- [ ] EPUB ondersteuning — uitgesteld, wacht op stabiele browser-renderer zonder CVEs

---

## 📄 Licentie

MIT — zie [LICENSE](LICENSE)