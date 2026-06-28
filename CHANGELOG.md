# Changelog

Alle belangrijke wijzigingen worden hier bijgehouden.
Formaat gebaseerd op [Keep a Changelog](https://keepachangelog.com/nl/1.0.0/).

---

## [1.2.0] - 2026-06-28

### Toegevoegd
- Hoofdstuk navigatie — inhoudsopgave sidebar in de reader (op basis van PDF bookmarks)
- Leesvoortgang per hoofdstuk zichtbaar in de reader topbalk
- Zoom slider in reader (50%–150%), voorkeur opgeslagen per gebruiker
- Nachtmodus filters in reader: normaal, sepia en donker (invert), opgeslagen per gebruiker
- Notities systeem — notities toevoegen per pagina, zichtbaar in aparte sidebar
- "Uitgelezen" markering per boek, handmatig of automatisch bij laatste pagina
- Sorteer- en filteropties in series pagina (volume, voortgang, titel, datum)
- Zoekbalk binnen een series
- Drag & drop herordenen van volumes binnen een series (admin)
- Bulk serie wijzigen — meerdere boeken tegelijk van series veranderen (admin)
- Gedeelde voortgang — zie waar andere gebruikers zijn in hetzelfde boek
- Wachtwoord wijzigen voor alle gebruikers (eigen account)
- EPUB bestandsondersteuning toegevoegd aan upload (backend)

### Gewijzigd
- Series pagina toont statistieken: aantal volumes, bezig, uitgelezen
- BookCard toont "Uitgelezen" badge met groene kleur
- Voortgangsbalk wordt groen bij uitgelezen boeken
- sort_order veld toegevoegd voor onafhankelijke weergavevolgorde

### Verwijderd
- EPUB browser-reader verwijderd — epubjs heeft geen versie zonder kritieke
  CVEs in de xmldom-dependency. EPUB-bestanden kunnen nog steeds geüpload
  worden maar hebben geen ingebouwde reader. Alternatief: Calibre-web als
  aparte Docker container, of een native e-reader app (Moon+, Apple Books).

---

## [1.1.0] - 2026-06-17

### Toegevoegd
- Series folder view — bibliotheek toont reeksen als mappen, klikken opent alle volumes
- PDF cover generatie via pdf2image (eerste pagina als boekomslag)
- Customiseerbare cover pagina per boek via bewerk modal (met live preview)
- Leesstatistieken pagina: dagelijkse grafiek, leesreeks (streak), voortgang per reeks
- Multi-PDF upload met gedeelde serienaam en voortgang per bestand
- Metadata bewerken na upload (titel, series, volumenummer, cover pagina)
- Navigatieknop naar statistieken (📊) in bibliotheek navbar

### Security
- SecDevOps pipeline ingevoerd: SCA (npm audit + pip-audit), SAST (CodeQL),
  secret scanning (gitleaks), container scan (Trivy), SBOM generatie
- Dependabot wekelijkse dependency updates voor npm, pip, docker en github-actions
- Gemigreerd van python-jose naar PyJWT (actief onderhouden, geen pyasn1 dependency)
- FastAPI 0.116 → 0.138.1 (trekt starlette 1.3.1 mee, alle starlette CVEs gefixed)
- Vite 5.x → 8.x + @vitejs/plugin-react 4.x → 5.x (esbuild CVE gefixed)
- python-multipart 0.0.12 → 0.0.31 (meerdere DoS en path traversal CVEs gefixed)
- pypdf 4.3.1 → 6.13+ (28 CVEs gefixed, minimum pin zodat pip altijd laatste pakt)
- Branch protection op main: alle security checks verplicht voor merge

---

## [1.0.0] - 2026-06-13

### Toegevoegd
- PDF reader in de browser met pagina-per-pagina en scroll modus
- Automatische voortgang synchronisatie per gebruiker per boek
- Bibliotheek overzicht gegroepeerd per series
- Visuele boekomslag covers met voortgangsbalk
- "Doorgaan met lezen" banner met laatste leespositie
- Multi-PDF upload met gedeelde serienaam en voortgang per bestand
- Metadata bewerken na upload (titel, series, volumenummer)
- Licht en donker thema met voorkeur opgeslagen per gebruiker
- Swipe-navigatie voor mobiel en tablet
- Multi-user ondersteuning met eigen voortgang per account
- JWT authenticatie met 30 dagen geldigheid
- Admin panel voor gebruikersbeheer
- Docker Compose setup met Traefik labels
- SQLite database zonder extra container