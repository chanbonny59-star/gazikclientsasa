package pl.gazikclient;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.nio.file.Files;
import java.nio.file.Path;
import net.fabricmc.loader.api.FabricLoader;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.network.PlayerListEntry;

/** Lightweight public profile sync. Rendering is provided by the in-game cosmetic renderer. */
public final class CosmeticSync {
    private static final HttpClient HTTP = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
    private static final Map<String, JsonObject> CACHE = new ConcurrentHashMap<>();
    private static final Map<String, Long> LAST_REQUEST = new ConcurrentHashMap<>();
    private static String apiBase = "http://127.0.0.1:18787";
    private static long lastConfigRead = 0L;

    private static void refreshApiBase() {
        long now = System.currentTimeMillis();
        if (now - lastConfigRead < 10_000) return;
        lastConfigRead = now;
        try {
            Path config = FabricLoader.getInstance().getConfigDir().resolve("gazikclient-api.txt");
            if (Files.exists(config)) {
                String value = Files.readString(config).trim();
                if (value.startsWith("https://") || value.startsWith("http://127.0.0.1") || value.startsWith("http://localhost")) {
                    apiBase = value.replaceAll("/+$", "");
                }
            }
        } catch (Exception ignored) { }
    }
    private CosmeticSync() {}

    public static void setApiBase(String base) {
        if (base != null && base.startsWith("https://")) apiBase = base.replaceAll("/+$", "");
    }
    public static JsonObject get(String minecraftName) { return CACHE.get(minecraftName.toLowerCase()); }

    public static void tick(MinecraftClient client) {
        refreshApiBase();
        if (client == null || client.getNetworkHandler() == null || client.player == null) return;
        long now = System.currentTimeMillis();
        for (PlayerListEntry entry : client.getNetworkHandler().getPlayerList()) {
            String name = entry.getProfile().getName();
            String key = name.toLowerCase();
            long last = LAST_REQUEST.getOrDefault(key, 0L);
            if (now - last < 30_000) continue;
            LAST_REQUEST.put(key, now);
            HttpRequest request = HttpRequest.newBuilder(URI.create(apiBase + "/v1/player/" + name))
                .timeout(Duration.ofSeconds(5)).GET().build();
            HTTP.sendAsync(request, HttpResponse.BodyHandlers.ofString()).thenAccept(response -> {
                if (response.statusCode() == 200) {
                    try {
                        JsonObject root = JsonParser.parseString(response.body()).getAsJsonObject();
                        CACHE.put(key, root.getAsJsonObject("player"));
                    } catch (Exception ignored) { }
                }
            }).exceptionally(error -> null);
        }
    }
}
