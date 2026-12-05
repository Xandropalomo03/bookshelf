# Security Policy

Bookshelf is een persoonlijk, zelfgehost project, enkel bereikbaar via het lokale netwerk (Traefik + een lokaal domein), zonder publieke internet-blootstelling.

## Geautomatiseerde controles (SecDevOps pipeline)

Elke push en pull request naar `main` doorloopt:

| Check | Tool | Wat |
|-------|------|-----|
| SCA (frontend) | `npm audit` | Bekende CVE's in JS dependencies |
| SCA (backend) | `pip-audit` | Bekende CVE's in Python dependencies |
| SAST | CodeQL | Patronen zoals SQL-injectie, XSS in broncode |
| Secret scanning | Gitleaks | Per ongeluk gecommitte API keys/wachtwoorden |
| Container scanning | Trivy | CVE's in de Docker base image en OS-packages |
| SBOM | Syft (CycloneDX) | Volledige ingrediëntenlijst van elke build |
| Dependency updates | Dependabot | Wekelijkse PR's voor verouderde packages |

Een kritieke/hoge kwetsbaarheid laat de pipeline falen (build wordt geblokkeerd) — security wordt dus voor de merge naar `main` afgedwongen, niet achteraf.

## Kwetsbaarheid melden

Privéproject — meld via GitHub Issues of rechtstreeks aan de eigenaar.