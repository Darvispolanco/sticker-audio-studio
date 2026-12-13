package com.darvinflowx.stickeraudiostudio;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebChromeClient;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import androidx.webkit.WebViewAssetLoader;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

public class MainActivity extends Activity {
    private static final int PICK_ZIP = 41;
    private static final int PICK_WEB_FILE = 42;
    private ValueCallback<Uri[]> webFileCallback;
    private static final long MAX_ZIP_BYTES = 20L * 1024 * 1024;
    private LinearLayout root, list;
    private WebView webView;
    private ScrollView packsView;
    private WebViewAssetLoader assetLoader;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        assetLoader = new WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();
        showUi();
        handleImport(getIntent());
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleImport(intent);
        renderPacks();
    }

    private void showUi() {
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xff10131c);

        LinearLayout top = new LinearLayout(this);
        top.setOrientation(LinearLayout.VERTICAL);
        top.setPadding(12, 10, 12, 8);
        top.setBackgroundColor(0xff171e2b);

        TextView title = new TextView(this);
        title.setText("STICKER AUDIO STUDIO");
        title.setTextSize(19);
        title.setTextColor(0xffb9f36b);
        title.setGravity(Gravity.CENTER);
        top.addView(title);

        LinearLayout actions = new LinearLayout(this);
        actions.setGravity(Gravity.CENTER);
        Button create = new Button(this);
        create.setText("Crear stickers");
        create.setOnClickListener(v -> showCreator());
        actions.addView(create, new LinearLayout.LayoutParams(0, -2, 1));
        Button collection = new Button(this);
        collection.setText("Mis paquetes");
        collection.setOnClickListener(v -> showPacks());
        actions.addView(collection, new LinearLayout.LayoutParams(0, -2, 1));
        Button importButton = new Button(this);
        importButton.setText("Importar ZIP");
        importButton.setOnClickListener(v -> openZipPicker());
        actions.addView(importButton, new LinearLayout.LayoutParams(0, -2, 1));
        Button updateButton = new Button(this);
        updateButton.setText("Actualizar");
        updateButton.setOnClickListener(v -> checkForUpdates());
        actions.addView(updateButton, new LinearLayout.LayoutParams(0, -2, 1));
        top.addView(actions);
        root.addView(top);

        webView = new WebView(this);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setAllowContentAccess(false);
        webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
        webView.addJavascriptInterface(new NativeBridge(), "AndroidStickerStudio");
        webView.setWebViewClient(new WebViewClient() {
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && "appassets.androidplatform.net".equals(uri.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                catch (ActivityNotFoundException ignored) { Toast.makeText(MainActivity.this, "No hay una aplicación para abrir este enlace.", Toast.LENGTH_SHORT).show(); }
                return true;
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (webFileCallback != null) webFileCallback.onReceiveValue(null);
                webFileCallback = callback;
                try {
                    Intent chooser = params.createIntent();
                    startActivityForResult(chooser, PICK_WEB_FILE);
                    return true;
                } catch (ActivityNotFoundException e) {
                    webFileCallback = null;
                    callback.onReceiveValue(null);
                    Toast.makeText(MainActivity.this, "No se encontró un selector de archivos.", Toast.LENGTH_LONG).show();
                    return false;
                }
            }
        });
        root.addView(webView, new LinearLayout.LayoutParams(-1, 0, 1));

        packsView = new ScrollView(this);
        list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(16, 8, 16, 24);
        packsView.addView(list);
        root.addView(packsView, new LinearLayout.LayoutParams(-1, 0, 1));

        setContentView(root);
        showCreator();
        try {
            getAssets().open("web/index.html").close();
            webView.loadUrl("https://appassets.androidplatform.net/assets/web/index.html");
        } catch (Exception missingAssets) {
            webView.loadData("<meta name='viewport' content='width=device-width, initial-scale=1'><body style='font-family:sans-serif;background:#10131c;color:white;padding:24px'><h2>No se incluyó la interfaz web</h2><p>Vuelve a instalar la versión completa de Sticker Audio Studio.</p></body>", "text/html", "UTF-8");
        }
    }

    private void checkForUpdates() {
        Toast.makeText(this, "Comprobando actualizaciones…", Toast.LENGTH_SHORT).show();
        new Thread(() -> {
            HttpURLConnection connection = null;
            try {
                URL url = new URL("https://api.github.com/repos/Darvispolanco/sticker-audio-studio/releases/latest");
                connection = (HttpURLConnection) url.openConnection();
                connection.setRequestMethod("GET");
                connection.setConnectTimeout(12000);
                connection.setReadTimeout(12000);
                connection.setRequestProperty("Accept", "application/vnd.github+json");
                connection.setRequestProperty("User-Agent", "Sticker-Audio-Studio-Android");
                int status = connection.getResponseCode();
                if (status == 404) {
                    runOnUiThread(() -> Toast.makeText(this,
                        "Todavía no hay una versión Android publicada en Actualizaciones de GitHub.",
                        Toast.LENGTH_LONG).show());
                    return;
                }
                if (status != HttpURLConnection.HTTP_OK) throw new Exception("GitHub respondió con código " + status);
                StringBuilder body = new StringBuilder();
                try (InputStream in = connection.getInputStream();
                     java.io.BufferedReader reader = new java.io.BufferedReader(new java.io.InputStreamReader(in, "UTF-8"))) {
                    String line;
                    while ((line = reader.readLine()) != null) body.append(line);
                }
                JSONObject release = new JSONObject(body.toString());
                String tag = release.optString("tag_name", "").replaceFirst("^[vV]", "");
                String current = BuildConfig.VERSION_NAME.replaceFirst("^[vV]", "");
                if (!isNewerVersion(tag, current)) {
                    runOnUiThread(() -> Toast.makeText(this,
                        "Sticker Audio Studio está actualizado. Versión instalada: " + current,
                        Toast.LENGTH_LONG).show());
                    return;
                }
                JSONArray assets = release.optJSONArray("assets");
                String download = null;
                if (assets != null) {
                    for (int i = 0; i < assets.length(); i++) {
                        JSONObject asset = assets.getJSONObject(i);
                        if (asset.optString("name", "").toLowerCase().endsWith(".apk")) {
                            download = asset.optString("browser_download_url", null);
                            if (download != null && download.startsWith("https://github.com/")) break;
                            download = null;
                        }
                    }
                }
                final String apkUrl = download;
                final String releaseUrl = release.optString("html_url", "https://github.com/Darvispolanco/sticker-audio-studio/releases");
                runOnUiThread(() -> {
                    if (apkUrl == null) {
                        Toast.makeText(this, "Hay una versión " + tag + ", pero todavía no tiene un APK adjunto.",
                            Toast.LENGTH_LONG).show();
                        openExternal(releaseUrl);
                    } else {
                        Toast.makeText(this, "Nueva versión " + tag + " disponible. Abriendo descarga…",
                            Toast.LENGTH_LONG).show();
                        openExternal(apkUrl);
                    }
                });
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(this,
                    "No se pudo comprobar la actualización. Revisa tu conexión e inténtalo de nuevo.",
                    Toast.LENGTH_LONG).show());
            } finally {
                if (connection != null) connection.disconnect();
            }
        }).start();
    }

    private boolean isNewerVersion(String latest, String current) {
        try {
            String[] a = latest.split("\\.");
            String[] b = current.split("\\.");
            for (int i = 0; i < Math.max(a.length, b.length); i++) {
                int x = i < a.length ? Integer.parseInt(a[i].replaceAll("[^0-9].*$", "")) : 0;
                int y = i < b.length ? Integer.parseInt(b[i].replaceAll("[^0-9].*$", "")) : 0;
                if (x != y) return x > y;
            }
        } catch (Exception ignored) { return !latest.isEmpty() && !latest.equals(current); }
        return false;
    }

    private void openExternal(String address) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(address)));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "No se encontró una aplicación para abrir la descarga.",
                Toast.LENGTH_LONG).show();
        }
    }

    private void showCreator() {
        webView.setVisibility(View.VISIBLE);
        packsView.setVisibility(View.GONE);
    }

    private void showPacks() {
        renderPacks();
        webView.setVisibility(View.GONE);
        packsView.setVisibility(View.VISIBLE);
    }

    private void openZipPicker() {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/zip", "application/x-zip-compressed", "application/octet-stream"});
        try {
            startActivityForResult(intent, PICK_ZIP);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "No se encontró un selector de archivos en este dispositivo.", Toast.LENGTH_LONG).show();
        }
    }

    private final class NativeBridge {
        @JavascriptInterface public String isNativeApp() { return "true"; }

        @JavascriptInterface public void openZipPicker() {
            runOnUiThread(() -> MainActivity.this.openZipPicker());
        }

        @JavascriptInterface public String importZipBase64(String fileName, String encoded) {
            try {
                if (encoded == null || encoded.length() > 28 * 1024 * 1024) throw new Exception("El paquete supera el límite de 20 MB.");
                byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
                if (bytes.length == 0 || bytes.length > MAX_ZIP_BYTES) throw new Exception("El ZIP está vacío o supera 20 MB.");
                File incoming = new File(getCacheDir(), "web_import.zip");
                try (FileOutputStream out = new FileOutputStream(incoming)) { out.write(bytes); }
                importZipFile(incoming);
                runOnUiThread(() -> {
                    Toast.makeText(MainActivity.this, "Paquete importado. Ya puedes agregarlo a WhatsApp.", Toast.LENGTH_LONG).show();
                    renderPacks();
                });
                return "OK";
            } catch (Exception e) {
                return "ERROR: " + (e.getMessage() == null ? "No se pudo importar el ZIP." : e.getMessage());
            }
        }
    }

    private void handleImport(Intent intent) {
        if (intent == null) return;
        Uri uri = intent.getData();
        if (uri == null && Intent.ACTION_SEND.equals(intent.getAction())) {
            Object x = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (x instanceof Uri) uri = (Uri) x;
        }
        if (uri == null) return;
        try {
            importZip(uri);
            Toast.makeText(this, "Paquete importado. Ya puedes agregarlo a WhatsApp.", Toast.LENGTH_LONG).show();
            renderPacks();
        } catch (Exception e) {
            Toast.makeText(this, "No se pudo importar: " + e.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == PICK_WEB_FILE) {
            if (webFileCallback != null) {
                Uri[] result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
                webFileCallback.onReceiveValue(result);
                webFileCallback = null;
            }
            return;
        }
        if (requestCode == PICK_ZIP && resultCode == RESULT_OK && data != null && data.getData() != null) {
            try {
                importZip(data.getData());
                Toast.makeText(this, "ZIP importado correctamente. Ya puedes agregarlo a WhatsApp.", Toast.LENGTH_LONG).show();
                showPacks();
            } catch (Exception e) {
                Toast.makeText(this, "No se pudo importar: " + e.getMessage(), Toast.LENGTH_LONG).show();
            }
        }
    }

    private void importZip(Uri uri) throws Exception {
        File temp = new File(getCacheDir(), "incoming.zip");
        try (InputStream in = getContentResolver().openInputStream(uri);
             FileOutputStream out = new FileOutputStream(temp)) {
            if (in == null) throw new Exception("No se pudo leer el archivo.");
            byte[] b = new byte[8192];
            int n;
            long total = 0;
            while ((n = in.read(b)) > 0) {
                total += n;
                if (total > MAX_ZIP_BYTES) throw new Exception("El ZIP supera 20 MB.");
                out.write(b, 0, n);
            }
        }
        importZipFile(temp);
    }

    private void importZipFile(File temp) throws Exception {
        if (!temp.isFile() || temp.length() == 0 || temp.length() > MAX_ZIP_BYTES) throw new Exception("ZIP vacío o demasiado grande.");
        File staging = new File(getCacheDir(), "staging");
        deleteTree(staging);
        staging.mkdirs();
        boolean installed = false;
        try {
            try (ZipInputStream zin = new ZipInputStream(new java.io.FileInputStream(temp))) {
                ZipEntry entry;
                byte[] b = new byte[8192];
                long total = 0;
                while ((entry = zin.getNextEntry()) != null) {
                    String name = entry.getName();
                    if (entry.isDirectory()) continue;
                    if (name.startsWith("/") || name.contains("..") || name.contains("\\") || name.contains("/"))
                        throw new Exception("El ZIP contiene una ruta no válida.");
                    File out = new File(staging, name);
                    try (FileOutputStream os = new FileOutputStream(out)) {
                        int n;
                        while ((n = zin.read(b)) > 0) {
                            total += n;
                            if (total > MAX_ZIP_BYTES) throw new Exception("El paquete supera 20 MB descomprimido.");
                            os.write(b, 0, n);
                        }
                    }
                    zin.closeEntry();
                }
            }
            JSONObject root = new JSONObject(PackStore.read(new File(staging, "contents.json")));
            JSONArray packs = root.getJSONArray("sticker_packs");
            if (packs.length() != 1) throw new Exception("El paquete debe contener exactamente un conjunto.");
            JSONObject pack = packs.getJSONObject(0);
            String id = pack.getString("identifier");
            if (!id.matches("[A-Za-z0-9_. -]{1,128}")) throw new Exception("Identificador no válido.");
            JSONArray stickers = pack.getJSONArray("stickers");
            if (stickers.length() < 3 || stickers.length() > 30) throw new Exception("WhatsApp exige de 3 a 30 stickers.");
            if (!pack.optBoolean("animated_sticker_pack", false)) throw new Exception("El paquete debe ser animado.");
            checkFile(staging, pack.getString("tray_image_file"), 50 * 1024);
            for (int i = 0; i < stickers.length(); i++) {
                JSONObject sticker = stickers.getJSONObject(i);
                String image = sticker.getString("image_file");
                String sound = sticker.getString("sound_file");
                checkFile(staging, image, 500 * 1024);
                if (!image.endsWith(".webp")) throw new Exception("Cada animación debe ser WebP.");
                validateSound(staging, sound);
            }
            File dest = new File(new File(getFilesDir(), "packs"), id);
            deleteTree(dest);
            if (!dest.mkdirs() && !dest.isDirectory()) throw new Exception("No se pudo guardar el paquete.");
            copyTree(staging, dest);
            installed = true;
        } finally {
            deleteTree(staging);
            if (installed) temp.delete();
        }
    }

    private void validateSound(File root, String name) throws Exception {
        if (name == null || name.length() > 128 || !(name.endsWith(".opus") || name.endsWith(".m4a")))
            throw new Exception("El audio debe usar .opus o .m4a y el nombre no puede superar 128 caracteres.");
        checkFile(root, name, 1000000);
        byte[] header = new byte[8];
        try (InputStream in = new java.io.FileInputStream(new File(root, name))) {
            int offset = 0;
            while (offset < header.length) {
                int count = in.read(header, offset, header.length - offset);
                if (count < 0) break;
                offset += count;
            }
            if (name.endsWith(".opus")) {
                if (offset < 4 || header[0] != 'O' || header[1] != 'g' || header[2] != 'g' || header[3] != 'S')
                    throw new Exception("El archivo .opus no contiene audio Ogg válido.");
            } else {
                if (offset < 8 || header[4] != 'f' || header[5] != 't' || header[6] != 'y' || header[7] != 'p')
                    throw new Exception("El archivo .m4a no contiene un contenedor MP4/AAC válido.");
            }
        }
    }

    private void checkFile(File root, String name, long max) throws Exception {
        if (name.contains("/") || name.contains("..") || name.contains("\\")) throw new Exception("Nombre de archivo no válido.");
        File file = new File(root, name);
        if (!file.isFile() || file.length() == 0 || file.length() > max)
            throw new Exception("Archivo ausente o supera el tamaño permitido: " + name);
    }

    private void copyTree(File from, File to) throws Exception {
        File[] files = from.listFiles();
        if (files == null) return;
        for (File f : files) {
            File dest = new File(to, f.getName());
            if (f.isDirectory()) {
                if (!dest.mkdirs() && !dest.isDirectory()) throw new Exception("No se pudo crear carpeta.");
                copyTree(f, dest);
            } else {
                try (InputStream in = new java.io.FileInputStream(f); FileOutputStream out = new FileOutputStream(dest)) {
                    byte[] b = new byte[8192];
                    int n;
                    while ((n = in.read(b)) > 0) out.write(b, 0, n);
                }
            }
        }
    }

    private void deleteTree(File file) {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) for (File child : children) deleteTree(child);
        }
        file.delete();
    }

    private void renderPacks() {
        if (list == null) return;
        list.removeAllViews();
        java.util.List<PackStore> packs = PackStore.all(this);
        if (packs.isEmpty()) {
            TextView empty = new TextView(this);
            empty.setText("No hay paquetes todavía. Crea stickers en la pestaña Crear stickers o importa un ZIP desde Descargas.");
            empty.setTextColor(0xffc4cad4);
            empty.setPadding(0, 28, 0, 20);
            list.addView(empty);
            return;
        }
        for (PackStore pack : packs) {
            LinearLayout card = new LinearLayout(this);
            card.setOrientation(LinearLayout.VERTICAL);
            card.setPadding(16, 18, 16, 18);
            card.setBackgroundColor(0xff202735);
            LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(-1, -2);
            cp.setMargins(0, 12, 0, 0);
            list.addView(card, cp);
            TextView name = new TextView(this);
            name.setText(pack.name + " · " + pack.stickers.length() + " stickers");
            name.setTextColor(0xffb9f36b);
            name.setTextSize(16);
            card.addView(name);
            TextView info = new TextView(this);
            info.setText("Animados · sonido individual en cada sticker");
            info.setTextColor(0xffe0e4eb);
            info.setPadding(0, 8, 0, 12);
            card.addView(info);
            Button add = new Button(this);
            add.setText("Agregar paquete a WhatsApp");
            add.setOnClickListener(v -> addToWhatsApp(pack));
            card.addView(add);
        }
    }

    private void addToWhatsApp(PackStore pack) {
        Intent intent = new Intent("com.whatsapp.intent.action.ENABLE_STICKER_PACK");
        intent.putExtra("sticker_pack_id", pack.id);
        intent.putExtra("sticker_pack_authority", BuildConfig.CONTENT_PROVIDER_AUTHORITY);
        intent.putExtra("sticker_pack_name", pack.name);
        try {
            startActivityForResult(intent, 101);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "No se encontró WhatsApp. Instala o actualiza WhatsApp y vuelve a intentarlo.", Toast.LENGTH_LONG).show();
        }
    }
}
