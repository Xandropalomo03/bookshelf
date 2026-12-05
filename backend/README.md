# backend

De FastAPI-applicatie: alle REST-endpoints onder `/api`, de SQLite-database, authenticatie met JWT en
de verwerking van PDF's (pagina's tellen, hoofdstukken, covers). In de Docker-image serveert dezelfde
app ook de gebouwde frontend uit `static/`. Terug naar de [hoofd-README](../README.md); de
tegenhanger in de browser staat in [frontend/README.md](../frontend/README.md).

## Bestanden

| Bestand | Inhoud | Gebruikt door |
|---|---|---|
| `main.py` | Maakt de app, koppelt de routers, maakt bij de start het admin-account aan, serveert de frontend | `uvicorn main:app` (zie `Dockerfile`) |
| `database.py` | `get_db()` en `init_db()`: verbinding, schema en kolom-migraties | `main.py`, alle routers |
| `auth.py` | Wachtwoorden hashen en controleren (bcrypt), JWT maken en decoderen | `main.py`, `auth_router.py`, `users_router.py` |
| `requirements.txt` | Vastgepinde Python-dependencies | `Dockerfile`, CI, Dependabot |
| `routers/` | Eén bestand per API-onderdeel, zie [Endpoints](#endpoints) | `main.py` |

De imports zijn relatief aan deze map (`from database import ...`), dus de app start vanuit `backend/`
(lokaal) of `/app` (in de container).

## Configuratie

| Variabele | Gelezen in | Standaard | Doel |
|---|---|---|---|
| `SECRET_KEY` | `auth.py` | geen | Ondertekent JWT's. Ontbreekt hij of is hij korter dan 32 tekens, dan stopt de import met een fout |
| `ADMIN_USERNAME` | `main.py` | `admin` | Naam van het admin-account dat bij de start wordt aangemaakt als het nog niet bestaat |
| `ADMIN_PASSWORD` | `main.py` | geen | Wachtwoord voor dat account; minstens 8 tekens, alleen nodig zolang het account niet bestaat |
| `DB_PATH` | `database.py` | `/app/data/bookshelf.db` | Pad van de SQLite-database |
| `PDF_DIR` | `books_router.py`, `backup_router.py` | `/app/pdfs` | Map met de geüploade boekbestanden |
| `COVERS_DIR` | `books_router.py`, `backup_router.py` | `/app/data/covers` | Map met gegenereerde covers |

## Opstart en statische bestanden

`main.py` registreert zeven routers en roept bij `startup` eerst `init_db()` aan. Bestaat er nog geen
gebruiker met `ADMIN_USERNAME`, dan wordt die als admin aangemaakt.

Als de map `static/` bestaat (alleen in de Docker-image), wordt `/assets` als `StaticFiles` gemount en
vangt een catch-all-route de overige paden op: een bestaand bestand binnen `static/` wordt geleverd,
al het andere krijgt `index.html` zodat React Router de route afhandelt. Het pad wordt eerst met
`realpath` opgelost en moet binnen `static/` liggen; zo blokkeert de route path traversal naar
bijvoorbeeld de database.

## Database

`init_db()` maakt de tabellen aan met `CREATE TABLE IF NOT EXISTS` en voegt daarna ontbrekende
kolommen toe met `ALTER TABLE` (`add_col`). Zo kan een oudere database zonder aparte migratietool
mee. Elke verbinding uit `get_db()` draait in WAL-modus en zet `PRAGMA foreign_keys=ON`, zodat
`ON DELETE CASCADE` werkt: wie een gebruiker of boek verwijdert, verwijdert ook de bijbehorende
voortgang, notities en leeslog.

```mermaid
erDiagram
    users ||--o{ progress : heeft
    users ||--o{ reading_log : heeft
    users ||--o{ notes : schrijft
    books ||--o{ progress : "voortgang van"
    books ||--o{ reading_log : "gelezen in"
    books ||--o{ notes : "bij"

    users {
        int id PK
        text username
        text password_hash
        int is_admin
        text preferences "JSON"
    }
    books {
        int id PK
        text title
        text series
        int volume
        int sort_order
        text file_type "pdf of epub"
        text filename "uniek"
        int total_pages
        int cover_page
    }
    progress {
        int user_id PK
        int book_id PK
        int current_page
        int total_pages
        int finished
        text epub_cfi
        timestamp last_read
    }
    reading_log {
        int user_id
        int book_id
        text date
        int pages_read
    }
    notes {
        int id PK
        int user_id
        int book_id
        int page
        text text
    }
```

`preferences` is een JSON-object per gebruiker; de frontend bewaart er onder meer zoom, filter en
scrollmodus van de reader in. `reading_log` houdt per gebruiker, boek en dag het aantal vooruit
gelezen pagina's bij en is de bron voor de statistieken.

## Authenticatie

`POST /api/auth/login` verwacht een OAuth2-formulier (`username`, `password`) en geeft een JWT terug
met `sub` (gebruikers-id), `username` en `is_admin`, 30 dagen geldig, ondertekend met HS256.
Alle andere endpoints gebruiken `get_current_user` uit `routers/auth_router.py`: die leest het
Bearer-token, decodeert het en laadt de gebruiker opnieuw uit de database. Een admin-check gebeurt
per endpoint op `current_user["is_admin"]`.

## Endpoints

Alle paden staan onder `/api`; elk endpoint behalve `login` vereist een geldig token. FastAPI toont
de volledige, interactieve lijst op `/api/docs`.

| Router | Prefix | Endpoints | Admin |
|---|---|---|---|
| `auth_router.py` | `/auth` | `POST /login`, `GET /me` | nee |
| `books_router.py` | `/books` | `GET ""` (lijst met eigen voortgang), `GET /{id}`, `GET /{id}/file`, `GET /{id}/cover?page=`, `GET /{id}/chapters` | nee |
| | | `POST /upload`, `PUT /{id}`, `PUT /reorder`, `PUT /bulk`, `DELETE /{id}` | ja |
| `progress_router.py` | `/progress` | `GET ""`, `GET /{book_id}`, `POST /{book_id}`, `PUT /{book_id}/finish`, `GET /{book_id}/shared` | nee |
| `notes_router.py` | `/notes` | `GET /{book_id}`, `POST /{book_id}`, `DELETE /{note_id}` (eigen notitie of admin) | nee |
| `users_router.py` | `/users` | `PUT /me/password`, `PUT /me/preferences` | nee |
| | | `GET ""`, `POST ""`, `DELETE /{user_id}` | ja |
| `stats_router.py` | `/stats` | `GET /summary`, `GET /daily?days=30`, `GET /per-series` | nee |
| `backup_router.py` | `/backup` | `GET /export` | ja |

### books_router.py

| Functie | Doel |
|---|---|
| `upload_book` | Weigert een bestandsnaam die al bestaat (400) vóór er iets wordt weggeschreven, slaat het bestand op als `<reeks>_volNNN.pdf` (of `.epub`), telt pagina's met pypdf en maakt een cover van pagina 1 |
| `get_cover` | Levert `<id>_<pagina>.jpg` uit `COVERS_DIR` en genereert die bij de eerste aanvraag met pdf2image |
| `get_chapters` | Zet de outline van de PDF om naar een lijst `{title, page, level}` |
| `reorder_books`, `bulk_update` | Zetten `sort_order` volgens een lijst id's, of de reeks van meerdere boeken tegelijk |
| `delete_book` | Verwijdert bestand, covers, voortgang, notities en het boek |

De lijst sorteert op reeks, dan op `sort_order` als die gezet is, anders op volumenummer.

### progress_router.py

`POST /{book_id}` schrijft de huidige pagina weg. Bereikt die de laatste pagina, dan wordt het boek als
uitgelezen gemarkeerd. Gaat de pagina vooruit ten opzichte van de vorige opslag, dan wordt het verschil
opgeteld in `reading_log` voor vandaag. `PUT /{book_id}/finish` schakelt "uitgelezen" om.
`GET /{book_id}/shared` geeft de voortgang van de andere gebruikers in hetzelfde boek.

### stats_router.py

`summary` telt gestarte en uitgelezen boeken, gelezen pagina's (totaal, vandaag en de laatste zeven dagen) en de huidige
leesreeks: het aantal opeenvolgende dagen met gelezen pagina's in `reading_log`, terugtellend vanaf vandaag (of gisteren als er vandaag nog niets gelezen is). `daily` geeft pagina's per
dag over de laatste `days` dagen, `per-series` de voortgang per reeks.

### backup_router.py

`GET /export` schrijft een zip naar de tijdelijke map van het systeem en stuurt die terug als
`bookshelf_backup_<datum>_<tijd>.zip`, met `data/bookshelf.db` (plus `-wal`/`-shm` als die bestaan),
`pdfs/` en `covers/`. Na het versturen verwijdert een `BackgroundTask` de zip weer.

## Uitbreiden

- **Nieuw endpoint:** voeg het toe aan de passende router, met `current_user=Depends(get_current_user)`
  en een `is_admin`-check als het een beheeractie is.
- **Nieuwe router:** maak `routers/<naam>_router.py` met `router = APIRouter()`, importeer hem in
  `main.py` en registreer hem met `app.include_router(..., prefix="/api/<naam>")`.
- **Nieuwe kolom:** zet hem in de `CREATE TABLE` en voeg een `add_col(...)`-regel toe in
  `init_db()`, zodat bestaande databases hem ook krijgen.
- **Nieuwe dependency:** pin de versie in `requirements.txt`; `pip-audit` in CI controleert die lijst.

## Tests

Er zijn geen tests in de repo. CI controleert de backend alleen met `ruff check backend`.

## Bekende beperkingen

- Rijen die vóór het aanzetten van `PRAGMA foreign_keys` al naar een verwijderde gebruiker of een
  verwijderd boek wezen, blijven in de database staan; `init_db()` ruimt ze niet op. Ze zijn
  onzichtbaar in de interface, maar oude leeslog-regels tellen nog mee in het totaal aantal gelezen
  pagina's van de statistieken.
- EPUB-bestanden worden via de API geaccepteerd en opgeslagen, maar krijgen geen paginatelling, geen
  cover en geen hoofdstukken, en er is geen EPUB-reader meer in de frontend.
- `DELETE /books/{id}` en `GET /progress/{book_id}/shared` worden door de frontend niet aangeroepen; boeken verwijderen en gedeelde voortgang bekijken kan alleen via de API.
- Er is geen rate limiting op `POST /auth/login`.
