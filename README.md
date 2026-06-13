# 📚 Bookshelf

Een zelfgehoste, lichte PDF-reader die je persoonlijke bibliotheek beheert in de browser. Lees boeken op je laptop, gsm of tablet en je leesvoortgang wordt automatisch gesynchroniseerd tussen alle apparaten.

![License](https://img.shields.io/badge/license-MIT-blue)
![Docker](https://img.shields.io/badge/docker-ready-2496ED)
![FastAPI](https://img.shields.io/badge/backend-FastAPI-009688)
![React](https://img.shields.io/badge/frontend-React-61DAFB)

---

## ✨ Features

- **📖 PDF reader in de browser** — pagina-per-pagina of doorlopende scroll modus
- **🔖 Automatische voortgang** — je exacte pagina wordt opgeslagen en hersteld op elk apparaat
- **📱 Mobiel vriendelijk** — swipe links/rechts op gsm en tablet om pagina's om te slaan
- **🌙 Licht & donker thema** — toggle opgeslagen per gebruiker
- **📚 Bibliotheek overzicht** — boeken gegroepeerd per series met visuele covers en voortgangsbalk
- **⏩ Doorgaan met lezen** — banner bovenaan toont altijd het meest recent gelezen boek
- **📤 Multi-upload** — meerdere PDFs tegelijk uploaden met titel/series/volume per boek
- **✏️ Metadata bewerken** — titel, series en volumenummer aanpassen na upload
- **👥 Multi-user** — eigen accounts met eigen voortgang per gebruiker
- **🔐 JWT authenticatie** — tokens geldig 30 dagen, blijft ingelogd op alle apparaten
- **🛡️ Admin panel** — gebruikers aanmaken en verwijderen
- **🐳 Docker ready** — één commando om alles op te starten
- **🔀 Traefik compatible** — labels ingebouwd voor reverse proxy met HTTPS

---

## 🛠️ Tech Stack

| Laag | Technologie | Reden |
|------|------------|-------|
| **Backend** | [FastAPI](https://fastapi.tiangolo.com/) (Python) | Licht, snel, ARM-compatible |
| **Database** | SQLite | Geen extra container nodig |
| **Authenticatie** | JWT via `python-jose` + `bcrypt` | Eenvoudig en veilig |
| **PDF verwerking** | `pypdf` | Pure Python, werkt op ARM |
| **Frontend** | [React 18](https://react.dev/) + [Vite](https://vitejs.dev/) | Snel en modern |
| **PDF rendering** | [react-pdf](https://react-pdf.renderer.js.org/) (PDF.js) | Beste PDF viewer in browser |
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
│   ├── main.py              # FastAPI app + startup
│   ├── database.py          # SQLite setup & initialisatie
│   ├── auth.py              # JWT + bcrypt helpers
│   ├── requirements.txt
│   └── routers/
│       ├── auth_router.py   # /api/auth — login, /me
│       ├── books_router.py  # /api/books — CRUD + bestand serveren
│       ├── progress_router.py # /api/progress — voortgang opslaan/laden
│       └── users_router.py  # /api/users — gebruikersbeheer + voorkeuren
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Login.jsx    # Inlogpagina
│   │   │   ├── Library.jsx  # Bibliotheek + upload modal
│   │   │   └── Reader.jsx   # PDF reader
│   │   ├── components/
│   │   │   └── AdminPanel.jsx
│   │   ├── contexts/
│   │   │   ├── AuthContext.jsx   # Inlogstatus + JWT
│   │   │   └── ThemeContext.jsx  # Licht/donker thema
│   │   └── App.jsx
│   ├── package.json
│   └── vite.config.js
├── docker-compose.yml
├── Dockerfile               # Multi-stage: Node build → Python serve
├── .env.example
├── .gitignore
└── README.md
```

---

## 🚀 Installatie

### Vereisten

- [Docker](https://docs.docker.com/get-docker/) + [Docker Compose](https://docs.docker.com/compose/)
- Traefik als reverse proxy (of pas de labels aan naar jouw setup)

### 1. Repository klonen

```bash
git clone https://github.com/jouwgebruikersnaam/bookshelf.git
cd bookshelf
```

### 2. Omgevingsvariabelen instellen

```bash
cp .env.example .env
```

Bewerk `.env`:

```env
SECRET_KEY=   # genereer met: openssl rand -hex 32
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

Bij de eerste opstart wordt automatisch een admin account aangemaakt met de credentials uit je `.env`.

---

## ⚙️ Configuratie

Alle configuratie gebeurt via de `.env` file:

| Variabele | Beschrijving | Standaard |
|-----------|-------------|-----------|
| `SECRET_KEY` | JWT signing key — **verander dit!** | `dev-secret` |
| `ADMIN_USERNAME` | Gebruikersnaam van het eerste admin account | `admin` |
| `ADMIN_PASSWORD` | Wachtwoord van het eerste admin account | `changeme` |

### Traefik labels aanpassen

In `docker-compose.yml` pas je het domein aan:

```yaml
- "traefik.http.routers.books.rule=Host(`books.jouwdomein.local`)"
```

### Data persistentie

Alle data zit in Docker volumes:

| Volume | Inhoud |
|--------|--------|
| `bookshelf_db` | SQLite database (gebruikers, boeken, voortgang) |
| `bookshelf_pdfs` | Geüploade PDF bestanden |

Volumes blijven bewaard bij `docker compose up -d --build`. Enkel verwijderen met:

```bash
docker compose down -v  # ⚠️ verwijdert alle data!
```

---

## 📖 Gebruik

### Boeken uploaden

1. Log in als admin
2. Klik op **+ Upload** in de navigatiebalk
3. Sleep één of meerdere PDFs naar het uploadvenster
4. Vul de series naam in (wordt op alle boeken toegepast)
5. Geef elk boek een titel en volumenummer
6. Klik **Uploaden**

### Lezen

- Klik op een boek in de bibliotheek
- **Pagina modus**: klik links/rechts op het scherm, gebruik pijltoetsen, of swipe op mobiel
- **Scroll modus**: klik op 📄 Pagina's → 📜 Scroll om te wisselen
- Voortgang wordt automatisch opgeslagen na elke pagina
- De **Doorgaan met lezen** banner brengt je direct terug naar je laatste pagina

### Gebruikers beheren

1. Klik op je avatar rechtsboven
2. Kies **👥 Gebruikers beheren**
3. Maak accounts aan voor andere gebruikers (bv. familieleden)

---

## 🗺️ Roadmap

- [ ] Auto-detect volumenummer uit bestandsnaam bij upload
- [ ] Boekomslagen genereren uit eerste PDF pagina
- [ ] Zoeken binnen een boek
- [ ] Leesstatistieken (pagina's per dag)
- [ ] Wachtwoord wijzigen voor gebruikers
- [ ] OPDS catalogus feed

---

## 📄 Licentie

MIT — zie [LICENSE](LICENSE)