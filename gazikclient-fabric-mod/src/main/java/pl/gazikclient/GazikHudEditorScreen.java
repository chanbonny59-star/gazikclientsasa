package pl.gazikclient;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.text.Text;

/**
 * In-game GazikClient overlay. Right Shift opens this compact dashboard.
 * HUD widgets can be dragged immediately while the dashboard is open;
 * there is no separate "edit HUD" mode.
 */
public class GazikHudEditorScreen extends Screen {
    private enum Page { HOME, HUD, TEXT, TAB, FRIENDS }
    private Page page = Page.HOME;
    private String drag = null;
    private int dragOffsetX, dragOffsetY;
    private int panelX, panelY, panelW = 380, panelH = 210;

    public GazikHudEditorScreen() {
        super(Text.literal("GazikClient"));
    }

    @Override
    protected void init() {
        clearChildren();
        panelW = Math.min(420, Math.max(320, width - 32));
        panelH = page == Page.HUD ? 270 : page == Page.HOME ? 210 : 230;
        panelX = (width - panelW) / 2;
        panelY = (height - panelH) / 2;
        int cx = width / 2;
        int innerX = panelX + 24;
        int innerW = panelW - 48;
        int y = panelY + 66;

        if (page == Page.HOME) {
            addButton("Konfiguracja", innerX, y, innerW, 30, () -> page = Page.HUD);
            int gap = 8;
            int tabW = (innerW - gap * 2) / 3;
            addButton("HUD-y", innerX, y + 38, tabW, 36, () -> page = Page.HUD);
            addButton("Tekst", innerX + tabW + gap, y + 38, tabW, 36, () -> page = Page.TEXT);
            addButton("TAB", innerX + (tabW + gap) * 2, y + 38, tabW, 36, () -> page = Page.TAB);
            addButton("Znajomi", innerX, y + 84, innerW, 30, () -> page = Page.FRIENDS);
        } else {
            int rowY = panelY + 58;
            if (page == Page.HUD) {
                addToggle("FPS Counter", () -> ClientConfig.get().showFps, v -> ClientConfig.get().showFps = v, cx - 105, rowY);
                addToggle("Coordinates", () -> ClientConfig.get().showCoords, v -> ClientConfig.get().showCoords = v, cx - 105, rowY + 25);
                addToggle("Keystrokes", () -> ClientConfig.get().showKeystrokes, v -> ClientConfig.get().showKeystrokes = v, cx - 105, rowY + 50);
                addToggle("Ping", () -> ClientConfig.get().showPing, v -> ClientConfig.get().showPing = v, cx - 105, rowY + 75);
                addToggle("Armor Status", () -> ClientConfig.get().showArmorStatus, v -> ClientConfig.get().showArmorStatus = v, cx - 105, rowY + 100);
            } else if (page == Page.TEXT) {
                addToggle("Low Fire", () -> ClientConfig.get().lowFire, v -> ClientConfig.get().lowFire = v, cx - 105, rowY);
                addToggle("Low Shield", () -> ClientConfig.get().lowShield, v -> ClientConfig.get().lowShield = v, cx - 105, rowY + 25);
                addToggle("Toggle Sprint", () -> ClientConfig.get().toggleSprint, v -> ClientConfig.get().toggleSprint = v, cx - 105, rowY + 50);
            } else if (page == Page.TAB) {
                addButton("Ustawienia TAB — w przygotowaniu", cx - 105, rowY, 210, 22, () -> {});
            } else if (page == Page.FRIENDS) {
                addButton("Znajomi — w przygotowaniu", cx - 105, rowY, 210, 22, () -> {});
            }
            addButton("← Wróć", cx - 105, panelY + panelH - 31, 100, 21, () -> page = Page.HOME);
            addButton("Zamknij", cx + 5, panelY + panelH - 31, 100, 21, this::close);
        }
    }

    private void addButton(String label, int x, int y, int w, int h, Runnable action) {
        addDrawableChild(ButtonWidget.builder(Text.literal(label), b -> {
            action.run();
            init();
        }).dimensions(x, y, w, h).build());
    }

    private void addToggle(String label, java.util.function.Supplier<Boolean> get,
                           java.util.function.Consumer<Boolean> set, int x, int y) {
        addDrawableChild(ButtonWidget.builder(toggleText(label, get.get()), b -> {
            set.accept(!get.get());
            ClientConfig.save();
            b.setMessage(toggleText(label, get.get()));
        }).dimensions(x, y, 210, 21).build());
    }

    private Text toggleText(String label, boolean enabled) {
        return Text.literal(label + ": " + (enabled ? "§aWŁ." : "§cWYŁ."));
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        // Keep the live Minecraft world sharp: do NOT call renderBackground(),
        // because Minecraft applies the pause-menu blur from that method.
        // A light tint keeps the overlay readable without hiding the game.
        ctx.fill(0, 0, width, height, 0x3306060A);

        // HUD widgets stay visible and can be grabbed immediately with the mouse.
        renderHudPreview(ctx);

        // Fire-inspired centered dashboard, with a sharp world visible behind it.
        ctx.fill(panelX - 2, panelY - 2, panelX + panelW + 2, panelY + panelH + 2, 0xCC09090D);
        ctx.fill(panelX - 2, panelY - 2, panelX + panelW + 2, panelY + 4, 0xFFFF303F);
        ctx.fill(panelX + 1, panelY + 5, panelX + panelW - 1, panelY + panelH, 0x99141419);
        ctx.drawCenteredTextWithShadow(textRenderer, Text.literal("§c§lGAZIKCLIENT"), width / 2, panelY + 17, 0xFFFF3045);
        if (page == Page.HOME) {
            ctx.drawCenteredTextWithShadow(textRenderer, Text.literal("Konfiguracja klienta"), width / 2, panelY + 40, 0xFFEDEDED);
        } else {
            String heading = switch (page) {
                case HUD -> "HUD-y";
                case TEXT -> "Tekst i PvP";
                case TAB -> "TAB";
                case FRIENDS -> "Znajomi";
                default -> "GazikClient";
            };
            ctx.drawCenteredTextWithShadow(textRenderer, Text.literal(heading), width / 2, panelY + 40, 0xFFEDEDED);
        }
        super.render(ctx, mouseX, mouseY, delta);
        if (page == Page.HOME) {
            ctx.drawCenteredTextWithShadow(textRenderer, Text.literal("Przeciągaj elementy HUD myszką  •  Prawy Shift zamyka"),
                width / 2, panelY + panelH + 8, 0xFFE0E0E5);
        }
    }

