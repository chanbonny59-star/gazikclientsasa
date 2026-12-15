package pl.gazikclient;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.text.Text;

public class GazikMenuScreen extends Screen {
    public GazikMenuScreen() { super(Text.literal("GazikClient")); }

    @Override
    protected void init() {
        int panelW = Math.min(420, Math.max(300, width - 32));
        int left = (width - panelW) / 2 + 22;
        int contentW = panelW - 44;
        int top = Math.max(20, height / 2 - 112);
        addToggle("Low Fire", () -> ClientConfig.get().lowFire, v -> ClientConfig.get().lowFire = v, left, top, contentW);
        addToggle("Low Shield", () -> ClientConfig.get().lowShield, v -> ClientConfig.get().lowShield = v, left, top + 28, contentW);
        addToggle("FPS Counter", () -> ClientConfig.get().showFps, v -> ClientConfig.get().showFps = v, left, top + 56, contentW);
        addToggle("Coordinates", () -> ClientConfig.get().showCoords, v -> ClientConfig.get().showCoords = v, left, top + 84, contentW);
        addToggle("Keystrokes", () -> ClientConfig.get().showKeystrokes, v -> ClientConfig.get().showKeystrokes = v, left, top + 112, contentW);
        addToggle("Toggle Sprint", () -> ClientConfig.get().toggleSprint, v -> ClientConfig.get().toggleSprint = v, left, top + 140, contentW);
        addDrawableChild(ButtonWidget.builder(Text.literal("Zamknij"), b -> close())
            .dimensions(left, top + 176, contentW, 24).build());
    }

    private void addToggle(String name, java.util.function.Supplier<Boolean> get,
                           java.util.function.Consumer<Boolean> set, int x, int y, int w) {
        addDrawableChild(ButtonWidget.builder(label(name, get.get()), b -> {
            set.accept(!get.get());
            ClientConfig.save();
            b.setMessage(label(name, get.get()));
        }).dimensions(x, y, w, 24).build());
    }

    private Text label(String name, boolean enabled) {
        return Text.literal(name + ": " + (enabled ? "§aWŁĄCZONY" : "§cWYŁĄCZONY"));
    }

    @Override
    public void render(DrawContext context, int mouseX, int mouseY, float delta) {
        renderBackground(context, mouseX, mouseY, delta);
        int panelW = Math.min(420, Math.max(300, width - 32));
        int x = (width - panelW) / 2;
        int y = Math.max(20, height / 2 - 112);
        context.fill(x - 1, y - 1, x + panelW + 1, y + 218, 0xD90B0B10);
        context.fill(x - 1, y - 1, x + panelW + 1, y + 3, 0xFFFF303F);
        context.drawCenteredTextWithShadow(textRenderer, Text.literal("§c§lGAZIKCLIENT"), width / 2, y + 14, 0xFFFFFFFF);
        context.drawCenteredTextWithShadow(textRenderer, Text.literal("Menu klienta"), width / 2, y + 36, 0xFFFFFFFF);
        context.drawCenteredTextWithShadow(textRenderer, Text.literal("Prawy Shift zamyka"), width / 2, y + 224, 0xFFB8B8C2);
        super.render(context, mouseX, mouseY, delta);
    }

    @Override
    public boolean shouldPause() { return false; }
}
