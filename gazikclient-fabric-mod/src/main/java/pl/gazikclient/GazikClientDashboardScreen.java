package pl.gazikclient;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.text.Text;

public class GazikClientDashboardScreen extends Screen {
    private enum Page { HOME, HUD, TEXT, TAB, FRIENDS }
    private Page page = Page.HOME;

    private int panelWidth() { return Math.min(440, Math.max(300, width - 32)); }
    private int left() { return (width - panelWidth()) / 2; }
    private int top() { return Math.max(18, (height - 300) / 2); }

    public GazikClientDashboardScreen() { super(Text.literal("GazikClient")); }

    @Override
    protected void init() {
        clearChildren();
        int x = left();
        int y = top();
        int w = panelWidth();
        int innerX = x + 24;
        int innerW = w - 48;

        if (page == Page.HOME) {
            addDrawableChild(ButtonWidget.builder(Text.literal("⚙  Konfiguracja"), b -> { page = Page.HUD; init(); })
                .dimensions(innerX, y + 88, innerW, 30).build());

            int gap = 8;
            int tabW = (innerW - gap * 2) / 3;
            addDrawableChild(ButtonWidget.builder(Text.literal("HUD-y"), b -> { page = Page.HUD; init(); })
                .dimensions(innerX, y + 128, tabW, 38).build());
            addDrawableChild(ButtonWidget.builder(Text.literal("Tekst"), b -> { page = Page.TEXT; init(); })
                .dimensions(innerX + tabW + gap, y + 128, tabW, 38).build());
            addDrawableChild(ButtonWidget.builder(Text.literal("TAB"), b -> { page = Page.TAB; init(); })
                .dimensions(innerX + (tabW + gap) * 2, y + 128, tabW, 38).build());
            addDrawableChild(ButtonWidget.builder(Text.literal("♧  Znajomi"), b -> { page = Page.FRIENDS; init(); })
                .dimensions(innerX, y + 176, innerW, 30).build());
        } else {
            if (page == Page.HUD) {
                addToggle("FPS Counter", () -> ClientConfig.get().showFps, v -> ClientConfig.get().showFps = v, innerX, y + 76, innerW);
                addToggle("Coordinates", () -> ClientConfig.get().showCoords, v -> ClientConfig.get().showCoords = v, innerX, y + 104, innerW);
                addToggle("Keystrokes", () -> ClientConfig.get().showKeystrokes, v -> ClientConfig.get().showKeystrokes = v, innerX, y + 132, innerW);
                addToggle("Ping", () -> ClientConfig.get().showPing, v -> ClientConfig.get().showPing = v, innerX, y + 160, innerW);
                addToggle("Armor Status", () -> ClientConfig.get().showArmorStatus, v -> ClientConfig.get().showArmorStatus = v, innerX, y + 188, innerW);
                addDrawableChild(ButtonWidget.builder(Text.literal("Edytuj HUD"), b -> net.minecraft.client.MinecraftClient.getInstance().setScreen(new GazikHudEditorScreen()))
                    .dimensions(innerX, y + 218, innerW, 26).build());
            } else if (page == Page.TEXT) {
                addToggle("Low Fire", () -> ClientConfig.get().lowFire, v -> ClientConfig.get().lowFire = v, innerX, y + 86, innerW);
                addToggle("Low Shield", () -> ClientConfig.get().lowShield, v -> ClientConfig.get().lowShield = v, innerX, y + 116, innerW);
                addToggle("Toggle Sprint", () -> ClientConfig.get().toggleSprint, v -> ClientConfig.get().toggleSprint = v, innerX, y + 146, innerW);
            } else if (page == Page.TAB) {
                addDrawableChild(ButtonWidget.builder(Text.literal("Ustawienia TAB — w przygotowaniu"), b -> {})
                    .dimensions(innerX, y + 100, innerW, 28).build());
            } else if (page == Page.FRIENDS) {
                addDrawableChild(ButtonWidget.builder(Text.literal("Lista znajomych — w przygotowaniu"), b -> {})
                    .dimensions(innerX, y + 100, innerW, 28).build());
            }
            addDrawableChild(ButtonWidget.builder(Text.literal("←  Wróć"), b -> { page = Page.HOME; init(); })
                .dimensions(innerX, y + 258, innerW, 26).build());
        }
    }

    private void addToggle(String name, java.util.function.Supplier<Boolean> get,
                           java.util.function.Consumer<Boolean> set, int x, int y, int w) {
        addDrawableChild(ButtonWidget.builder(toggleLabel(name, get.get()), b -> {
            set.accept(!get.get());
            ClientConfig.save();
            b.setMessage(toggleLabel(name, get.get()));
        }).dimensions(x, y, w, 24).build());
    }

    private Text toggleLabel(String name, boolean enabled) {
        return Text.literal(name + ": " + (enabled ? "§aWŁĄCZONY" : "§cWYŁĄCZONY"));
    }

    @Override
    public void render(DrawContext context, int mouseX, int mouseY, float delta) {
        renderBackground(context, mouseX, mouseY, delta);
        int x = left();
        int y = top();
        int w = panelWidth();
        // Dark, centered client panel with a red accent strip.
        context.fill(x - 1, y - 1, x + w + 1, y + 292, 0xD90B0B10);
        context.fill(x - 1, y - 1, x + w + 1, y + 3, 0xFFFF303F);
        context.fill(x + 1, y + 4, x + w - 1, y + 5, 0x553F1720);
        if (page == Page.HOME) {
            context.drawCenteredTextWithShadow(textRenderer, Text.literal("§c§lGAZIKCLIENT"), width / 2, y + 22, 0xFFFF3045);
            context.drawCenteredTextWithShadow(textRenderer, Text.literal("Konfiguracja klienta"), width / 2, y + 50, 0xFFFFFFFF);
            context.drawCenteredTextWithShadow(textRenderer, Text.literal("HUD  •  TEKST  •  TAB"), width / 2, y + 72, 0xFFB8B8C2);
        } else {
            context.drawCenteredTextWithShadow(textRenderer, Text.literal("§cGAZIKCLIENT §8/ §f" + page.name()), width / 2, y + 28, 0xFFFFFFFF);
        }
        context.drawCenteredTextWithShadow(textRenderer,
            Text.literal("Przesuwaj HUD myszką  •  Prawy Shift zamyka"), width / 2, y + 310, 0xFFB8B8C2);
        super.render(context, mouseX, mouseY, delta);
    }

    @Override
    public boolean shouldPause() { return false; }
}