    private void renderHudPreview(DrawContext ctx) {
        MinecraftClient mc = MinecraftClient.getInstance();
        ClientConfig c = ClientConfig.get();
        if (mc.player == null) return;
        if (c.showFps) drawDraggableBox(ctx, "fps", "FPS: " + mc.getCurrentFps(), c.fpsX, c.fpsY);
        if (c.showCoords) {
            var p = mc.player.getBlockPos();
            drawDraggableBox(ctx, "coords", "X " + p.getX() + "   Y " + p.getY() + "   Z " + p.getZ(), c.coordsX, c.coordsY);
        }
        if (c.showPing) {
            String ping = "Ping: --";
            try {
                var entry = mc.getNetworkHandler().getPlayerListEntry(mc.player.getUuid());
                if (entry != null) ping = "Ping: " + entry.getLatency() + " ms";
            } catch (Exception ignored) {}
            drawDraggableBox(ctx, "ping", ping, c.pingX, c.pingY);
        }
        if (c.showArmorStatus) {
            int yy = c.armorY;
            for (var item : mc.player.getArmorItems()) {
                if (!item.isEmpty()) {
                    drawDraggableBox(ctx, "armor", item.getName().getString() + ": " + (item.getMaxDamage() - item.getDamage()), c.armorX, yy);
                    yy += 16;
                }
            }
        }
        if (c.showKeystrokes) {
            drawDraggableBox(ctx, "keys", "W  " + (mc.options.forwardKey.isPressed() ? "■" : "□"), c.keysX + 22, c.keysY);
            drawDraggableBox(ctx, "keys", "A  S  D", c.keysX, c.keysY + 19);
        }
    }

    private void drawDraggableBox(DrawContext ctx, String id, String label, int x, int y) {
        int w = Math.max(42, textRenderer.getWidth(label) + 12);
        ctx.fill(x, y, x + w, y + 17, 0xD9141419);
        ctx.fill(x, y, x + w, y + 2, 0xFFFF7100);
        ctx.drawBorder(x, y, w, 17, 0xFFE8E8E8);
        ctx.drawTextWithShadow(textRenderer, label, x + 6, y + 5, 0xFFFFFFFF);
    }

    @Override
    public boolean mouseClicked(double mouseX, double mouseY, int button) {
        if (super.mouseClicked(mouseX, mouseY, button)) return true;
        if (button == 0) {
            ClientConfig c = ClientConfig.get();
            int[][] positions = {{c.fpsX,c.fpsY},{c.coordsX,c.coordsY},{c.keysX,c.keysY},{c.pingX,c.pingY},{c.armorX,c.armorY}};
            String[] ids = {"fps","coords","keys","ping","armor"};
            boolean[] enabled = {c.showFps,c.showCoords,c.showKeystrokes,c.showPing,c.showArmorStatus};
            for (int i = 0; i < ids.length; i++) {
                if (!enabled[i]) continue;
                int boxW = ids[i].equals("keys") ? 100 : 180;
                if (mouseX >= positions[i][0] && mouseX <= positions[i][0] + boxW && mouseY >= positions[i][1] && mouseY <= positions[i][1] + 42) {
                    drag = ids[i];
                    dragOffsetX = (int) mouseX - positions[i][0];
                    dragOffsetY = (int) mouseY - positions[i][1];
                    return true;
                }
            }
        }
        return false;
    }

    @Override
    public boolean mouseDragged(double mouseX, double mouseY, int button, double deltaX, double deltaY) {
        if (drag != null && button == 0) {
            ClientConfig c = ClientConfig.get();
            int nx = Math.max(0, Math.min(width - 70, (int) mouseX - dragOffsetX));
            int ny = Math.max(0, Math.min(height - 25, (int) mouseY - dragOffsetY));
            switch (drag) {
                case "fps" -> { c.fpsX = nx; c.fpsY = ny; }
                case "coords" -> { c.coordsX = nx; c.coordsY = ny; }
                case "keys" -> { c.keysX = nx; c.keysY = ny; }
                case "ping" -> { c.pingX = nx; c.pingY = ny; }
                case "armor" -> { c.armorX = nx; c.armorY = ny; }
            }
            return true;
        }
        return super.mouseDragged(mouseX, mouseY, button, deltaX, deltaY);
    }

    @Override
    public boolean mouseReleased(double mouseX, double mouseY, int button) {
        if (button == 0 && drag != null) {
            drag = null;
            ClientConfig.save();
            return true;
        }
        return super.mouseReleased(mouseX, mouseY, button);
    }

    @Override
    public boolean shouldPause() { return false; }
}
