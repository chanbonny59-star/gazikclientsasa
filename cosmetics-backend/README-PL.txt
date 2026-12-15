GAZIKCLIENT COSMETICS API — PAKIET DO WDROŻENIA

Przygotowane:
- backend kont GazikClient, katalog kosmetyków i zapisywanie wyposażenia;
- łączenie konta GazikClient z nickiem Minecraft;
- publiczny odczyt wyposażenia gracza po nicku Minecraft;
- render.yaml dla wdrożenia na Render;
- trwały dysk na bazę JSON i automatycznie generowany sekret.

WAŻNE: to pakiet gotowy do wdrożenia, a nie już działający publiczny hosting.
Nie mogę założyć zewnętrznego konta ani zaakceptować regulaminu w Twoim imieniu.
Po wdrożeniu Render poda publiczny adres HTTPS.

WDROŻENIE:
1. Wgraj zawartość tego folderu do nowego repozytorium GitHub.
2. Zaloguj się do Render i wybierz New -> Blueprint.
3. Połącz repozytorium zawierające render.yaml i zatwierdź wdrożenie.
4. Render utworzy usługę, trwały dysk i wygeneruje GAZIK_SECRET.
5. Skopiuj adres HTTPS usługi i sprawdź go z końcówką /health.

API:
GET    /health
POST   /v1/register              {"username":"Gazik123","password":"min.10znakow"}
POST   /v1/login                 {"username":"Gazik123","password":"..."}
GET    /v1/cosmetics
GET    /v1/me                    Bearer token
PUT    /v1/me/equipped           Bearer token, {"equipped":{"hat":"hat_classic"}}
PUT    /v1/me/link-minecraft     Bearer token, {"minecraftUsername":"NickMinecraft"}
GET    /v1/player/NickMinecraft

BEZPIECZEŃSTWO:
- GAZIK_SECRET jest generowany automatycznie przez Render; nie publikuj go.
- Hasła kont GazikClient są haszowane scrypt.
- Nigdy nie podawaj hasła Microsoft ani tokenu Microsoft.
- Nick Minecraft musi być połączony z kontem GazikClient. Ten starter nie potwierdza
  jeszcze własności nicku przez Microsoft, więc trzeba później dodać weryfikację.
- Render może naliczać opłaty za usługę i trwały dysk. Sprawdź cennik przed
  zatwierdzeniem; nie podawaj danych płatniczych w rozmowie.

WAŻNE DLA WYŚWIETLANIA W GRZE:
Backend przechowuje i udostępnia wybór kosmetyków. Obecny mod synchronizuje profile,
ale nie ma jeszcze kompletnych rendererów 3D czapki, peleryny, peta i butów.
Samo wdrożenie API nie spowoduje więc jeszcze pojawienia się modeli na postaciach.
Po wdrożeniu trzeba podpiąć adres HTTPS do moda, dodać renderery Fabric i zbudować
nowy JAR klienta. Każdy gracz musi mieć ten mod.
