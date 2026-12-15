# GazikClient API (starter)

Wymaga Node.js 20+. Bez zewnętrznych zależności.

## Uruchomienie lokalne
```bash
node server.js
```
Domyślnie nasłuchuje na `127.0.0.1:8787`. Dane zapisuje do `gazikclient-backend/data/db.json`.
Do publicznego użycia ustaw `HOST=127.0.0.1`, skonfiguruj reverse proxy HTTPS (np. Caddy/Nginx)
i ustaw `GAZIK_API_URL` w launcherze na adres HTTPS.

## Endpointy
- `GET /health`
- `GET /v1/catalog`
- `POST /v1/register` `{username,password,minecraftName}` (hasło min. 10 znaków)
- `POST /v1/login` `{username,password}`
- `GET /v1/me` (Bearer token)
- `PUT /v1/me/equipment` `{equipment:{hat,cape,pet,boots}}`
- `GET /v1/me/friends`
- `POST /v1/me/friends` `{minecraftName}`
- `GET /v1/player/:minecraftName` (publiczne wyposażenie)
- `GET /v1/shop/catalog`
- `POST /v1/shop/purchase` `{itemId}` (używa wirtualnych monet; brak płatności prawdziwymi pieniędzmi)

## Bezpieczeństwo / status
To starter do wdrożenia, a nie gotowa usługa publiczna. Przed wystawieniem w internecie
dodaj limitowanie prób logowania, weryfikację e-mail, politykę prywatności, backupy,
administrację/moderację, ochronę anty-CSRF dla panelu web i monitoring. Wymagany HTTPS.
Kosmetyki są publiczne tylko dla klientów z modem, który odpytuje ten serwer.
