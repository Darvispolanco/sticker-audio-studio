package com.darvinflowx.stickeraudiostudio;

import android.content.Context;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileInputStream;
import java.util.ArrayList;
import java.util.List;

final class PackStore {
    static final String[] PACK_COLUMNS = {
        "sticker_pack_identifier", "sticker_pack_name", "sticker_pack_publisher",
        "sticker_pack_icon", "android_play_store_link", "ios_app_download_link",
        "publisher_email", "publisher_website", "privacy_policy_website",
        "license_agreement_website", "image_data_version", "avoid_cache",
        "animated_sticker_pack"
    };
    static final String[] STICKER_COLUMNS = {
        "sticker_file_name", "sticker_emoji", "sticker_accessibility_text",
        "sticker_sound_file_name"
    };
    final String id, name, publisher, tray, version;
    final boolean animated;
    final JSONArray stickers;
    final File directory;

    PackStore(Context context, File dir) throws Exception {
        directory = dir;
        JSONObject root = new JSONObject(read(new File(dir, "contents.json")));
        JSONObject p = root.getJSONArray("sticker_packs").getJSONObject(0);
        id = p.getString("identifier");
        name = p.getString("name");
        publisher = p.optString("publisher", "Sticker Audio Studio");
        tray = p.getString("tray_image_file");
        version = p.optString("image_data_version", "1");
        animated = p.optBoolean("animated_sticker_pack", false);
        stickers = p.getJSONArray("stickers");
    }
    static String read(File file) throws Exception {
        FileInputStream in = new FileInputStream(file);
        try { java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream(); byte[] b=new byte[8192]; int n; while((n=in.read(b))>0) out.write(b,0,n); return out.toString("UTF-8"); }
        finally { in.close(); }
    }
    File asset(String name) {
        if (name == null || name.contains("/") || name.contains("..")) return null;
        File f = new File(directory, name);
        return f.isFile() ? f : null;
    }
    static List<PackStore> all(Context context) {
        ArrayList<PackStore> out = new ArrayList<>();
        File root = new File(context.getFilesDir(), "packs");
        File[] dirs = root.listFiles();
        if (dirs == null) return out;
        for (File dir : dirs) try { out.add(new PackStore(context, dir)); } catch (Exception ignored) {}
        return out;
    }
    static PackStore find(Context context, String id) {
        for (PackStore p : all(context)) if (p.id.equals(id)) return p;
        return null;
    }
}
