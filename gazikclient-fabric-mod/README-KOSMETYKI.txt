SYNCHRONIZACJA KOSMETYKÓW — ETAP INTEGRACJI

Mod pobiera publiczne profile kosmetyków graczy z API GazikClient co 30 sekund.
Adres API ustaw w CosmeticSync.setApiBase(...) na własny adres HTTPS backendu.

Ważne: ten pakiet dodaje synchronizację profili i pamięć podręczną. Nie zawiera
jeszcze finalnych modeli/rendererów 3D czapki, peleryny, peta i butów. Nie wolno
uznać kosmetyków za widoczne na modelach graczy, dopóki renderer 3D nie zostanie
dodany i przetestowany w grze.

Każdy gracz musi mieć zainstalowany GazikClient Fabric mod i połączone konto
GazikClient z nickiem Minecraft. Gracze bez moda nie zobaczą kosmetyków.
