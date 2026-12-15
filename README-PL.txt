GAZIKCLIENT 2.5.2 — FIRE-STYLE HOME + PERFORMANCE EDITION

Projekt launchera Electron + moda Fabric dla Minecraft Java 1.21.4.
Interfejs główny przebudowany na układ inspirowany Fire Client: boczne menu,
duży ekran świata z postacią, panel konta, aktualności, znajomi i dolny pasek gry.
Zachowano logowanie Microsoft/offline, zarządzanie plikami oraz Modrinth.

PAKIET WYDAJNOŚCIOWY (instalowany automatycznie)
- Sodium
- Lithium
- FerriteCore
- ImmediatelyFast
- Entity Culling
- Fabric API oraz GazikClient-Mod

Workflow pobiera najnowsze wydania zgodne z Minecraft 1.21.4 + Fabric
z oficjalnego API Modrinth, osadza pliki JAR w instalatorze i kopiuje je
do folderu mods profilu GazikClient przy uruchomieniu launchera.

WAŻNE O FPS
Nie można zagwarantować 2000 FPS. Wynik zależy od CPU, GPU, sterowników,
rozdzielczości, render distance, świata/serwera, shaderów i limitu FPS.
4 GB RAM nie jest limitem FPS; zwiększanie RAM nie musi zwiększyć wydajności.
Zacznij od 4–6 GB, wyłącz shaderpacki i ustaw render distance odpowiednio
do możliwości komputera.

BUDOWANIE EXE PRZEZ GITHUB
1. Wgraj całą zawartość ZIP do repozytorium (razem z ukrytym .github).
2. Otwórz Actions i uruchom workflow Build GazikClient for Windows.
3. Po zielonym wyniku pobierz artifact GazikClient-Windows-2.5.2.
   Zawiera GazikClient-Setup.exe oraz folder mods z kompletem JAR.

KOSMETYKI
Ten pakiet nie zawiera jeszcze działającego renderowania czapek, peleryn,
petów ani butów na modelu gracza. Nie są one udawane jako gotowa funkcja.
Do wdrożenia kosmetyków trzeba dodać osobny renderer i ustalić synchronizację
(tylko lokalnie albo widoczne dla innych użytkowników GazikClient).

UWAGA
To nie jest oficjalny produkt Mojang, Microsoft ani Modrinth.
Logowanie Microsoft wymaga posiadania Minecraft Java Edition.
Profil offline działa tylko na serwerach dopuszczających tryb offline.


ZMIANY 2.5.2
- Nowy ekran główny inspirowany układem Fire Client (bez kopiowania logo/zasobów).
- Lewa nawigacja: Graj, Moje profile, Mody, Szafka, Sklep/Modrinth, Ustawienia.
- Centralny panel świata i postaci, dolny pasek uruchamiania, prawa kolumna konta/nowości/znajomych.
- Zachowane dotychczasowe identyfikatory kontrolek i logika logowania, RAM, wersji, loadera i uruchamiania gry.
- To aktualizacja projektu źródłowego; gotowy Windows EXE trzeba zbudować przez GitHub Actions lub ZBUDUJ_EXE.bat.


WERSJA 2.5.5 — PRAWDZIWY SKIN GRACZA
- Podgląd postaci na ekranie głównym pobiera render 3D skina według nicku Minecraft.
- Dla kont Microsoft używany jest nick i UUID profilu Minecraft.
- Profile offline nie mają własnego skina Mojang; jeśli dla nicku nie ma opublikowanego skina,
  launcher pokazuje domyślnego Steve'a.
- Podgląd wymaga połączenia z internetem (mc-heads.net).
