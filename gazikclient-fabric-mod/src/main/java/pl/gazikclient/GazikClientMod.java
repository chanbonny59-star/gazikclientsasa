package pl.gazikclient;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback;
import net.fabricmc.fabric.api.client.rendering.v1.LivingEntityFeatureRendererRegistrationCallback;
import net.minecraft.client.render.entity.PlayerEntityRenderer;
import net.minecraft.client.render.entity.model.PlayerEntityModel;
import net.minecraft.client.render.entity.state.PlayerEntityRenderState;
import net.minecraft.client.render.entity.feature.FeatureRendererContext;
import pl.gazikclient.render.GazikCosmeticFeatureRenderer;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import net.minecraft.text.Text;
import org.lwjgl.glfw.GLFW;

public class GazikClientMod implements ClientModInitializer {
    public static KeyBinding MENU_KEY;

    @Override
    public void onInitializeClient() {
        ClientConfig.load();
        MENU_KEY = KeyBindingHelper.registerKeyBinding(new KeyBinding(
            "key.gazikclient.menu",
            InputUtil.Type.KEYSYM,
            GLFW.GLFW_KEY_RIGHT_SHIFT,
            KeyBinding.MISC_CATEGORY
        ));

        LivingEntityFeatureRendererRegistrationCallback.EVENT.register((entityType, entityRenderer, helper, context) -> {
            if (entityRenderer instanceof PlayerEntityRenderer) {
                @SuppressWarnings("unchecked")
                FeatureRendererContext<PlayerEntityRenderState, PlayerEntityModel> playerContext =
                    (FeatureRendererContext<PlayerEntityRenderState, PlayerEntityModel>) entityRenderer;
                helper.register(new GazikCosmeticFeatureRenderer(playerContext));
            }
        });

        ClientTickEvents.END_CLIENT_TICK.register(client -> {
            CosmeticSync.tick(client);
            boolean openMenu = false;
            while (MENU_KEY.wasPressed()) openMenu = !openMenu;

            // RIGHT SHIFT opens the unified GazikClient menu.
            // All client options are available from this one dashboard.
            if (openMenu) {
                if (client.currentScreen instanceof GazikHudEditorScreen) client.setScreen(null);
                else client.setScreen(new GazikHudEditorScreen());
            }
            if (ClientConfig.get().toggleSprint && client.player != null && client.options.forwardKey.isPressed()
                    && !client.options.sneakKey.isPressed()) {
                client.player.setSprinting(true);
            }
        });

        HudRenderCallback.EVENT.register((context, tickCounter) -> {
            MinecraftClient client = MinecraftClient.getInstance();
            if (client.player == null || client.options.hudHidden) return;
            ClientConfig cfg = ClientConfig.get();
            if (cfg.showFps) panel(context, client, "FPS: " + client.getCurrentFps(), cfg.fpsX, cfg.fpsY);
            if (cfg.showCoords) { var p = client.player.getBlockPos(); panel(context, client, "X " + p.getX() + "   Y " + p.getY() + "   Z " + p.getZ(), cfg.coordsX, cfg.coordsY); }
            if (cfg.showPing) { String ping="Ping: --"; try { var e=client.getNetworkHandler().getPlayerListEntry(client.player.getUuid()); if(e!=null) ping="Ping: "+e.getLatency()+" ms"; } catch(Exception ignored){} panel(context,client,ping,cfg.pingX,cfg.pingY); }
            if (cfg.showArmorStatus) { int y=cfg.armorY; for (var item: client.player.getArmorItems()) if(!item.isEmpty()) { panel(context,client,item.getName().getString()+": "+(item.getMaxDamage()-item.getDamage()),cfg.armorX,y); y+=14; } }
            if (cfg.showKeystrokes) { int x=cfg.keysX,y=cfg.keysY; drawKey(context,client,"W",client.options.forwardKey,x+22,y); drawKey(context,client,"A",client.options.leftKey,x,y+21); drawKey(context,client,"S",client.options.backKey,x+22,y+21); drawKey(context,client,"D",client.options.rightKey,x+44,y+21); drawKey(context,client,"JUMP",client.options.jumpKey,x+5,y+42); }
        });
    }

    private static void panel(net.minecraft.client.gui.DrawContext ctx, MinecraftClient client, String value, int x, int y) {
        int w=client.textRenderer.getWidth(value)+10; ctx.fill(x,y,x+w,y+15,0xCC101014); ctx.drawBorder(x,y,w,15,0xFFE6EAF2); ctx.drawTextWithShadow(client.textRenderer,value,x+5,y+4,0xFFFFFFFF);
    }

    private static void drawKey(net.minecraft.client.gui.DrawContext ctx, MinecraftClient client,
                                String label, KeyBinding key, int x, int y) {
        int color = key.isPressed() ? 0xAAE52E48 : 0xAA111116;
        ctx.fill(x, y, x + (label.equals("JUMP") ? 56 : 20), y + 18, color);
        ctx.drawCenteredTextWithShadow(client.textRenderer, label,
            x + (label.equals("JUMP") ? 28 : 10), y + 5, 0xFFFFFF);
    }
}
