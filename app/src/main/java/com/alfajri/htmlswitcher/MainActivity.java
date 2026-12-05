package com.alfajri.htmlswitcher;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.Dialog;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.text.InputType;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Date;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

public class MainActivity extends Activity {
    private static final int REQ_PICK_ZIP = 4101;
    private static final int REQ_FILE_CHOOSER = 4102;
    private static final int REQ_PERMISSIONS = 4103;
    private static final int REQ_ENABLE_BT = 4104;

    private static final String PREFS = "html_switcher";
    private static final String PREF_SOURCE_TYPE = "source_type";
    private static final String PREF_LINK = "source_link";
    private static final String PREF_ZIP_INDEX = "zip_index";
    private static final String PREF_GITHUB_LAST_SHA = "github_last_sha";
    private static final String PREF_OTA_APK_VERSION = "ota_apk_version";
    private static final String OTA_ASSETS_FOLDER = "ota_assets";
    private static final String PREF_SUPABASE_URL = "supabase_url";
    private static final String PREF_SUPABASE_KEY = "supabase_anon_key";
    private static final String PREF_SUPABASE_TABLE = "supabase_table";

    private static final String DEFAULT_SUPABASE_URL = "https://ofdlqyrbrhxkocqpbali.supabase.co";
    private static final String DEFAULT_SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9mZGxxeXJicmh4a29jcXBiYWxpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE2MzU4MzEsImV4cCI6MjA5NzIxMTgzMX0.Qb5NqycQ6ZwdBTaIPtTfGHkfMBDFFd23HLxJ1DNQQXM";
    private static final String DEFAULT_SUPABASE_TABLE = "android_web_apps";

    private static final String SOURCE_BUILTIN = "builtin";
    private static final String SOURCE_HTML = "html";
    private static final String SOURCE_LINK = "link";
    private static final String SOURCE_ZIP = "zip";
    private static final UUID BLUETOOTH_SPP_UUID =
            UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private static final String DEFAULT_PRINTER_NAME = "RPP02N-FF57";
    private static final String DEFAULT_ROUTER_IP = "192.168.0.1";
    private static final String DEFAULT_ROUTER_USERNAME = "admin";
    private static final String DEFAULT_ROUTER_PASSWORD = "admin";
    private static final String DEFAULT_ROUTER_SCHEDULE = "tv anak";
    private static final String DEFAULT_ROUTER_RULE_NAME = "Blokir_tv_anak";
    private static final String DEFAULT_ROUTER_HOST_REF = "tv anak";

    private static final String PREF_ROUTER_IP = "router_ip";
    private static final String PREF_ROUTER_USERNAME = "router_username";
    private static final String PREF_ROUTER_PASSWORD = "router_password";
    private static final String PREF_ROUTER_SCHEDULE = "router_schedule";
    private static final String PREF_ROUTER_RULE_NO = "router_rule_no";
    private static final String PREF_ROUTER_RULE_NAME = "router_rule_name";
    private static final String PREF_ROUTER_HOST_REF = "router_host_ref";

    private androidx.swiperefreshlayout.widget.SwipeRefreshLayout swipeRefresh;
    private WebView webView;
    private ProgressBar progressBar;
    private TextView statusText;
    private SharedPreferences prefs;
    private Handler mainHandler;
    private ValueCallback<Uri[]> fileChooserCallback;
    private final Object printLock = new Object();
    private TextToSpeech tts;
    private volatile boolean ttsReady = false;
    private volatile boolean githubSyncInFlight = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        mainHandler = new Handler(Looper.getMainLooper());
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);

        hideSystemUI();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        initTts();

        buildLayout();
        configureWebView();
        requestRuntimePermissions();
        loadCurrentApp();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (getWindow() != null) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }
        if (webView != null) {
            webView.setKeepScreenOn(true);
        }
    }

    private void initTts() {
        try {
            tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
                @Override
                public void onInit(int status) {
                    if (status == TextToSpeech.SUCCESS && tts != null) {
                        int res = tts.setLanguage(new Locale("id", "ID"));
                        if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                            res = tts.setLanguage(Locale.getDefault());
                        }
                        tts.setSpeechRate(0.95f);
                        tts.setPitch(1.0f);
                        ttsReady = res != TextToSpeech.LANG_MISSING_DATA && res != TextToSpeech.LANG_NOT_SUPPORTED;
                    }
                }
            });
        } catch (Exception ignored) {
            ttsReady = false;
        }
    }

    @Override
    protected void onDestroy() {
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {
            }
            tts = null;
            ttsReady = false;
        }
        super.onDestroy();
    }

    private void buildLayout() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.WHITE);
        applySystemBarPadding(root);

        LinearLayout toolbar = new LinearLayout(this);
        toolbar.setVisibility(View.GONE); // Added to hide top bar
        toolbar.setOrientation(LinearLayout.HORIZONTAL);
        toolbar.setGravity(Gravity.CENTER_VERTICAL);
        toolbar.setPadding(dp(10), dp(6), dp(8), dp(6));
        toolbar.setBackgroundColor(Color.rgb(247, 244, 237));
        root.addView(toolbar, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(54)));

        TextView title = new TextView(this);
        title.setText("Program Alfajri");
        title.setTextColor(Color.rgb(31, 41, 55));
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        title.setGravity(Gravity.CENTER_VERTICAL);
        title.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        toolbar.addView(title, new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.MATCH_PARENT, 1));

        Button reload = smallButton("Reload");
        reload.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                loadCurrentApp();
            }
        });
        toolbar.addView(reload, new LinearLayout.LayoutParams(dp(84), dp(40)));

        Button admin = smallButton("Admin");
        admin.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showAdminDialog();
            }
        });
        toolbar.addView(admin, new LinearLayout.LayoutParams(dp(82), dp(40)));

        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setMax(100);
        progressBar.setVisibility(View.GONE);
        root.addView(progressBar, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(3)));

        swipeRefresh = new androidx.swiperefreshlayout.widget.SwipeRefreshLayout(this);
        webView = new WebView(this);
        webView.setKeepScreenOn(true);
        swipeRefresh.addView(webView, new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));
        root.addView(swipeRefresh, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));

        swipeRefresh.setOnRefreshListener(new androidx.swiperefreshlayout.widget.SwipeRefreshLayout.OnRefreshListener() {
            @Override
            public void onRefresh() {
                loadCurrentApp();
            }
        });

        statusText = new TextView(this);
        statusText.setVisibility(View.GONE); // Added to hide bottom bar
        statusText.setTextColor(Color.rgb(75, 85, 99));
        statusText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        statusText.setPadding(dp(10), dp(4), dp(10), dp(4));
        statusText.setSingleLine(true);
        root.addView(statusText, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(28)));

        setContentView(root);
    }

    private void applySystemBarPadding(final View root) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            return;
        }
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                int left;
                int top;
                int right;
                int bottom;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    Insets bars = insets.getInsets(WindowInsets.Type.systemBars());
                    left = bars.left;
                    top = bars.top;
                    right = bars.right;
                    bottom = bars.bottom;
                } else {
                    left = insets.getSystemWindowInsetLeft();
                    top = insets.getSystemWindowInsetTop();
                    right = insets.getSystemWindowInsetRight();
                    bottom = insets.getSystemWindowInsetBottom();
                }
                v.setPadding(left, top, right, bottom);
                return insets;
            }
        });
        root.requestApplyInsets();
    }

    private void configureWebView() {
        WebSettings settings = webView.getSettings();
        settings.setCacheMode(android.webkit.WebSettings.LOAD_NO_CACHE);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN) {
            settings.setAllowFileAccessFromFileURLs(true);
            settings.setAllowUniversalAccessFromFileURLs(true);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        BluetoothBridge bluetoothBridge = new BluetoothBridge();
        webView.addJavascriptInterface(bluetoothBridge, "RockyAndroid");
        webView.addJavascriptInterface(bluetoothBridge, "AndroidBluetooth");
        webView.addJavascriptInterface(bluetoothBridge, "AndroidPrinter");
        webView.addJavascriptInterface(bluetoothBridge, "AndroidPrinterBridge");
        webView.addJavascriptInterface(bluetoothBridge, "Android");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (request != null && request.getUrl() != null) {
                    WebResourceResponse ota = interceptOtaAsset(request.getUrl().toString());
                    if (ota != null) {
                        return ota;
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                setStatus("Aktif: " + getSourceLabel() + " - " + shorten(url, 70));
                injectAndroidBridgeHints(view);
                if (swipeRefresh != null) {
                    swipeRefresh.setRefreshing(false);
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progressBar.setProgress(newProgress);
                progressBar.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin,
                                                           GeolocationPermissions.Callback callback) {
                callback.invoke(origin, true, false);
            }

            @Override
            public boolean onShowFileChooser(WebView webView,
                                             ValueCallback<Uri[]> filePathCallback,
                                             FileChooserParams fileChooserParams) {
                if (fileChooserCallback != null) {
                    fileChooserCallback.onReceiveValue(null);
                }
                fileChooserCallback = filePathCallback;
                Intent intent = fileChooserParams.createIntent();
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                if (fileChooserParams.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }
                try {
                    startActivityForResult(intent, REQ_FILE_CHOOSER);
                    return true;
                } catch (ActivityNotFoundException e) {
                    fileChooserCallback = null;
                    toast("File picker tidak tersedia.");
                    return false;
                }
            }
        });
    }

    private void injectAndroidBridgeHints(WebView view) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.KITKAT) {
            return;
        }
        String script = "(function(){"
                + "window.AndroidBluetoothReady=true;"
                + "window.isAndroidBluetoothReady=true;"
                + "window.cetakAndroidAktif=true;"
                + "if(window.AndroidBluetooth){"
                + "window.CetakAndroid=window.AndroidBluetooth;"
                + "window.printBluetoothText=function(text){return window.AndroidBluetooth.print(String(text||''));};"
                + "}"
                + "})();";
        view.evaluateJavascript(script, null);
    }

    private boolean hasBluetoothConnectPermission() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S
                || checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
    }

    private String okJson(String message) {
        try {
            return new JSONObject()
                    .put("ok", true)
                    .put("message", message)
                    .toString();
        } catch (Exception e) {
            return "{\"ok\":true}";
        }
    }

    private String errorJson(String message) {
        try {
            return new JSONObject()
                    .put("ok", false)
                    .put("message", message)
                    .toString();
        } catch (Exception e) {
            return "{\"ok\":false}";
        }
    }

    private boolean hasBluetoothPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED
                    && checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    private void requestBluetoothPermissionOnly() {
        if (Looper.myLooper() != Looper.getMainLooper()) {
            mainHandler.post(new Runnable() {
                @Override
                public void run() {
                    requestBluetoothPermissionOnly();
                }
            });
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            toast("Izin Bluetooth sudah aktif untuk Android ini.");
            return;
        }
        List<String> permissions = new ArrayList<String>();
        if (checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
            permissions.add(Manifest.permission.BLUETOOTH_CONNECT);
        }
        if (checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN) != PackageManager.PERMISSION_GRANTED) {
            permissions.add(Manifest.permission.BLUETOOTH_SCAN);
        }
        if (!permissions.isEmpty()) {
            requestPermissions(permissions.toArray(new String[0]), REQ_PERMISSIONS);
        }
    }

    private boolean ensureBluetoothReady(boolean askToEnable) {
        if (!hasBluetoothPermission()) {
            requestBluetoothPermissionOnly();
            toastOnUi("Izinkan Nearby devices/Bluetooth dulu bro");
            return false;
        }
        BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
        if (adapter == null) {
            toastOnUi("HP ini tidak mendukung Bluetooth");
            return false;
        }
        if (!adapter.isEnabled()) {
            toastOnUi("Bluetooth HP belum aktif bro");
            if (askToEnable) {
                mainHandler.post(new Runnable() {
                    @Override
                    public void run() {
                        try {
                            startActivityForResult(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), REQ_ENABLE_BT);
                        } catch (Exception ignored) {
                        }
                    }
                });
            }
            return false;
        }
        return true;
    }

    private BluetoothDevice findPrinter() {
        if (!ensureBluetoothReady(false)) {
            return null;
        }
        BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
        if (adapter == null) {
            return null;
        }
        return findPrinterDevice(adapter, "");
    }

    private BluetoothDevice findPrinterDevice(BluetoothAdapter adapter, String address) {
        Set<BluetoothDevice> pairedDevices = adapter.getBondedDevices();
        if (pairedDevices == null || pairedDevices.isEmpty()) {
            return null;
        }

        String wantedAddress = address == null ? "" : address.trim();
        if (wantedAddress.length() > 0) {
            for (BluetoothDevice device : pairedDevices) {
                if (wantedAddress.equalsIgnoreCase(device.getAddress())) {
                    return device;
                }
            }
        }

        String preferred = DEFAULT_PRINTER_NAME.trim().toLowerCase(Locale.US);
        BluetoothDevice fallback = null;
        for (BluetoothDevice device : pairedDevices) {
            String name = safeDeviceName(device);
            String normalized = name.toLowerCase(Locale.US);
            if (preferred.length() > 0
                    && (normalized.equals(preferred)
                    || normalized.contains(preferred)
                    || preferred.contains(normalized))) {
                return device;
            }
            if (fallback == null
                    && (normalized.contains("rpp")
                    || normalized.contains("printer")
                    || normalized.contains("thermal")
                    || normalized.contains("pos")
                    || normalized.contains("58")
                    || normalized.contains("80")
                    || normalized.contains("mpt")
                    || normalized.contains("bt"))) {
                fallback = device;
            }
        }
        return fallback;
    }

    private boolean startPrint(String text) {
        return startPrint(text, true);
    }

    private boolean startPrint(String text, boolean askToEnable) {
        String finalText = normalizePrintText(text);
        if (finalText.trim().length() == 0) {
            if (askToEnable) {
                toastOnUi("Teks struk kosong");
            }
            return false;
        }
        if (!ensureBluetoothReady(askToEnable)) {
            return false;
        }
        new Thread(new Runnable() {
            @Override
            public void run() {
                doPrint(finalText, askToEnable);
            }
        }).start();
        return true;
    }

    private void doPrint(String text, boolean showPromptToast) {
        synchronized (printLock) {
            BluetoothSocket socket = null;
            OutputStream output = null;
            try {
                BluetoothDevice printer = findPrinter();
                if (printer == null) {
                    if (showPromptToast) {
                        toastOnUi("Printer belum ditemukan. Pairing dulu printer Bluetooth " + DEFAULT_PRINTER_NAME + ".");
                    }
                    return;
                }
                BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
                if (adapter != null) {
                    try {
                        adapter.cancelDiscovery();
                    } catch (SecurityException ignored) {
                    }
                }
                socket = printer.createRfcommSocketToServiceRecord(BLUETOOTH_SPP_UUID);
                socket.connect();
                output = socket.getOutputStream();
                output.write(new byte[]{0x1B, 0x40});
                output.write(new byte[]{0x1B, 0x74, 0x00});
                output.write(text.getBytes(StandardCharsets.UTF_8));
                if (!text.endsWith("\n")) {
                    output.write('\n');
                }
                output.write("\n\n\n".getBytes(StandardCharsets.UTF_8));
                output.flush();
                toastOnUi("Struk dikirim ke printer");
            } catch (SecurityException e) {
                if (showPromptToast) {
                    requestBluetoothPermissionOnly();
                }
                toastOnUi("Izin Bluetooth belum aktif bro");
            } catch (Exception e) {
                toastOnUi("Gagal cetak: " + (e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage()));
            } finally {
                try {
                    if (output != null) {
                        output.close();
                    }
                } catch (Exception ignored) {
                }
                try {
                    if (socket != null) {
                        socket.close();
                    }
                } catch (Exception ignored) {
                }
                try {
                    Thread.sleep(250);
                } catch (InterruptedException ignored) {
                }
            }
        }
    }

    private String normalizePrintText(String raw) {
        String text = String.valueOf(raw == null ? "" : raw)
                .replace("\\r\\n", "\n")
                .replace("\\n", "\n")
                .replace("\r\n", "\n")
                .replace("\r", "\n");
        return text.replaceAll("[\\p{Cntrl}&&[^\\n\\t]]", "");
    }

    private String payloadToText(String payload) {
        if (payload == null) {
            return "";
        }
        String trimmed = payload.trim();
        if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) {
            return payload;
        }
        try {
            JSONObject obj = new JSONObject(trimmed);
            String[] directKeys = {"escPosText", "receiptText", "plainText", "text", "body"};
            for (int i = 0; i < directKeys.length; i++) {
                String key = directKeys[i];
                if (obj.has(key) && obj.optString(key, "").trim().length() > 0) {
                    return obj.optString(key);
                }
            }
            String title = obj.optString("title", "STRUK");
            StringBuilder builder = new StringBuilder();
            if (title.trim().length() > 0) {
                builder.append(title).append('\n');
            }
            if (obj.has("createdAt")) {
                builder.append(obj.optString("createdAt")).append('\n');
            }
            builder.append("================================\n");
            JSONArray items = obj.optJSONArray("items");
            int totalQty = 0;
            if (items != null) {
                for (int i = 0; i < items.length(); i++) {
                    JSONObject item = items.optJSONObject(i);
                    if (item == null) {
                        continue;
                    }
                    String supplier = item.optString("supplierName", item.optString("supplier", ""));
                    String name = item.optString("name", item.optString("productName", ""));
                    String color = item.optString("colorName", item.optString("color", ""));
                    int qty = item.optInt("qty", item.optInt("quantity", 0));
                    String unit = item.optString("unit", "pcs");
                    if (supplier.trim().length() > 0) {
                        builder.append(supplier).append('\n');
                    }
                    builder.append(name);
                    if (color.trim().length() > 0) {
                        builder.append(" - ").append(color);
                    }
                    if (qty > 0) {
                        builder.append(" x ").append(qty).append(' ').append(unit);
                        totalQty += qty;
                    }
                    String note = item.optString("note", "");
                    if (note.trim().length() > 0) {
                        builder.append("\nCatatan: ").append(note);
                    }
                    builder.append("\n--------------------------------\n");
                }
            }
            if (totalQty > 0) {
                builder.append("Total pcs: ").append(totalQty).append('\n');
            }
            builder.append("\n\n");
            return builder.toString();
        } catch (Exception ignored) {
            return payload;
        }
    }

    private String safeDeviceName(BluetoothDevice device) {
        if (device == null) {
            return DEFAULT_PRINTER_NAME;
        }
        try {
            String name = device.getName();
            if (name != null && name.trim().length() > 0) {
                return name.trim();
            }
            String addr = device.getAddress();
            return addr != null ? addr : DEFAULT_PRINTER_NAME;
        } catch (SecurityException e) {
            return DEFAULT_PRINTER_NAME;
        }
    }

    private String readAssetGithubLink() {
        try {
            InputStream is = getAssets().open("github_link.txt");
            BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8));
            String line = reader.readLine();
            reader.close();
            if (line != null && line.trim().startsWith("http")) {
                return line.trim();
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private File otaAssetsDir() {
        File dir = new File(getFilesDir(), OTA_ASSETS_FOLDER);
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return dir;
    }

    private boolean hasCachedOtaAssets() {
        File dir = new File(getFilesDir(), OTA_ASSETS_FOLDER);
        if (!dir.isDirectory()) {
            return false;
        }
        String[] list = dir.list();
        return list != null && list.length > 0;
    }

    private long getCurrentApkVersionCode() {
        try {
            PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return info.getLongVersionCode();
            }
            return info.versionCode;
        } catch (Exception e) {
            return 0L;
        }
    }

    private void syncApkOtaVersionState() {
        long currentVersion = getCurrentApkVersionCode();
        if (currentVersion <= 0L) {
            return;
        }
        long savedVersion = prefs.getLong(PREF_OTA_APK_VERSION, -1L);
        if (savedVersion != currentVersion) {
            try {
                clearDirectory(otaAssetsDir());
            } catch (Exception ignored) {
            }
            prefs.edit()
                    .remove(PREF_GITHUB_LAST_SHA)
                    .putLong(PREF_OTA_APK_VERSION, currentVersion)
                    .apply();
        }
    }

    private WebResourceResponse interceptOtaAsset(String url) {
        if (url == null || !url.startsWith("file:///android_asset/")) {
            return null;
        }
        try {
            String rel = url.substring("file:///android_asset/".length());
            int q = rel.indexOf('?');
            if (q >= 0) rel = rel.substring(0, q);
            int hash = rel.indexOf('#');
            if (hash >= 0) rel = rel.substring(0, hash);
            rel = rel.trim();
            if (rel.length() == 0 || rel.contains("..") || "github_link.txt".equalsIgnoreCase(rel)) {
                return null;
            }
            File root = otaAssetsDir();
            File target = new File(root, rel);
            String rootPath = root.getCanonicalPath() + File.separator;
            if (!target.getCanonicalPath().startsWith(rootPath) || !target.isFile() || !target.canRead()) {
                return null;
            }
            String mime = guessAssetMime(rel);
            String encoding = guessAssetEncoding(mime);
            Map<String, String> headers = new HashMap<String, String>();
            headers.put("Cache-Control", "no-store");
            return new WebResourceResponse(mime, encoding, 200, "OK", headers, new FileInputStream(target));
        } catch (Exception ignored) {
            return null;
        }
    }

    private String guessAssetMime(String relPath) {
        String lower = relPath.toLowerCase(Locale.US);
        if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
        if (lower.endsWith(".js")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".mp3")) return "audio/mpeg";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    private String guessAssetEncoding(String mime) {
        if (mime != null && (mime.startsWith("text/")
                || "application/javascript".equals(mime)
                || "application/json".equals(mime)
                || "image/svg+xml".equals(mime))) {
            return "UTF-8";
        }
        return null;
    }

    private String fetchGithubBranchSha(String owner, String repo, String branch) throws Exception {
        String apiUrl = "https://api.github.com/repos/" + owner + "/" + repo + "/commits/" + branch;
        HttpURLConnection conn = (HttpURLConnection) new URI(apiUrl).toURL().openConnection();
        conn.setInstanceFollowRedirects(true);
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(12000);
        conn.setRequestProperty("User-Agent", "Samdex-Display-Android");
        conn.setRequestProperty("Accept", "application/vnd.github.sha");
        try {
            int code = conn.getResponseCode();
            if (code >= 200 && code < 300) {
                String sha = readStream(conn.getInputStream()).trim();
                if (sha.length() >= 7 && sha.length() <= 64 && !sha.contains("{")) {
                    return sha;
                }
            }
            return null;
        } finally {
            conn.disconnect();
        }
    }

    private String sha256Stream(InputStream stream) throws Exception {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[8192];
            int n;
            while ((n = stream.read(buf)) != -1) {
                md.update(buf, 0, n);
            }
            byte[] digest = md.digest();
            StringBuilder sb = new StringBuilder(digest.length * 2);
            for (int i = 0; i < digest.length; i++) {
                sb.append(String.format(Locale.US, "%02x", digest[i] & 0xff));
            }
            return sb.toString();
        } finally {
            try {
                stream.close();
            } catch (Exception ignored) {
            }
        }
    }

    private String sha256File(File file) {
        if (file == null || !file.isFile()) {
            return "";
        }
        try {
            return sha256Stream(new FileInputStream(file));
        } catch (Exception e) {
            return "";
        }
    }

    private String sha256BundledAsset(String relName) {
        try {
            return sha256Stream(getAssets().open(relName));
        } catch (Exception e) {
            return "";
        }
    }

    private File locateExtractedAssetsRoot(File stagingRoot) {
        File[] topEntries = stagingRoot.listFiles();
        if (topEntries != null) {
            for (int i = 0; i < topEntries.length; i++) {
                if (topEntries[i].isDirectory()) {
                    File androidAssets = new File(topEntries[i], "app/src/main/assets");
                    if (new File(androidAssets, "index.html").isFile()) {
                        return androidAssets;
                    }
                }
            }
        }
        File directAssets = new File(stagingRoot, "app/src/main/assets");
        if (new File(directAssets, "index.html").isFile()) {
            return directAssets;
        }
        File fallbackIndex = findIndexFile(stagingRoot);
        return fallbackIndex != null ? fallbackIndex.getParentFile() : null;
    }

    private void syncGithubAssetsInBackground(final String rawLink) {
        if (githubSyncInFlight) {
            return;
        }
        githubSyncInFlight = true;
        new Thread(new Runnable() {
            @Override
            public void run() {
                File tempZip = new File(getCacheDir(), "github_ota.zip");
                File staging = new File(getFilesDir(), "github_ota_staging");
                try {
                    String link = normalizeUrl(rawLink);
                    GithubInfo github = parseGithub(link);
                    if (github == null) {
                        return;
                    }

                    List<String> branches = new ArrayList<String>();
                    if (github.branch != null && github.branch.length() > 0) {
                        branches.add(github.branch);
                    } else {
                        branches.add("main");
                        branches.add("master");
                    }

                    String chosenBranch = null;
                    String remoteSha = null;
                    for (int i = 0; i < branches.size(); i++) {
                        String b = branches.get(i);
                        try {
                            String sha = fetchGithubBranchSha(github.owner, github.repo, b);
                            if (sha != null) {
                                chosenBranch = b;
                                remoteSha = sha;
                                break;
                            }
                        } catch (Exception ignored) {
                        }
                    }

                    if (chosenBranch == null || remoteSha == null) {
                        android.util.Log.i("SamdexOTA", "GitHub branch/SHA tidak terbaca, pakai aset lokal.");
                        return;
                    }

                    String lastSha = prefs.getString(PREF_GITHUB_LAST_SHA, "");
                    if (remoteSha.equals(lastSha)) {
                        android.util.Log.i("SamdexOTA", "Aset GitHub sudah sinkron pada commit " + remoteSha);
                        setStatus("Aset GitHub sudah versi terbaru");
                        return;
                    }

                    String zipUrl = "https://github.com/" + github.owner + "/" + github.repo
                            + "/archive/refs/heads/" + chosenBranch + ".zip";
                    downloadToFile(zipUrl, tempZip);

                    unzipZipToDirectory(tempZip, staging);
                    File remoteAssetsRoot = locateExtractedAssetsRoot(staging);
                    if (remoteAssetsRoot == null) {
                        android.util.Log.w("SamdexOTA", "Folder assets tidak ditemukan di arsip GitHub.");
                        return;
                    }

                    File[] remoteFiles = remoteAssetsRoot.listFiles();
                    if (remoteFiles == null) {
                        return;
                    }

                    File otaDir = otaAssetsDir();
                    boolean anyChangedFromActive = false;
                    List<File> overrideFiles = new ArrayList<File>();

                    for (int i = 0; i < remoteFiles.length; i++) {
                        File rf = remoteFiles[i];
                        if (!rf.isFile()) {
                            continue;
                        }
                        String name = rf.getName();
                        if ("github_link.txt".equalsIgnoreCase(name)) {
                            continue;
                        }
                        String remoteHash = sha256File(rf);
                        String bundledHash = sha256BundledAsset(name);
                        File existingOta = new File(otaDir, name);
                        String activeHash = existingOta.isFile() ? sha256File(existingOta) : bundledHash;

                        if (!remoteHash.equals(activeHash)) {
                            anyChangedFromActive = true;
                        }
                        if (!remoteHash.equals(bundledHash)) {
                            overrideFiles.add(rf);
                        }
                    }

                    if (!anyChangedFromActive) {
                        prefs.edit().putString(PREF_GITHUB_LAST_SHA, remoteSha).apply();
                        android.util.Log.i("SamdexOTA", "Aset lokal identik dengan GitHub commit " + remoteSha);
                        setStatus("Aset lokal sama dengan GitHub");
                        return;
                    }

                    clearDirectory(otaDir);
                    for (int i = 0; i < overrideFiles.size(); i++) {
                        File src = overrideFiles.get(i);
                        File dst = new File(otaDir, src.getName());
                        InputStream in = new FileInputStream(src);
                        OutputStream out = new FileOutputStream(dst);
                        try {
                            copy(in, out);
                        } finally {
                            out.close();
                            in.close();
                        }
                    }
                    prefs.edit().putString(PREF_GITHUB_LAST_SHA, remoteSha).apply();
                    android.util.Log.i("SamdexOTA", "Update OTA diterapkan (" + overrideFiles.size() + " file) commit " + remoteSha);

                    mainHandler.post(new Runnable() {
                        @Override
                        public void run() {
                            if (webView == null) {
                                return;
                            }
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
                                webView.evaluateJavascript("Boolean(window.__samdexSlideshowRunning)", new ValueCallback<String>() {
                                    @Override
                                    public void onReceiveValue(String value) {
                                        String clean = String.valueOf(value).replace("\"", "").trim();
                                        if ("true".equalsIgnoreCase(clean)) {
                                            setStatus("Update GitHub siap - aktif saat slideshow ditutup");
                                            toast("Update GitHub siap (aktif saat tutup slideshow)");
                                        } else {
                                            webView.loadUrl("file:///android_asset/index.html");
                                            toast("Tampilan diperbarui dari GitHub");
                                        }
                                    }
                                });
                            } else {
                                webView.loadUrl("file:///android_asset/index.html");
                                toast("Tampilan diperbarui dari GitHub");
                            }
                        }
                    });
                } catch (Exception e) {
                    android.util.Log.w("SamdexOTA", "Cek update GitHub dilewati: " + e.getMessage());
                    setStatus("Cek update GitHub dilewati: " + e.getMessage());
                } finally {
                    githubSyncInFlight = false;
                    try {
                        if (tempZip.exists()) tempZip.delete();
                        if (staging.exists()) deleteRecursively(staging);
                    } catch (Exception ignored) {
                    }
                }
            }
        }).start();
    }

    private void loadCurrentApp() {
        syncApkOtaVersionState();
        final String githubLink = readAssetGithubLink();
        if (githubLink != null) {
            webView.loadUrl("file:///android_asset/index.html");
            setStatus(hasCachedOtaAssets()
                    ? "Aktif: aset GitHub tersimpan"
                    : "Aktif: bawaan dari assets Android");
            syncGithubAssetsInBackground(githubLink);
            return;
        }

        String type = prefs.getString(PREF_SOURCE_TYPE, SOURCE_BUILTIN);
        if (SOURCE_HTML.equals(type)) {
            File html = new File(currentAppDir(), "index.html");
            if (html.exists()) {
                loadFile(html);
            } else {
                loadBuiltin();
            }
            return;
        }
        if (SOURCE_ZIP.equals(type)) {
            File index = indexFileFromPrefs();
            if (index != null && index.exists()) {
                loadFile(index);
            } else {
                loadBuiltin();
            }
            return;
        }
        if (SOURCE_LINK.equals(type)) {
            final String link = prefs.getString(PREF_LINK, "");
            if (link.trim().length() == 0) {
                loadBuiltin();
                return;
            }
            runBackground("Memuat link...", new BackgroundTask() {
                @Override
                public void run() throws Exception {
                    applyLinkSource(link, false);
                }
            });
            return;
        }
        loadBuiltin();
    }

    private void loadBuiltin() {
        prefs.edit().putString(PREF_SOURCE_TYPE, SOURCE_BUILTIN).apply();
        webView.loadUrl("file:///android_asset/index.html");
        setStatus("Aktif: bawaan dari assets Android");
    }

    private void showAdminDialog() {
        final Dialog dialog = new Dialog(this);
        ScrollView scrollView = new ScrollView(this);
        LinearLayout body = new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setPadding(dp(18), dp(16), dp(18), dp(18));
        scrollView.addView(body);

        TextView heading = new TextView(this);
        heading.setText("Pengelola Aplikasi HTML");
        heading.setTextColor(Color.rgb(17, 24, 39));
        heading.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        heading.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        body.addView(heading);

        TextView info = mutedText("Sumber terakhir yang dipilih akan dipakai otomatis saat aplikasi dibuka lagi.");
        body.addView(info);

        body.addView(sectionTitle("Sumber aplikasi"));
        Button builtin = fullButton("Pakai aset bawaan");
        builtin.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                loadBuiltin();
                dialog.dismiss();
            }
        });
        body.addView(builtin);

        final EditText linkInput = editText("Link web, raw HTML, atau repo GitHub", 1);
        linkInput.setText(prefs.getString(PREF_LINK, ""));
        linkInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        body.addView(linkInput);

        Button useLink = fullButton("Gunakan link / GitHub");
        useLink.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                final String link = linkInput.getText().toString();
                runBackground("Memproses link...", new BackgroundTask() {
                    @Override
                    public void run() throws Exception {
                        applyLinkSource(link, true);
                    }
                });
                dialog.dismiss();
            }
        });
        body.addView(useLink);

        final EditText htmlInput = editText("Tempel kode HTML lengkap di sini", 8);
        body.addView(htmlInput);

        Button useHtml = fullButton("Simpan HTML tempel");
        useHtml.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                final String html = htmlInput.getText().toString();
                runBackground("Menyimpan HTML...", new BackgroundTask() {
                    @Override
                    public void run() throws Exception {
                        applyHtmlSource(html, true);
                    }
                });
                dialog.dismiss();
            }
        });
        body.addView(useHtml);

        Button importZip = fullButton("Import aplikasi ZIP");
        importZip.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                pickZipFile();
                dialog.dismiss();
            }
        });
        body.addView(importZip);

        body.addView(sectionTitle("Kontrol WiFi Anak"));
        Button wifiControl = fullButton("Kontrol WiFi Anak TP-Link");
        wifiControl.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                dialog.dismiss();
                showRouterControlDialog();
            }
        });
        body.addView(wifiControl);
        body.addView(mutedText("Tambah perangkat dari DHCP Client List, buat Host MAC, buat Rule blokir, cek status, dan logout router."));

        body.addView(sectionTitle("Supabase"));
        body.addView(mutedText("Supabase menyimpan source aplikasi saja: link, HTML, atau ZIP dalam bentuk teks Base64."));

        final EditText supabaseUrl = editText("Supabase URL, contoh https://xxxxx.supabase.co", 1);
        supabaseUrl.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        supabaseUrl.setText(prefs.getString(PREF_SUPABASE_URL, DEFAULT_SUPABASE_URL));
        body.addView(supabaseUrl);

        final EditText supabaseKey = editText("Supabase anon key", 2);
        supabaseKey.setText(normalizeSupabaseAnonKey(prefs.getString(PREF_SUPABASE_KEY, DEFAULT_SUPABASE_ANON_KEY)));
        body.addView(supabaseKey);

        final EditText tableName = editText("Nama tabel", 1);
        tableName.setText(prefs.getString(PREF_SUPABASE_TABLE, DEFAULT_SUPABASE_TABLE));
        body.addView(tableName);

        TextView appIdentity = mutedText("Data Supabase akan disimpan otomatis untuk: "
                + getAppName() + " / " + getPackageName());
        body.addView(appIdentity);

        Button saveSettings = fullButton("Simpan pengaturan Supabase");
        saveSettings.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                saveSupabaseSettings(supabaseUrl, supabaseKey, tableName);
                toast("Pengaturan Supabase tersimpan.");
            }
        });
        body.addView(saveSettings);

        LinearLayout supabaseActions = new LinearLayout(this);
        supabaseActions.setOrientation(LinearLayout.HORIZONTAL);
        body.addView(supabaseActions, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        Button saveRemote = fullButton("Simpan ke Supabase");
        saveRemote.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                saveSupabaseSettings(supabaseUrl, supabaseKey, tableName);
                runBackground("Menyimpan ke Supabase...", new BackgroundTask() {
                    @Override
                    public void run() throws Exception {
                        saveCurrentToSupabase();
                    }
                });
                dialog.dismiss();
            }
        });
        supabaseActions.addView(saveRemote, new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        Button loadRemote = fullButton("Load dari Supabase");
        loadRemote.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                saveSupabaseSettings(supabaseUrl, supabaseKey, tableName);
                runBackground("Mengambil dari Supabase...", new BackgroundTask() {
                    @Override
                    public void run() throws Exception {
                        loadFromSupabase();
                    }
                });
                dialog.dismiss();
            }
        });
        supabaseActions.addView(loadRemote, new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1));

        body.addView(sectionTitle("Izin aplikasi"));
        Button permissions = fullButton("Minta izin Bluetooth, GPS, dan storage");
        permissions.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                requestRuntimePermissions();
            }
        });
        body.addView(permissions);

        Button close = fullButton("Tutup");
        close.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                dialog.dismiss();
            }
        });
        body.addView(close);

        dialog.setContentView(scrollView);
        dialog.show();
        if (dialog.getWindow() != null) {
            dialog.getWindow().setLayout((int) (getResources().getDisplayMetrics().widthPixels * 0.95),
                    ViewGroup.LayoutParams.WRAP_CONTENT);
        }
    }

    private void saveSupabaseSettings(EditText url, EditText key, EditText table) {
        prefs.edit()
                .putString(PREF_SUPABASE_URL, url.getText().toString().trim())
                .putString(PREF_SUPABASE_KEY, normalizeSupabaseAnonKey(key.getText().toString()))
                .putString(PREF_SUPABASE_TABLE, table.getText().toString().trim())
                .apply();
    }

    private void showRouterControlDialog() {
        final Dialog dialog = new Dialog(this);
        ScrollView scrollView = new ScrollView(this);
        LinearLayout body = new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setPadding(dp(18), dp(16), dp(18), dp(18));
        scrollView.addView(body);

        TextView heading = new TextView(this);
        heading.setText("Kontrol WiFi Anak TP-Link");
        heading.setTextColor(Color.rgb(17, 24, 39));
        heading.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        heading.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        body.addView(heading);
        body.addView(mutedText("Native request untuk TP-Link WR840N: DHCP Client List, Host MAC, Rule blokir, dan logout router."));

        final EditText ipInput = editText("IP Router", 1);
        ipInput.setText(prefs.getString(PREF_ROUTER_IP, DEFAULT_ROUTER_IP));
        body.addView(ipInput);

        final EditText usernameInput = editText("Username router", 1);
        usernameInput.setText(prefs.getString(PREF_ROUTER_USERNAME, DEFAULT_ROUTER_USERNAME));
        body.addView(usernameInput);

        final EditText passwordInput = editText("Password router", 1);
        passwordInput.setText(prefs.getString(PREF_ROUTER_PASSWORD, DEFAULT_ROUTER_PASSWORD));
        passwordInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        body.addView(passwordInput);

        final EditText scheduleInput = editText("Nama schedule router", 1);
        scheduleInput.setText(prefs.getString(PREF_ROUTER_SCHEDULE, DEFAULT_ROUTER_SCHEDULE));
        body.addView(scheduleInput);

        final EditText ruleNoInput = editText("Nomor RULE untuk edit manual", 1);
        ruleNoInput.setText(prefs.getString(PREF_ROUTER_RULE_NO, "5"));
        ruleNoInput.setInputType(InputType.TYPE_CLASS_NUMBER);
        body.addView(ruleNoInput);

        final EditText ruleNameInput = editText("Nama rule manual", 1);
        ruleNameInput.setText(prefs.getString(PREF_ROUTER_RULE_NAME, DEFAULT_ROUTER_RULE_NAME));
        body.addView(ruleNameInput);

        final EditText hostRefInput = editText("Nama Host router manual", 1);
        hostRefInput.setText(prefs.getString(PREF_ROUTER_HOST_REF, DEFAULT_ROUTER_HOST_REF));
        body.addView(hostRefInput);

        final TextView output = mutedText("Status router akan muncul di sini.");
        output.setSingleLine(false);
        output.setMinLines(8);
        output.setTextColor(Color.rgb(31, 41, 55));
        output.setBackgroundColor(Color.rgb(247, 244, 237));
        output.setPadding(dp(10), dp(10), dp(10), dp(10));
        body.addView(output, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        Button save = fullButton("Simpan Setting Router");
        save.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                saveRouterSettings(ipInput, usernameInput, passwordInput, scheduleInput,
                        ruleNoInput, ruleNameInput, hostRefInput);
                output.setText("Setting router tersimpan.");
            }
        });
        body.addView(save);

        Button dhcp = fullButton("Cek DHCP Client & Centang Perangkat");
        dhcp.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                saveRouterSettings(ipInput, usernameInput, passwordInput, scheduleInput,
                        ruleNoInput, ruleNameInput, hostRefInput);
                final RouterPanelConfig config = routerPanelConfig(ipInput, usernameInput, passwordInput,
                        scheduleInput, ruleNoInput, ruleNameInput, hostRefInput);
                runRouterBackground("Mengambil DHCP Client List...", output, new RouterResultTask() {
                    @Override
                    public String run() throws Exception {
                        RouterHttpResult result = routerDhcpClientList(config.ip, config.username, config.password);
                        final JSONArray devices = parseRouterRecordResponse(result.response);
                        mainHandler.post(new Runnable() {
                            @Override
                            public void run() {
                                showDhcpDevicePicker(devices, config, output);
                            }
                        });
                        return routerResultText("DHCP Client List", result) + "\n\nPerangkat terbaca: " + devices.length()
                                + "\nCentang perangkat dari popup untuk dibuatkan Host + Rule sekaligus.";
                    }
                });
            }
        });
        body.addView(dhcp);

        Button block = fullButton("BLOKIR Rule Manual");
        block.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                saveRouterSettings(ipInput, usernameInput, passwordInput, scheduleInput,
                        ruleNoInput, ruleNameInput, hostRefInput);
                final RouterPanelConfig config = routerPanelConfig(ipInput, usernameInput, passwordInput,
                        scheduleInput, ruleNoInput, ruleNameInput, hostRefInput);
                runRouterBackground("Mengaktifkan rule manual...", output, new RouterResultTask() {
                    @Override
                    public String run() throws Exception {
                        RouterHttpResult result = routerToggleRule(config.ip, config.username, config.password,
                                config.ruleNo, config.ruleName, config.hostRef, config.scheduleRef, true);
                        return routerResultText("BLOKIR / enable=1", result);
                    }
                });
            }
        });
        body.addView(block);

        Button unblock = fullButton("BUKA BLOKIR Rule Manual");
        unblock.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                saveRouterSettings(ipInput, usernameInput, passwordInput, scheduleInput,
                        ruleNoInput, ruleNameInput, hostRefInput);
                final RouterPanelConfig config = routerPanelConfig(ipInput, usernameInput, passwordInput,
                        scheduleInput, ruleNoInput, ruleNameInput, hostRefInput);
                runRouterBackground("Menonaktifkan rule manual...", output, new RouterResultTask() {
                    @Override
                    public String run() throws Exception {
                        RouterHttpResult result = routerToggleRule(config.ip, config.username, config.password,
                                config.ruleNo, config.ruleName, config.hostRef, config.scheduleRef, false);
                        return routerResultText("BUKA BLOKIR / enable=0", result);
                    }
                });
            }
        });
        body.addView(unblock);

        Button status = fullButton("Cek Rules Access Control");
        status.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                final RouterPanelConfig config = routerPanelConfig(ipInput, usernameInput, passwordInput,
                        scheduleInput, ruleNoInput, ruleNameInput, hostRefInput);
                runRouterBackground("Mengecek daftar rule...", output, new RouterResultTask() {
                    @Override
                    public String run() throws Exception {
                        RouterHttpResult result = routerRuleList(config.ip, config.username, config.password);
                        return routerResultText("Access Control Rules", result);
                    }
                });
            }
        });
        body.addView(status);

        Button hosts = fullButton("Cek Host Terdaftar");
        hosts.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                final RouterPanelConfig config = routerPanelConfig(ipInput, usernameInput, passwordInput,
                        scheduleInput, ruleNoInput, ruleNameInput, hostRefInput);
                runRouterBackground("Mengecek daftar Host...", output, new RouterResultTask() {
                    @Override
                    public String run() throws Exception {
                        RouterHttpResult result = routerInternalHostList(config.ip, config.username, config.password);
                        return routerResultText("Internal Host List", result);
                    }
                });
            }
        });
        body.addView(hosts);

        Button blockedMacs = fullButton("Lihat / Buka MAC Yang Diblokir");
        blockedMacs.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                saveRouterSettings(ipInput, usernameInput, passwordInput, scheduleInput,
                        ruleNoInput, ruleNameInput, hostRefInput);
                final RouterPanelConfig config = routerPanelConfig(ipInput, usernameInput, passwordInput,
                        scheduleInput, ruleNoInput, ruleNameInput, hostRefInput);
                showBlockedRulesManager(config, output);
            }
        });
        body.addView(blockedMacs);

        Button openRouter = fullButton("Buka Router di Chrome");
        openRouter.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openExternalUrl("http://" + normalizeRouterIp(ipInput.getText().toString()) + "/");
            }
        });
        body.addView(openRouter);

        Button logout = fullButton("Logout Router");
        logout.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                final RouterPanelConfig config = routerPanelConfig(ipInput, usernameInput, passwordInput,
                        scheduleInput, ruleNoInput, ruleNameInput, hostRefInput);
                runRouterBackground("Logout router...", output, new RouterResultTask() {
                    @Override
                    public String run() throws Exception {
                        RouterHttpResult result = routerLogout(config.ip, config.username, config.password);
                        return routerResultText("Logout Router", result);
                    }
                });
            }
        });
        body.addView(logout);

        Button close = fullButton("Tutup");
        close.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                dialog.dismiss();
            }
        });
        body.addView(close);

        dialog.setContentView(scrollView);
        dialog.show();
        if (dialog.getWindow() != null) {
            dialog.getWindow().setLayout((int) (getResources().getDisplayMetrics().widthPixels * 0.95),
                    ViewGroup.LayoutParams.WRAP_CONTENT);
        }
    }

    private void saveRouterSettings(EditText ip, EditText username, EditText password,
                                    EditText schedule, EditText ruleNo, EditText ruleName,
                                    EditText hostRef) {
        prefs.edit()
                .putString(PREF_ROUTER_IP, normalizeRouterIp(ip.getText().toString()))
                .putString(PREF_ROUTER_USERNAME, valueOrDefault(username.getText().toString(), DEFAULT_ROUTER_USERNAME))
                .putString(PREF_ROUTER_PASSWORD, valueOrDefault(password.getText().toString(), DEFAULT_ROUTER_PASSWORD))
                .putString(PREF_ROUTER_SCHEDULE, valueOrDefault(schedule.getText().toString(), DEFAULT_ROUTER_SCHEDULE))
                .putString(PREF_ROUTER_RULE_NO, valueOrDefault(ruleNo.getText().toString(), "5"))
                .putString(PREF_ROUTER_RULE_NAME, valueOrDefault(ruleName.getText().toString(), DEFAULT_ROUTER_RULE_NAME))
                .putString(PREF_ROUTER_HOST_REF, valueOrDefault(hostRef.getText().toString(), DEFAULT_ROUTER_HOST_REF))
                .apply();
    }

    private RouterPanelConfig routerPanelConfig(EditText ip, EditText username, EditText password,
                                                EditText schedule, EditText ruleNo, EditText ruleName,
                                                EditText hostRef) {
        RouterPanelConfig config = new RouterPanelConfig();
        config.ip = normalizeRouterIp(ip.getText().toString());
        config.username = valueOrDefault(username.getText().toString(), DEFAULT_ROUTER_USERNAME);
        config.password = valueOrDefault(password.getText().toString(), DEFAULT_ROUTER_PASSWORD);
        config.scheduleRef = valueOrDefault(schedule.getText().toString(), DEFAULT_ROUTER_SCHEDULE);
        config.ruleNo = valueOrDefault(ruleNo.getText().toString(), "5");
        config.ruleName = valueOrDefault(ruleName.getText().toString(), DEFAULT_ROUTER_RULE_NAME);
        config.hostRef = valueOrDefault(hostRef.getText().toString(), DEFAULT_ROUTER_HOST_REF);
        return config;
    }

    private void showDhcpDevicePicker(final JSONArray devices, final RouterPanelConfig config,
                                      final TextView output) {
        if (devices.length() == 0) {
            output.setText("DHCP Client List kosong atau belum terbaca.");
            return;
        }
        final String[] labels = new String[devices.length()];
        final boolean[] selected = new boolean[devices.length()];
        for (int i = 0; i < devices.length(); i++) {
            JSONObject item = devices.optJSONObject(i);
            String name = item == null ? "Perangkat" : item.optString("hostName", "Perangkat");
            String ip = item == null ? "" : item.optString("IPAddress", "");
            String mac = item == null ? "" : item.optString("MACAddress", "");
            labels[i] = name + "\n" + ip + "  |  " + mac;
        }
        new AlertDialog.Builder(MainActivity.this)
                .setTitle("Centang perangkat anak")
                .setMultiChoiceItems(labels, selected, new android.content.DialogInterface.OnMultiChoiceClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface dialog, int which, boolean isChecked) {
                        selected[which] = isChecked;
                    }
                })
                .setPositiveButton("Buat + Blokir Dipilih", new android.content.DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface dialog, int which) {
                        int count = 0;
                        for (int i = 0; i < selected.length; i++) {
                            if (selected[i]) {
                                count++;
                            }
                        }
                        if (count == 0) {
                            output.setText("Belum ada perangkat yang dicentang.");
                            toast("Centang perangkat anak dulu bro.");
                            return;
                        }
                        createHostsAndRulesForSelectedDevices(devices, selected, config, output);
                    }
                })
                .setNeutralButton("Pilih 1 Manual", new android.content.DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface dialog, int which) {
                        showSingleDhcpDevicePicker(devices, config, output);
                    }
                })
                .setNegativeButton("Batal", null)
                .show();
    }

    private void showSingleDhcpDevicePicker(final JSONArray devices, final RouterPanelConfig config,
                                            final TextView output) {
        final String[] labels = new String[devices.length()];
        for (int i = 0; i < devices.length(); i++) {
            JSONObject item = devices.optJSONObject(i);
            String name = item == null ? "Perangkat" : item.optString("hostName", "Perangkat");
            String ip = item == null ? "" : item.optString("IPAddress", "");
            String mac = item == null ? "" : item.optString("MACAddress", "");
            labels[i] = name + "\n" + ip + "  |  " + mac;
        }
        new AlertDialog.Builder(MainActivity.this)
                .setTitle("Pilih 1 perangkat")
                .setItems(labels, new android.content.DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface dialog, int which) {
                        JSONObject selectedDevice = devices.optJSONObject(which);
                        if (selectedDevice != null) {
                            showAddHostAndRuleDialog(selectedDevice, config, output);
                        }
                    }
                })
                .setNegativeButton("Batal", null)
                .show();
    }

    private void showBlockedRulesManager(final RouterPanelConfig config, final TextView output) {
        runRouterBackground("Mengecek MAC yang sedang diblokir...", output, new RouterResultTask() {
            @Override
            public String run() throws Exception {
                RouterHttpResult rules = routerRuleList(config.ip, config.username, config.password);
                RouterHttpResult hosts = routerInternalHostList(config.ip, config.username, config.password);
                final JSONArray ruleItems = parseRouterRecordResponse(rules.response);
                final JSONArray hostItems = parseRouterRecordResponse(hosts.response);
                final String summary = buildBlockedMacSummary(ruleItems, hostItems, rules.code, hosts.code);
                mainHandler.post(new Runnable() {
                    @Override
                    public void run() {
                        showBlockedRuleActionDialog(config, ruleItems, hostItems, output);
                    }
                });
                return summary + "\n\nPopup pilihan rule dibuka. Pilih rule lalu tekan BUKA/BLOKIR, jadi tidak perlu isi manual lagi.";
            }
        });
    }

    private void showBlockedRuleActionDialog(final RouterPanelConfig config, final JSONArray rules,
                                             final JSONArray hosts, final TextView output) {
        final List<JSONObject> candidates = new ArrayList<JSONObject>();
        List<String> labelList = new ArrayList<String>();
        for (int i = 0; i < rules.length(); i++) {
            JSONObject rule = rules.optJSONObject(i);
            if (rule == null || !isAccessBlockRule(rule)) {
                continue;
            }
            candidates.add(rule);
            String ruleNo = valueOrDefault(rule.optString("_index", ""), "?");
            String ruleName = valueOrDefault(rule.optString("ruleName", ""), "Rule_" + ruleNo);
            String hostRef = valueOrDefault(rule.optString("internalHostRef", ""), "-");
            String scheduleRef = valueOrDefault(rule.optString("scheduleRef", ""), "-");
            String enabled = rule.optString("enable", "0").trim();
            JSONObject host = findHostByEntryName(hosts, hostRef);
            String mac = host == null ? "MAC belum ketemu" : valueOrDefault(host.optString("mac", ""), "MAC kosong");
            String status = "1".equals(enabled) ? "AKTIF / DIBLOKIR" : "NONAKTIF / DIBUKA";
            labelList.add(status + "\n#" + ruleNo + "  " + ruleName
                    + "\nHost: " + hostRef
                    + "\nMAC : " + mac.toUpperCase(Locale.US)
                    + "\nJadwal: " + scheduleRef);
        }
        if (candidates.isEmpty()) {
            new AlertDialog.Builder(MainActivity.this)
                    .setTitle("Belum ada rule blokir")
                    .setMessage("Router belum punya rule blokir yang terbaca. Buat dari DHCP Client dulu.")
                    .setPositiveButton("OK", null)
                    .show();
            return;
        }
        final String[] labels = labelList.toArray(new String[0]);
        new AlertDialog.Builder(MainActivity.this)
                .setTitle("Pilih MAC / Rule")
                .setItems(labels, new android.content.DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface dialog, int which) {
                        JSONObject rule = candidates.get(which);
                        showRuleActionConfirm(config, rule, hosts, output);
                    }
                })
                .setNegativeButton("Tutup", null)
                .show();
    }

    private void showRuleActionConfirm(final RouterPanelConfig config, final JSONObject rule,
                                       final JSONArray hosts, final TextView output) {
        String enabled = rule.optString("enable", "0").trim();
        final boolean newEnable = !"1".equals(enabled);
        String ruleNo = valueOrDefault(rule.optString("_index", ""), "?");
        String ruleName = valueOrDefault(rule.optString("ruleName", ""), "Rule_" + ruleNo);
        String hostRef = valueOrDefault(rule.optString("internalHostRef", ""), "-");
        String scheduleRef = valueOrDefault(rule.optString("scheduleRef", ""), "-");
        JSONObject host = findHostByEntryName(hosts, hostRef);
        String mac = host == null ? "MAC belum ketemu" : valueOrDefault(host.optString("mac", ""), "MAC kosong");
        String actionText = newEnable ? "BLOKIR perangkat ini" : "BUKA BLOKIR perangkat ini";
        String message = "Rule: #" + ruleNo + " " + ruleName
                + "\nHost: " + hostRef
                + "\nMAC : " + mac.toUpperCase(Locale.US)
                + "\nJadwal: " + scheduleRef
                + "\nStatus sekarang: " + ("1".equals(enabled) ? "DIBLOKIR" : "DIBUKA")
                + "\n\nAksi: " + actionText;
        new AlertDialog.Builder(MainActivity.this)
                .setTitle(actionText)
                .setMessage(message)
                .setPositiveButton(actionText, new android.content.DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface dialog, int which) {
                        toggleRuleFromRecord(config, rule, newEnable, output);
                    }
                })
                .setNegativeButton("Batal", null)
                .show();
    }

    private void toggleRuleFromRecord(final RouterPanelConfig config, final JSONObject rule,
                                      final boolean enable, final TextView output) {
        runRouterBackground(enable ? "Mengaktifkan blokir..." : "Membuka blokir...", output, new RouterResultTask() {
            @Override
            public String run() throws Exception {
                RouterHttpResult toggle = routerToggleRuleFromRecord(config.ip, config.username, config.password, rule, enable);
                RouterHttpResult rules = routerRuleList(config.ip, config.username, config.password);
                RouterHttpResult hosts = routerInternalHostList(config.ip, config.username, config.password);
                JSONArray ruleItems = parseRouterRecordResponse(rules.response);
                JSONArray hostItems = parseRouterRecordResponse(hosts.response);
                return routerResultText(enable ? "BLOKIR dari daftar / enable=1" : "BUKA dari daftar / enable=0", toggle)
                        + "\n\n" + buildBlockedMacSummary(ruleItems, hostItems, rules.code, hosts.code)
                        + "\n\nSelesai. Tekan lagi tombol Lihat / Buka MAC Yang Diblokir kalau mau pilih rule lain.";
            }
        });
    }

    private void createHostsAndRulesForSelectedDevices(final JSONArray devices, final boolean[] selected,
                                                       final RouterPanelConfig config, final TextView output) {
        runRouterBackground("Membuat Host + Rule untuk perangkat tercentang...", output, new RouterResultTask() {
            @Override
            public String run() throws Exception {
                StringBuilder resultText = new StringBuilder();
                int successCount = 0;
                int failCount = 0;
                for (int i = 0; i < selected.length; i++) {
                    if (!selected[i]) {
                        continue;
                    }
                    JSONObject device = devices.optJSONObject(i);
                    if (device == null) {
                        continue;
                    }
                    String deviceName = valueOrDefault(device.optString("hostName", "perangkat"), "perangkat");
                    String macAddress = device.optString("MACAddress", "");
                    if (macAddress.trim().length() == 0) {
                        failCount++;
                        resultText.append("\nGAGAL: ").append(deviceName).append(" - MAC kosong");
                        continue;
                    }
                    String hostName = uniqueRouterName(sanitizeRouterEntryName(deviceName), i + 1);
                    String ruleName = uniqueRouterName(sanitizeRouterEntryName("Blokir_" + hostName), i + 1);
                    try {
                        RouterHttpResult addHost = routerAddHost(config.ip, config.username, config.password, hostName, macAddress);
                        RouterHttpResult addRule = routerAddRule(config.ip, config.username, config.password,
                                ruleName, hostName, config.scheduleRef, true);
                        successCount++;
                        resultText.append("\nOK: ").append(deviceName)
                                .append("\n   MAC: ").append(macAddress)
                                .append("\n   Host: ").append(hostName)
                                .append("\n   Rule: ").append(ruleName)
                                .append("\n   Add Host HTTP: ").append(addHost.code)
                                .append(" | Add Rule HTTP: ").append(addRule.code)
                                .append("\n");
                    } catch (Exception e) {
                        failCount++;
                        resultText.append("\nGAGAL: ").append(deviceName)
                                .append("\n   MAC: ").append(macAddress)
                                .append("\n   Error: ").append(e.getMessage())
                                .append("\n");
                    }
                }
                return "Buat Host + Rule selesai."
                        + "\nBerhasil: " + successCount
                        + "\nGagal: " + failCount
                        + "\nSchedule: " + config.scheduleRef
                        + "\n" + resultText.toString()
                        + "\n\nCatatan: kalau nama Host/Rule sudah pernah ada, router bisa menolak. Hapus yang lama dari router atau pilih nama manual lewat tombol Pilih 1 Manual.";
            }
        });
    }

    private void showAddHostAndRuleDialog(final JSONObject device, final RouterPanelConfig config,
                                          final TextView output) {
        String deviceName = device.optString("hostName", "perangkat");
        String mac = device.optString("MACAddress", "");
        String defaultHost = sanitizeRouterEntryName(deviceName);
        String defaultRule = sanitizeRouterEntryName("Blokir_" + defaultHost);

        LinearLayout body = new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setPadding(dp(12), dp(4), dp(12), dp(4));

        TextView info = mutedText("MAC: " + mac + "\nIP: " + device.optString("IPAddress", ""));
        info.setSingleLine(false);
        body.addView(info);

        final EditText hostInput = editText("Nama Host router", 1);
        hostInput.setText(defaultHost);
        body.addView(hostInput);

        final EditText ruleInput = editText("Nama Rule blokir", 1);
        ruleInput.setText(defaultRule);
        body.addView(ruleInput);

        final EditText scheduleInput = editText("Schedule", 1);
        scheduleInput.setText(config.scheduleRef);
        body.addView(scheduleInput);

        new AlertDialog.Builder(MainActivity.this)
                .setTitle("Tambah Host + Rule")
                .setView(body)
                .setPositiveButton("Buat & Blokir", new android.content.DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface dialog, int which) {
                        final String hostName = valueOrDefault(hostInput.getText().toString(), sanitizeRouterEntryName(device.optString("hostName", "perangkat")));
                        final String ruleName = valueOrDefault(ruleInput.getText().toString(), "Blokir_" + hostName);
                        final String schedule = valueOrDefault(scheduleInput.getText().toString(), DEFAULT_ROUTER_SCHEDULE);
                        final String macAddress = device.optString("MACAddress", "");
                        runRouterBackground("Membuat Host + Rule...", output, new RouterResultTask() {
                            @Override
                            public String run() throws Exception {
                                RouterHttpResult addHost = routerAddHost(config.ip, config.username, config.password, hostName, macAddress);
                                RouterHttpResult addRule = routerAddRule(config.ip, config.username, config.password,
                                        ruleName, hostName, schedule, true);
                                return routerResultText("Tambah Host", addHost)
                                        + "\n\n" + routerResultText("Tambah Rule Blokir", addRule)
                                        + "\n\nSelesai. Perangkat: " + device.optString("hostName", "")
                                        + "\nHost: " + hostName
                                        + "\nRule: " + ruleName;
                            }
                        });
                    }
                })
                .setNegativeButton("Batal", null)
                .show();
    }

    private void runRouterBackground(final String workingMessage, final TextView output,
                                     final RouterResultTask task) {
        output.setText(workingMessage);
        setStatus(workingMessage);
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    final String result = task.run();
                    mainHandler.post(new Runnable() {
                        @Override
                        public void run() {
                            output.setText(result);
                            setStatus("Kontrol WiFi selesai.");
                        }
                    });
                } catch (final Exception e) {
                    mainHandler.post(new Runnable() {
                        @Override
                        public void run() {
                            output.setText("Gagal: " + e.getMessage());
                            setStatus("Kontrol WiFi gagal: " + e.getMessage());
                        }
                    });
                }
            }
        }).start();
    }

    private RouterHttpResult routerDhcpClientList(String ip, String username, String password) throws Exception {
        String body = "[LAN_HOST_ENTRY#0,0,0,0,0,0#0,0,0,0,0,0]0,4\r\n"
                + "leaseTimeRemaining\r\n"
                + "MACAddress\r\n"
                + "hostName\r\n"
                + "IPAddress\r\n\r\n";
        return routerPost(ip, username, password, "/cgi?5", body, "mainFrame.htm");
    }

    private RouterHttpResult routerInternalHostList(String ip, String username, String password) throws Exception {
        String body = "[INTERNAL_HOST#0,0,0,0,0,0#0,0,0,0,0,0]0,0\r\n\r\n";
        return routerPost(ip, username, password, "/cgi?5", body, "mainFrame.htm");
    }

    private RouterHttpResult routerRuleList(String ip, String username, String password) throws Exception {
        String body = "[RULE#0,0,0,0,0,0#0,0,0,0,0,0]0,0\r\n"
                + "[FIREWALL#0,0,0,0,0,0#0,0,0,0,0,0]1,2\r\n"
                + "enable\r\n"
                + "defaultAction\r\n";
        return routerPost(ip, username, password, "/cgi?5&1", body, "mainFrame.htm");
    }

    private RouterHttpResult routerAddHost(String ip, String username, String password,
                                           String entryName, String mac) throws Exception {
        String body = "[INTERNAL_HOST#0,0,0,0,0,0#0,0,0,0,0,0]0,3\r\n"
                + "type=1\r\n"
                + "entryName=" + entryName + "\r\n"
                + "mac=" + mac + "\r\n\r\n";
        return routerPost(ip, username, password, "/cgi?3", body, "mainFrame.htm");
    }

    private RouterHttpResult routerAddRule(String ip, String username, String password,
                                           String ruleName, String hostRef, String scheduleRef,
                                           boolean enable) throws Exception {
        String body = "[RULE#0,0,0,0,0,0#0,0,0,0,0,0]0,8\r\n"
                + "ruleName=" + ruleName + "\r\n"
                + "internalHostRef=" + hostRef + "\r\n"
                + "externalHostRef=\r\n"
                + "scheduleRef=" + scheduleRef + "\r\n"
                + "action=1\r\n"
                + "enable=" + (enable ? "1" : "0") + "\r\n"
                + "direction=1\r\n"
                + "protocol=3\r\n\r\n";
        return routerPost(ip, username, password, "/cgi?3", body, "mainFrame.htm");
    }

    private RouterHttpResult routerToggleRule(String ip, String username, String password,
                                              String ruleNo, String ruleName, String hostRef,
                                              String scheduleRef, boolean enable) throws Exception {
        String safeRuleNo = valueOrDefault(ruleNo, "5");
        String body = "[RULE#" + safeRuleNo + ",0,0,0,0,0#0,0,0,0,0,0]0,8\r\n"
                + "ruleName=" + ruleName + "\r\n"
                + "internalHostRef=" + hostRef + "\r\n"
                + "externalHostRef=\r\n"
                + "scheduleRef=" + scheduleRef + "\r\n"
                + "action=1\r\n"
                + "enable=" + (enable ? "1" : "0") + "\r\n"
                + "direction=1\r\n"
                + "protocol=3\r\n\r\n";
        return routerPost(ip, username, password, "/cgi?2", body, "mainFrame.htm");
    }

    private RouterHttpResult routerToggleRuleFromRecord(String ip, String username, String password,
                                                        JSONObject rule, boolean enable) throws Exception {
        String ruleNo = valueOrDefault(rule == null ? "" : rule.optString("_index", ""), "5");
        String ruleName = valueOrDefault(rule == null ? "" : rule.optString("ruleName", ""), DEFAULT_ROUTER_RULE_NAME);
        String hostRef = valueOrDefault(rule == null ? "" : rule.optString("internalHostRef", ""), DEFAULT_ROUTER_HOST_REF);
        String externalHostRef = rule == null ? "" : rule.optString("externalHostRef", "");
        String scheduleRef = valueOrDefault(rule == null ? "" : rule.optString("scheduleRef", ""), DEFAULT_ROUTER_SCHEDULE);
        String action = valueOrDefault(rule == null ? "" : rule.optString("action", ""), "1");
        String direction = valueOrDefault(rule == null ? "" : rule.optString("direction", ""), "1");
        String protocol = valueOrDefault(rule == null ? "" : rule.optString("protocol", ""), "3");
        String body = "[RULE#" + ruleNo + ",0,0,0,0,0#0,0,0,0,0,0]0,8\r\n"
                + "ruleName=" + ruleName + "\r\n"
                + "internalHostRef=" + hostRef + "\r\n"
                + "externalHostRef=" + externalHostRef + "\r\n"
                + "scheduleRef=" + scheduleRef + "\r\n"
                + "action=" + action + "\r\n"
                + "enable=" + (enable ? "1" : "0") + "\r\n"
                + "direction=" + direction + "\r\n"
                + "protocol=" + protocol + "\r\n\r\n";
        return routerPost(ip, username, password, "/cgi?2", body, "mainFrame.htm");
    }

    private RouterHttpResult routerLogout(String ip, String username, String password) throws Exception {
        String body = "[/cgi/logout#0,0,0,0,0,0#0,0,0,0,0,0]0,0\r\n\r\n";
        return routerPost(ip, username, password, "/cgi?8", body, "MenuRpm.htm");
    }

    private RouterHttpResult routerPost(String ip, String username, String password,
                                        String pathOrUrl, String body, String refererPage) throws Exception {
        String cleanIp = normalizeRouterIp(ip);
        String url = pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")
                ? pathOrUrl
                : "http://" + cleanIp + pathOrUrl;
        HttpURLConnection connection = (HttpURLConnection) new URI(url).toURL().openConnection();
        connection.setRequestMethod("POST");
        connection.setConnectTimeout(10000);
        connection.setReadTimeout(15000);
        connection.setDoOutput(true);
        String token = Base64.encodeToString((valueOrDefault(username, DEFAULT_ROUTER_USERNAME)
                + ":" + valueOrDefault(password, DEFAULT_ROUTER_PASSWORD)).getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP);
        connection.setRequestProperty("Accept", "*/*");
        connection.setRequestProperty("Accept-Language", "en-US,en;q=0.9,id;q=0.8");
        connection.setRequestProperty("Connection", "keep-alive");
        connection.setRequestProperty("Content-Type", "text/plain");
        connection.setRequestProperty("Cookie", "Authorization=Basic " + token);
        connection.setRequestProperty("Authorization", "Basic " + token);
        connection.setRequestProperty("Origin", "http://" + cleanIp);
        connection.setRequestProperty("Referer", "http://" + cleanIp + "/" + valueOrDefault(refererPage, "mainFrame.htm"));
        connection.setRequestProperty("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36");
        OutputStreamWriter writer = new OutputStreamWriter(connection.getOutputStream(), StandardCharsets.UTF_8);
        try {
            writer.write(body == null ? "" : body);
        } finally {
            writer.close();
        }
        int code = connection.getResponseCode();
        InputStream stream = code >= 200 && code < 300
                ? connection.getInputStream()
                : connection.getErrorStream();
        String response = stream == null ? "" : readStream(stream);
        connection.disconnect();
        return new RouterHttpResult(code, url, response);
    }

    private JSONArray parseRouterRecordResponse(String response) {
        JSONArray items = new JSONArray();
        JSONObject current = null;
        String[] lines = (response == null ? "" : response).split("\\r?\\n");
        for (int i = 0; i < lines.length; i++) {
            String line = lines[i].trim();
            if (line.length() == 0) {
                continue;
            }
            if (line.startsWith("[error]")) {
                continue;
            }
            if (line.startsWith("[") && line.contains("]")) {
                if (current != null && current.length() > 0) {
                    items.put(current);
                }
                current = new JSONObject();
                try {
                    String idx = line.substring(1, line.indexOf(","));
                    current.put("_index", idx);
                } catch (Exception ignored) {
                }
                continue;
            }
            int eq = line.indexOf('=');
            if (eq > -1 && current != null) {
                try {
                    current.put(line.substring(0, eq), line.substring(eq + 1));
                } catch (Exception ignored) {
                }
            }
        }
        if (current != null && current.length() > 0) {
            items.put(current);
        }
        return items;
    }

    private String routerResultText(String title, RouterHttpResult result) {
        return title + "\nHTTP: " + result.code + "\nURL: " + result.url + "\n\n" + shorten(result.response, 5000);
    }

    private String buildBlockedMacSummary(JSONArray rules, JSONArray hosts, int ruleHttpCode, int hostHttpCode) {
        StringBuilder active = new StringBuilder();
        StringBuilder inactive = new StringBuilder();
        int activeCount = 0;
        int inactiveCount = 0;

        for (int i = 0; i < rules.length(); i++) {
            JSONObject rule = rules.optJSONObject(i);
            if (rule == null || !isAccessBlockRule(rule)) {
                continue;
            }

            String enabled = rule.optString("enable", "0").trim();
            String ruleName = valueOrDefault(rule.optString("ruleName", ""), "Rule_" + rule.optString("_index", "?"));
            String hostRef = valueOrDefault(rule.optString("internalHostRef", ""), "-");
            String scheduleRef = valueOrDefault(rule.optString("scheduleRef", ""), "-");
            String ruleNo = valueOrDefault(rule.optString("_index", ""), "?");
            JSONObject host = findHostByEntryName(hosts, hostRef);
            String mac = host == null ? "MAC belum ketemu" : valueOrDefault(host.optString("mac", ""), "MAC kosong");
            String hostIndex = host == null ? "?" : valueOrDefault(host.optString("_index", ""), "?");

            String item = "\n#" + ruleNo
                    + "  " + ruleName
                    + "\n   Host : " + hostRef
                    + "\n   MAC  : " + mac.toUpperCase(Locale.US)
                    + "\n   Jadwal: " + scheduleRef
                    + "\n   HostIndex: " + hostIndex
                    + "\n";

            if ("1".equals(enabled)) {
                activeCount++;
                active.append(item);
            } else {
                inactiveCount++;
                inactive.append(item);
            }
        }

        StringBuilder result = new StringBuilder();
        result.append("MAC Yang Diblokir")
                .append("\nHTTP Rules: ").append(ruleHttpCode)
                .append(" | HTTP Hosts: ").append(hostHttpCode)
                .append("\n\nAKTIF / SEDANG DIBLOKIR (enable=1): ").append(activeCount);
        if (activeCount == 0) {
            result.append("\nBelum ada MAC yang sedang aktif diblokir.");
        } else {
            result.append(active);
        }

        result.append("\n\nRULE BLOKIR TAPI NONAKTIF / SEDANG DIBUKA (enable=0): ").append(inactiveCount);
        if (inactiveCount == 0) {
            result.append("\nTidak ada rule blokir nonaktif.");
        } else {
            result.append(inactive);
        }

        result.append("\n\nCatatan:")
                .append("\n- enable=1 berarti internet perangkat sedang diblokir oleh rule itu.")
                .append("\n- enable=0 berarti rule ada, tapi blokir sedang mati.")
                .append("\n- MAC diambil dari Host List berdasarkan internalHostRef.");
        return result.toString();
    }

    private boolean isAccessBlockRule(JSONObject rule) {
        if (rule == null) {
            return false;
        }
        String action = rule.optString("action", "").trim();
        String name = rule.optString("ruleName", "").trim().toLowerCase(Locale.US);
        String hostRef = rule.optString("internalHostRef", "").trim();
        return "1".equals(action)
                || name.startsWith("blokir")
                || (hostRef.length() > 0 && !"1".equals(rule.optString("isParentCtrl", "0")));
    }

    private JSONObject findHostByEntryName(JSONArray hosts, String entryName) {
        String wanted = entryName == null ? "" : entryName.trim();
        for (int i = 0; i < hosts.length(); i++) {
            JSONObject host = hosts.optJSONObject(i);
            if (host == null) {
                continue;
            }
            String hostName = host.optString("entryName", "").trim();
            if (hostName.equals(wanted)) {
                return host;
            }
        }
        return null;
    }

    private String normalizeRouterIp(String raw) {
        String value = raw == null ? "" : raw.trim();
        value = value.replaceFirst("^https?://", "").replaceAll("/+$", "");
        return value.length() == 0 ? DEFAULT_ROUTER_IP : value;
    }

    private String valueOrDefault(String value, String fallback) {
        return value == null || value.trim().length() == 0 ? fallback : value.trim();
    }

    private String uniqueRouterName(String baseName, int fallbackNumber) {
        String name = sanitizeRouterEntryName(baseName);
        if (name.length() == 0) {
            name = "perangkat_" + fallbackNumber;
        }
        return name;
    }

    private String sanitizeRouterEntryName(String value) {
        String cleaned = value == null ? "perangkat" : value.trim();
        cleaned = cleaned.replaceAll("[^A-Za-z0-9_ -]", "_").replaceAll("\\s+", "_");
        while (cleaned.contains("__")) {
            cleaned = cleaned.replace("__", "_");
        }
        if (cleaned.length() == 0) {
            cleaned = "perangkat";
        }
        if (cleaned.length() > 28) {
            cleaned = cleaned.substring(0, 28);
        }
        return cleaned;
    }

    private String routerResultJson(RouterHttpResult result) {
        try {
            return new JSONObject()
                    .put("ok", result.code >= 200 && result.code < 300)
                    .put("http", result.code)
                    .put("url", result.url)
                    .put("response", result.response)
                    .toString();
        } catch (Exception e) {
            return errorJson(e.getMessage());
        }
    }

    private void openExternalUrl(final String url) {
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    startActivity(intent);
                } catch (Exception e) {
                    toast("Gagal buka link: " + e.getMessage());
                }
            }
        });
    }

    private void pickZipFile() {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                "application/zip",
                "application/x-zip-compressed",
                "application/octet-stream"
        });
        try {
            startActivityForResult(intent, REQ_PICK_ZIP);
        } catch (ActivityNotFoundException e) {
            toast("File picker tidak tersedia.");
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_PICK_ZIP) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                final Uri uri = data.getData();
                runBackground("Mengimport ZIP...", new BackgroundTask() {
                    @Override
                    public void run() throws Exception {
                        applyZipFromUri(uri);
                    }
                });
            }
            return;
        }
        if (requestCode == REQ_FILE_CHOOSER) {
            if (fileChooserCallback == null) {
                return;
            }
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getData() != null) {
                    results = new Uri[]{data.getData()};
                } else if (data.getClipData() != null) {
                    int count = data.getClipData().getItemCount();
                    results = new Uri[count];
                    for (int i = 0; i < count; i++) {
                        results[i] = data.getClipData().getItemAt(i).getUri();
                    }
                }
            }
            fileChooserCallback.onReceiveValue(results);
            fileChooserCallback = null;
        }
    }

    private void applyHtmlSource(String html, boolean persist) throws Exception {
        if (html == null || html.trim().length() == 0) {
            throw new IOException("HTML masih kosong.");
        }
        File dir = currentAppDir();
        clearDirectory(dir);
        File index = new File(dir, "index.html");
        writeString(index, html);
        if (persist) {
            prefs.edit()
                    .putString(PREF_SOURCE_TYPE, SOURCE_HTML)
                    .putString(PREF_ZIP_INDEX, "index.html")
                    .apply();
        }
        uiLoadFile(index);
        setStatus("HTML tempel aktif.");
    }

    private void applyZipFromUri(Uri uri) throws Exception {
        File zip = lastZipFile();
        InputStream input = getContentResolver().openInputStream(uri);
        if (input == null) {
            throw new IOException("ZIP tidak bisa dibuka.");
        }
        try {
            OutputStream output = new FileOutputStream(zip);
            try {
                copy(input, output);
            } finally {
                output.close();
            }
        } finally {
            input.close();
        }
        applyZipFile(zip, true);
        showZipImportChoiceDialog();
    }

    private void showZipImportChoiceDialog() {
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                new AlertDialog.Builder(MainActivity.this)
                        .setTitle("ZIP berhasil di-import")
                        .setMessage("Mau simpan ZIP ini ke Supabase sekarang, atau uji coba dulu di HP ini?")
                        .setPositiveButton("Simpan ke Supabase", (dialog, which) ->
                                runBackground("Menyimpan ZIP ke Supabase...", new BackgroundTask() {
                                    @Override
                                    public void run() throws Exception {
                                        saveCurrentToSupabase();
                                    }
                                }))
                        .setNegativeButton("Uji coba saja", (dialog, which) ->
                                setStatus("ZIP aktif untuk uji coba. Belum disimpan ke Supabase."))
                        .show();
            }
        });
    }

    private void applyZipFile(File zip, boolean persist) throws Exception {
        String indexRelativePath = unzipToCurrentApp(zip);
        if (persist) {
            prefs.edit()
                    .putString(PREF_SOURCE_TYPE, SOURCE_ZIP)
                    .putString(PREF_ZIP_INDEX, indexRelativePath)
                    .apply();
        }
        File index = new File(currentAppDir(), indexRelativePath);
        uiLoadFile(index);
        setStatus("ZIP aktif: " + indexRelativePath);
    }

    private void applyLinkSource(String rawLink, boolean persist) throws Exception {
        final String link = normalizeUrl(rawLink);
        if (link.length() == 0) {
            throw new IOException("Link masih kosong.");
        }

        GithubInfo github = parseGithub(link);
        if (github != null && github.rawHtmlUrl != null) {
            String html = downloadText(github.rawHtmlUrl);
            File dir = currentAppDir();
            clearDirectory(dir);
            File index = new File(dir, "index.html");
            writeString(index, html);
            if (persist) {
                prefs.edit()
                        .putString(PREF_SOURCE_TYPE, SOURCE_LINK)
                        .putString(PREF_LINK, link)
                        .putString(PREF_ZIP_INDEX, "index.html")
                        .apply();
            }
            uiLoadHtmlWithBase(github.rawBaseUrl, html);
            setStatus("GitHub HTML aktif: " + link);
            return;
        }

        if (github != null && github.repoZipCandidate) {
            File zip = lastZipFile();
            String usedBranch = downloadGithubArchive(github, zip);
            String indexRelativePath = unzipToCurrentApp(zip);
            if (persist) {
                prefs.edit()
                        .putString(PREF_SOURCE_TYPE, SOURCE_LINK)
                        .putString(PREF_LINK, link)
                        .putString(PREF_ZIP_INDEX, indexRelativePath)
                        .apply();
            }
            File index = new File(currentAppDir(), indexRelativePath);
            uiLoadFile(index);
            setStatus("Repo GitHub aktif: " + github.owner + "/" + github.repo + " (" + usedBranch + ")");
            return;
        }

        if (persist) {
            prefs.edit()
                    .putString(PREF_SOURCE_TYPE, SOURCE_LINK)
                    .putString(PREF_LINK, link)
                    .apply();
        }
        uiLoadUrl(link);
        setStatus("Link aktif: " + link);
    }

    private void saveCurrentToSupabase() throws Exception {
        SupabaseConfig config = supabaseConfig();
        SourcePayload payload = currentPayloadForSupabase();

        JSONObject row = new JSONObject();
        row.put("id", config.recordId);
        row.put("app_name", config.appName);
        row.put("package_name", config.packageName);
        row.put("source_type", payload.type);
        row.put("source_value", payload.value);
        row.put("updated_at", isoNow());

        String endpoint = "/rest/v1/" + config.table + "?on_conflict=app_name,package_name";
        supabaseRequest(config, "POST", endpoint, row.toString(), true);
        setStatus("Aplikasi aktif tersimpan ke Supabase: " + config.appName + " / " + config.packageName);
        toastOnUi("Tersimpan ke Supabase.");
    }

    private void loadFromSupabase() throws Exception {
        SupabaseConfig config = supabaseConfig();
        String appName = urlEncode(config.appName);
        String packageName = urlEncode(config.packageName);
        String endpoint = "/rest/v1/" + config.table
                + "?select=id,app_name,package_name,source_type,source_value"
                + "&app_name=eq." + appName
                + "&package_name=eq." + packageName
                + "&limit=1";
        String response = supabaseRequest(config, "GET", endpoint, null, false);
        JSONArray rows = new JSONArray(response);
        if (rows.length() == 0) {
            throw new IOException("Data untuk app '" + config.appName
                    + "' / package '" + config.packageName + "' tidak ditemukan di Supabase.");
        }
        JSONObject row = rows.getJSONObject(0);
        String type = row.getString("source_type");
        String value = row.getString("source_value");
        if (SOURCE_LINK.equals(type)) {
            applyLinkSource(value, true);
        } else if (SOURCE_HTML.equals(type)) {
            applyHtmlSource(value, true);
        } else if (SOURCE_ZIP.equals(type)) {
            byte[] bytes = Base64.decode(value, Base64.DEFAULT);
            File zip = lastZipFile();
            OutputStream output = new FileOutputStream(zip);
            try {
                output.write(bytes);
            } finally {
                output.close();
            }
            applyZipFile(zip, true);
        } else {
            throw new IOException("Tipe source dari Supabase tidak dikenal: " + type);
        }
        setStatus("Aplikasi dimuat dari Supabase.");
        toastOnUi("Berhasil load dari Supabase.");
    }

    private SourcePayload currentPayloadForSupabase() throws Exception {
        String type = prefs.getString(PREF_SOURCE_TYPE, SOURCE_BUILTIN);
        if (SOURCE_LINK.equals(type)) {
            String link = prefs.getString(PREF_LINK, "");
            if (link.trim().length() == 0) {
                throw new IOException("Source link kosong.");
            }
            return new SourcePayload(SOURCE_LINK, link);
        }
        if (SOURCE_HTML.equals(type)) {
            File index = new File(currentAppDir(), "index.html");
            if (!index.exists()) {
                throw new IOException("File HTML aktif tidak ditemukan.");
            }
            return new SourcePayload(SOURCE_HTML, readString(index));
        }
        if (SOURCE_ZIP.equals(type)) {
            File zip = lastZipFile();
            if (!zip.exists()) {
                zip = new File(getCacheDir(), "current_app_export.zip");
                zipDirectory(currentAppDir(), zip);
            }
            return new SourcePayload(SOURCE_ZIP, Base64.encodeToString(readBytes(zip), Base64.NO_WRAP));
        }

        File zip = new File(getCacheDir(), "builtin_export.zip");
        zipAssets("builtin", zip);
        return new SourcePayload(SOURCE_ZIP, Base64.encodeToString(readBytes(zip), Base64.NO_WRAP));
    }

    private SupabaseConfig supabaseConfig() throws IOException {
        String url = prefs.getString(PREF_SUPABASE_URL, DEFAULT_SUPABASE_URL).trim();
        String key = normalizeSupabaseAnonKey(prefs.getString(PREF_SUPABASE_KEY, DEFAULT_SUPABASE_ANON_KEY));
        String table = prefs.getString(PREF_SUPABASE_TABLE, DEFAULT_SUPABASE_TABLE).trim();
        String appName = getAppName();
        String packageName = getPackageName();
        String recordId = buildSupabaseRecordId(appName, packageName);
        if (url.length() == 0 || key.length() == 0 || table.length() == 0
                || appName.length() == 0 || packageName.length() == 0) {
            throw new IOException("Lengkapi Supabase URL, anon key, dan tabel.");
        }
        if (url.endsWith("/")) {
            url = url.substring(0, url.length() - 1);
        }
        return new SupabaseConfig(url, key, table, appName, packageName, recordId);
    }

    private String getAppName() {
        try {
            CharSequence label = getPackageManager().getApplicationLabel(getApplicationInfo());
            if (label != null && label.toString().trim().length() > 0) {
                return label.toString().trim();
            }
        } catch (Exception ignored) {
        }
        return getString(R.string.app_name).trim();
    }

    private String buildSupabaseRecordId(String appName, String packageName) {
        return packageName.trim() + "::" + appName.trim();
    }

    private String urlEncode(String value) throws IOException {
        return URLEncoder.encode(value == null ? "" : value, "UTF-8").replace("+", "%20");
    }

    private String normalizeSupabaseAnonKey(String key) {
        if (key == null) {
            return "";
        }
        String value = key.trim();
        if (value.startsWith("JhbGciOi")) {
            return "ey" + value;
        }
        return value;
    }

    private String supabaseRequest(SupabaseConfig config, String method, String endpoint,
                                   String body, boolean upsert) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URI(config.url + endpoint).toURL().openConnection();
        connection.setRequestMethod(method);
        connection.setConnectTimeout(20000);
        connection.setReadTimeout(30000);
        connection.setRequestProperty("apikey", config.anonKey);
        connection.setRequestProperty("Authorization", "Bearer " + config.anonKey);
        connection.setRequestProperty("Content-Type", "application/json");
        if (upsert) {
            connection.setRequestProperty("Prefer", "resolution=merge-duplicates,return=minimal");
        }
        if (body != null) {
            connection.setDoOutput(true);
            OutputStreamWriter writer = new OutputStreamWriter(connection.getOutputStream(), StandardCharsets.UTF_8);
            try {
                writer.write(body);
            } finally {
                writer.close();
            }
        }

        int code = connection.getResponseCode();
        InputStream stream = code >= 200 && code < 300
                ? connection.getInputStream()
                : connection.getErrorStream();
        String response = stream == null ? "" : readStream(stream);
        connection.disconnect();
        if (code < 200 || code >= 300) {
            throw new IOException("Supabase error " + code + ": " + response);
        }
        return response;
    }

    private String unzipToCurrentApp(File zipFile) throws Exception {
        File destination = currentAppDir();
        unzipZipToDirectory(zipFile, destination);

        File index = findIndexFile(destination);
        if (index == null) {
            throw new IOException("ZIP harus berisi index.html.");
        }
        return relativePath(destination, index);
    }

    private void unzipZipToDirectory(File zipFile, File destination) throws Exception {
        clearDirectory(destination);

        String destinationPath = destination.getCanonicalPath() + File.separator;
        ZipInputStream input = new ZipInputStream(new BufferedInputStream(new FileInputStream(zipFile)));
        try {
            ZipEntry entry;
            byte[] buffer = new byte[8192];
            while ((entry = input.getNextEntry()) != null) {
                File output = new File(destination, entry.getName());
                String outputPath = output.getCanonicalPath();
                if (!outputPath.startsWith(destinationPath)) {
                    throw new IOException("ZIP berisi path tidak aman: " + entry.getName());
                }
                if (entry.isDirectory()) {
                    if (!output.exists() && !output.mkdirs()) {
                        throw new IOException("Gagal membuat folder: " + output.getName());
                    }
                } else {
                    File parent = output.getParentFile();
                    if (parent != null && !parent.exists() && !parent.mkdirs()) {
                        throw new IOException("Gagal membuat folder: " + parent.getName());
                    }
                    OutputStream out = new BufferedOutputStream(new FileOutputStream(output));
                    try {
                        int read;
                        while ((read = input.read(buffer)) != -1) {
                            out.write(buffer, 0, read);
                        }
                    } finally {
                        out.close();
                    }
                }
                input.closeEntry();
            }
        } finally {
            input.close();
        }
    }

    private String downloadGithubArchive(GithubInfo github, File output) throws Exception {
        List<String> branches = new ArrayList<String>();
        if (github.branch != null && github.branch.length() > 0) {
            branches.add(github.branch);
        } else {
            branches.add("main");
            branches.add("master");
        }

        Exception lastError = null;
        for (int i = 0; i < branches.size(); i++) {
            String branch = branches.get(i);
            String url = "https://github.com/" + github.owner + "/" + github.repo
                    + "/archive/refs/heads/" + branch + ".zip";
            setStatus("Mengunduh repo GitHub branch " + branch + "...");
            try {
                downloadToFile(url, output);
                return branch;
            } catch (Exception e) {
                lastError = e;
            }
        }
        throw new IOException("Gagal mengunduh ZIP GitHub: "
                + (lastError == null ? "branch tidak ditemukan" : lastError.getMessage()));
    }

    private void downloadToFile(String url, File output) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URI(url).toURL().openConnection();
        connection.setInstanceFollowRedirects(true);
        connection.setConnectTimeout(20000);
        connection.setReadTimeout(60000);
        connection.setRequestProperty("User-Agent", "HTML-Switcher-Android");
        int code = connection.getResponseCode();
        if (code < 200 || code >= 300) {
            String error = connection.getErrorStream() == null ? "" : readStream(connection.getErrorStream());
            connection.disconnect();
            throw new IOException("HTTP " + code + " " + error);
        }
        InputStream input = connection.getInputStream();
        OutputStream out = new FileOutputStream(output);
        try {
            copy(input, out);
        } finally {
            out.close();
            input.close();
            connection.disconnect();
        }
    }

    private String downloadText(String url) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URI(url).toURL().openConnection();
        connection.setInstanceFollowRedirects(true);
        connection.setConnectTimeout(20000);
        connection.setReadTimeout(30000);
        connection.setRequestProperty("User-Agent", "HTML-Switcher-Android");
        int code = connection.getResponseCode();
        InputStream stream = code >= 200 && code < 300
                ? connection.getInputStream()
                : connection.getErrorStream();
        String response = stream == null ? "" : readStream(stream);
        connection.disconnect();
        if (code < 200 || code >= 300) {
            throw new IOException("HTTP " + code + ": " + response);
        }
        return response;
    }

    private GithubInfo parseGithub(String link) {
        try {
            URI uri = new URI(link);
            String host = uri.getHost();
            if (host == null || !host.equalsIgnoreCase("github.com")) {
                return null;
            }
            String path = uri.getPath();
            if (path == null) {
                return null;
            }
            String[] rawSegments = path.split("/");
            List<String> segments = new ArrayList<String>();
            for (int i = 0; i < rawSegments.length; i++) {
                if (rawSegments[i].length() > 0) {
                    segments.add(rawSegments[i]);
                }
            }
            if (segments.size() < 2) {
                return null;
            }
            GithubInfo info = new GithubInfo();
            info.owner = segments.get(0);
            info.repo = stripGitSuffix(segments.get(1));

            if (segments.size() >= 5 && "blob".equals(segments.get(2))) {
                String branch = segments.get(3);
                StringBuilder filePath = new StringBuilder();
                for (int i = 4; i < segments.size(); i++) {
                    if (filePath.length() > 0) {
                        filePath.append('/');
                    }
                    filePath.append(segments.get(i));
                }
                info.rawHtmlUrl = "https://raw.githubusercontent.com/" + info.owner + "/"
                        + info.repo + "/" + branch + "/" + filePath;
                int slash = info.rawHtmlUrl.lastIndexOf('/');
                info.rawBaseUrl = slash > -1 ? info.rawHtmlUrl.substring(0, slash + 1) : info.rawHtmlUrl;
                return info;
            }

            if (segments.size() >= 4 && "tree".equals(segments.get(2))) {
                info.branch = segments.get(3);
                info.repoZipCandidate = true;
                return info;
            }

            info.repoZipCandidate = true;
            return info;
        } catch (Exception ignored) {
            return null;
        }
    }

    private void requestRuntimePermissions() {
        if (Looper.myLooper() != Looper.getMainLooper()) {
            mainHandler.post(new Runnable() {
                @Override
                public void run() {
                    requestRuntimePermissions();
                }
            });
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            setStatus("Izin install-time aktif untuk Android lama.");
            return;
        }
        Set<String> permissions = new LinkedHashSet<String>();
        addPermissionIfNeeded(permissions, Manifest.permission.ACCESS_COARSE_LOCATION);
        addPermissionIfNeeded(permissions, Manifest.permission.ACCESS_FINE_LOCATION);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            addPermissionIfNeeded(permissions, Manifest.permission.BLUETOOTH_SCAN);
            addPermissionIfNeeded(permissions, Manifest.permission.BLUETOOTH_CONNECT);
            addPermissionIfNeeded(permissions, Manifest.permission.BLUETOOTH_ADVERTISE);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            addPermissionIfNeeded(permissions, Manifest.permission.POST_NOTIFICATIONS);
            addPermissionIfNeeded(permissions, Manifest.permission.READ_MEDIA_IMAGES);
            addPermissionIfNeeded(permissions, Manifest.permission.READ_MEDIA_VIDEO);
            addPermissionIfNeeded(permissions, Manifest.permission.READ_MEDIA_AUDIO);
        } else {
            addPermissionIfNeeded(permissions, Manifest.permission.READ_EXTERNAL_STORAGE);
        }

        if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.P) {
            addPermissionIfNeeded(permissions, Manifest.permission.WRITE_EXTERNAL_STORAGE);
        }

        if (!permissions.isEmpty()) {
            requestPermissions(permissions.toArray(new String[0]), REQ_PERMISSIONS);
        }
    }

    private void addPermissionIfNeeded(Set<String> permissions, String permission) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                && checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED) {
            permissions.add(permission);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_PERMISSIONS) {
            setStatus("Izin aplikasi diproses.");
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemUI();
        }
    }

    private void hideSystemUI() {
        View decorView = getWindow().getDecorView();
        decorView.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN
        );
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    private void uiLoadUrl(final String url) {
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                webView.loadUrl(url);
            }
        });
    }

    private void uiLoadFile(final File file) {
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                loadFile(file);
            }
        });
    }

    private void uiLoadHtmlWithBase(final String baseUrl, final String html) {
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                webView.loadDataWithBaseURL(baseUrl, html, "text/html", "UTF-8", null);
            }
        });
    }

    private void loadFile(File file) {
        webView.loadUrl(file.toURI().toString());
    }

    private File currentAppDir() {
        File dir = new File(getFilesDir(), "current_app");
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return dir;
    }

    private File lastZipFile() {
        return new File(getFilesDir(), "last_app.zip");
    }

    private File indexFileFromPrefs() {
        String relative = prefs.getString(PREF_ZIP_INDEX, "index.html");
        return new File(currentAppDir(), relative);
    }

    private File findIndexFile(File dir) {
        File[] files = dir.listFiles();
        if (files == null) {
            return null;
        }
        for (int i = 0; i < files.length; i++) {
            if (files[i].isFile() && "index.html".equalsIgnoreCase(files[i].getName())) {
                return files[i];
            }
        }
        for (int i = 0; i < files.length; i++) {
            if (files[i].isDirectory()) {
                File found = findIndexFile(files[i]);
                if (found != null) {
                    return found;
                }
            }
        }
        return null;
    }

    private String relativePath(File root, File file) {
        return root.toURI().relativize(file.toURI()).getPath();
    }

    private void clearDirectory(File dir) throws IOException {
        File filesDir = getFilesDir().getCanonicalFile();
        File target = dir.getCanonicalFile();
        if (!target.getPath().startsWith(filesDir.getPath())) {
            throw new IOException("Target folder tidak aman.");
        }
        if (!dir.exists() && !dir.mkdirs()) {
            throw new IOException("Gagal membuat folder aplikasi.");
        }
        File[] files = dir.listFiles();
        if (files == null) {
            return;
        }
        for (int i = 0; i < files.length; i++) {
            deleteRecursively(files[i]);
        }
    }

    private void deleteRecursively(File file) throws IOException {
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) {
                for (int i = 0; i < children.length; i++) {
                    deleteRecursively(children[i]);
                }
            }
        }
        if (file.exists() && !file.delete()) {
            throw new IOException("Gagal menghapus: " + file.getName());
        }
    }

    private void zipDirectory(File sourceDir, File outputZip) throws IOException {
        ZipOutputStream zip = new ZipOutputStream(new FileOutputStream(outputZip));
        try {
            zipDirectoryEntry(sourceDir, "", zip);
        } finally {
            zip.close();
        }
    }

    private void zipDirectoryEntry(File file, String entryName, ZipOutputStream zip) throws IOException {
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children == null) {
                return;
            }
            for (int i = 0; i < children.length; i++) {
                String childEntry = entryName.length() == 0
                        ? children[i].getName()
                        : entryName + "/" + children[i].getName();
                zipDirectoryEntry(children[i], childEntry, zip);
            }
            return;
        }
        ZipEntry entry = new ZipEntry(entryName);
        zip.putNextEntry(entry);
        InputStream input = new FileInputStream(file);
        try {
            copy(input, zip);
        } finally {
            input.close();
            zip.closeEntry();
        }
    }

    private void zipAssets(String assetRoot, File outputZip) throws IOException {
        ZipOutputStream zip = new ZipOutputStream(new FileOutputStream(outputZip));
        try {
            zipAssetEntry(assetRoot, "", zip);
        } finally {
            zip.close();
        }
    }

    private void zipAssetEntry(String assetPath, String entryName, ZipOutputStream zip) throws IOException {
        String[] children = getAssets().list(assetPath);
        if (children != null && children.length > 0) {
            for (int i = 0; i < children.length; i++) {
                String childAsset = assetPath + "/" + children[i];
                String childEntry = entryName.length() == 0 ? children[i] : entryName + "/" + children[i];
                zipAssetEntry(childAsset, childEntry, zip);
            }
            return;
        }
        ZipEntry entry = new ZipEntry(entryName);
        zip.putNextEntry(entry);
        InputStream input = getAssets().open(assetPath);
        try {
            copy(input, zip);
        } finally {
            input.close();
            zip.closeEntry();
        }
    }

    private String normalizeUrl(String raw) {
        if (raw == null) {
            return "";
        }
        String value = raw.trim();
        if (value.length() == 0) {
            return "";
        }
        if (value.startsWith("github.com/")) {
            value = "https://" + value;
        }
        if (!value.startsWith("http://") && !value.startsWith("https://")) {
            value = "https://" + value;
        }
        return value;
    }

    private String stripGitSuffix(String repo) {
        if (repo.endsWith(".git")) {
            return repo.substring(0, repo.length() - 4);
        }
        return repo;
    }

    private String getSourceLabel() {
        String type = prefs.getString(PREF_SOURCE_TYPE, SOURCE_BUILTIN);
        if (SOURCE_HTML.equals(type)) {
            return "HTML tempel";
        }
        if (SOURCE_LINK.equals(type)) {
            return "Link/GitHub";
        }
        if (SOURCE_ZIP.equals(type)) {
            return "ZIP import";
        }
        return "Bawaan";
    }

    private String shorten(String value, int max) {
        if (value == null) {
            return "";
        }
        if (value.length() <= max) {
            return value;
        }
        return value.substring(0, max - 3) + "...";
    }

    private void writeString(File file, String text) throws IOException {
        File parent = file.getParentFile();
        if (parent != null && !parent.exists()) {
            parent.mkdirs();
        }
        OutputStreamWriter writer = new OutputStreamWriter(new FileOutputStream(file), StandardCharsets.UTF_8);
        try {
            writer.write(text);
        } finally {
            writer.close();
        }
    }

    private String readString(File file) throws IOException {
        return readStream(new FileInputStream(file));
    }

    private String readStream(InputStream stream) throws IOException {
        BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8));
        StringBuilder builder = new StringBuilder();
        char[] buffer = new char[4096];
        int read;
        try {
            while ((read = reader.read(buffer)) != -1) {
                builder.append(buffer, 0, read);
            }
        } finally {
            reader.close();
        }
        return builder.toString();
    }

    private byte[] readBytes(File file) throws IOException {
        InputStream input = new FileInputStream(file);
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        try {
            copy(input, output);
        } finally {
            input.close();
        }
        return output.toByteArray();
    }

    private void copy(InputStream input, OutputStream output) throws IOException {
        byte[] buffer = new byte[8192];
        int read;
        while ((read = input.read(buffer)) != -1) {
            output.write(buffer, 0, read);
        }
    }

    private String isoNow() {
        return new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).format(new Date());
    }

    private int dp(int value) {
        return (int) TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                value,
                getResources().getDisplayMetrics());
    }

    private Button smallButton(String text) {
        Button button = new Button(this);
        button.setText(text);
        button.setAllCaps(false);
        button.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        return button;
    }

    private Button fullButton(String text) {
        Button button = new Button(this);
        button.setText(text);
        button.setAllCaps(false);
        button.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.setMargins(0, dp(8), 0, 0);
        button.setLayoutParams(params);
        return button;
    }

    private EditText editText(String hint, int minLines) {
        EditText editText = new EditText(this);
        editText.setHint(hint);
        editText.setSingleLine(minLines <= 1);
        editText.setMinLines(minLines);
        editText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        editText.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.setMargins(0, dp(8), 0, 0);
        editText.setLayoutParams(params);
        return editText;
    }

    private TextView sectionTitle(String text) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextColor(Color.rgb(22, 122, 91));
        view.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        view.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.setMargins(0, dp(18), 0, dp(2));
        view.setLayoutParams(params);
        return view;
    }

    private TextView mutedText(String text) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextColor(Color.rgb(75, 85, 99));
        view.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        view.setPadding(0, dp(4), 0, dp(4));
        return view;
    }

    private void runBackground(final String workingMessage, final BackgroundTask task) {
        setStatus(workingMessage);
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    task.run();
                } catch (final Exception e) {
                    setStatus("Gagal: " + e.getMessage());
                    mainHandler.post(new Runnable() {
                        @Override
                        public void run() {
                            new AlertDialog.Builder(MainActivity.this)
                                    .setTitle("Gagal")
                                    .setMessage(e.getMessage())
                                    .setPositiveButton("OK", null)
                                    .show();
                        }
                    });
                }
            }
        }).start();
    }

    private void setStatus(final String text) {
        if (Looper.myLooper() == Looper.getMainLooper()) {
            statusText.setText(text);
            return;
        }
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                statusText.setText(text);
            }
        });
    }

    private void toast(String text) {
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }

    private void toastOnUi(final String text) {
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                toast(text);
            }
        });
    }

    private interface RouterResultTask {
        String run() throws Exception;
    }

    private static class RouterHttpResult {
        final int code;
        final String url;
        final String response;

        RouterHttpResult(int code, String url, String response) {
            this.code = code;
            this.url = url;
            this.response = response;
        }
    }

    private static class RouterPanelConfig {
        String ip;
        String username;
        String password;
        String scheduleRef;
        String ruleNo;
        String ruleName;
        String hostRef;
    }

    private class BluetoothBridge {
        @JavascriptInterface
        public boolean isReady() {
            return true;
        }

        @JavascriptInterface
        public void exitApp() {
            mainHandler.post(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.finish();
                    System.exit(0);
                }
            });
        }

        @JavascriptInterface
        public boolean isTtsReady() {
            return ttsReady && tts != null;
        }

        @JavascriptInterface
        public boolean speakTts(final String text) {
            if (!ttsReady || tts == null || text == null || text.trim().isEmpty()) {
                return false;
            }
            mainHandler.post(new Runnable() {
                @Override
                public void run() {
                    try {
                        if (tts != null) {
                            tts.speak(text.trim(), TextToSpeech.QUEUE_FLUSH, null, "samdex_tts_" + System.currentTimeMillis());
                        }
                    } catch (Exception ignored) {
                    }
                }
            });
            return true;
        }

        @JavascriptInterface
        public void stopTts() {
            mainHandler.post(new Runnable() {
                @Override
                public void run() {
                    try {
                        if (tts != null) {
                            tts.stop();
                        }
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void setKeepScreenOn(final boolean keepOn) {
            mainHandler.post(new Runnable() {
                @Override
                public void run() {
                    if (getWindow() == null) {
                        return;
                    }
                    if (keepOn) {
                        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    } else {
                        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    }
                }
            });
        }

        @JavascriptInterface
        public void setSwipeRefreshEnabled(final boolean enabled) {
            mainHandler.post(new Runnable() {
                @Override
                public void run() {
                    if (swipeRefresh != null) {
                        swipeRefresh.setEnabled(enabled);
                    }
                }
            });
        }

        @JavascriptInterface
        public String routerToggle(boolean enable, String ip, String username, String password) {
            try {
                RouterHttpResult result = routerToggleRule(ip, username, password, "5",
                        DEFAULT_ROUTER_RULE_NAME, DEFAULT_ROUTER_HOST_REF, DEFAULT_ROUTER_SCHEDULE, enable);
                return routerResultJson(result);
            } catch (Exception e) {
                return errorJson(e.getMessage());
            }
        }

        @JavascriptInterface
        public String routerToggleTarget(boolean enable, String ip, String username, String password,
                                         String ruleNo, String ruleName, String hostRef, String scheduleRef) {
            try {
                RouterHttpResult result = routerToggleRule(ip, username, password,
                        valueOrDefault(ruleNo, "5"),
                        valueOrDefault(ruleName, DEFAULT_ROUTER_RULE_NAME),
                        valueOrDefault(hostRef, DEFAULT_ROUTER_HOST_REF),
                        valueOrDefault(scheduleRef, DEFAULT_ROUTER_SCHEDULE), enable);
                return routerResultJson(result);
            } catch (Exception e) {
                return errorJson(e.getMessage());
            }
        }

        @JavascriptInterface
        public String routerPost(String url, String username, String password, String body) {
            try {
                String ip = DEFAULT_ROUTER_IP;
                try {
                    URI uri = new URI(url);
                    if (uri.getHost() != null) {
                        ip = uri.getHost();
                    }
                } catch (Exception ignored) {
                }
                RouterHttpResult result = MainActivity.this.routerPost(ip, username, password,
                        url, body == null ? "" : body, "mainFrame.htm");
                return routerResultJson(result);
            } catch (Exception e) {
                return errorJson(e.getMessage());
            }
        }

        @JavascriptInterface
        public String routerStatus(String ip, String username, String password) {
            try {
                return routerResultJson(routerRuleList(ip, username, password));
            } catch (Exception e) {
                return errorJson(e.getMessage());
            }
        }

        @JavascriptInterface
        public String routerDhcpClients(String ip, String username, String password) {
            try {
                RouterHttpResult result = routerDhcpClientList(ip, username, password);
                JSONArray devices = parseRouterRecordResponse(result.response);
                return new JSONObject()
                        .put("ok", result.code >= 200 && result.code < 300)
                        .put("http", result.code)
                        .put("url", result.url)
                        .put("devices", devices)
                        .put("response", result.response)
                        .toString();
            } catch (Exception e) {
                return errorJson(e.getMessage());
            }
        }

        @JavascriptInterface
        public String routerInternalHosts(String ip, String username, String password) {
            try {
                RouterHttpResult result = routerInternalHostList(ip, username, password);
                JSONArray hosts = parseRouterRecordResponse(result.response);
                return new JSONObject()
                        .put("ok", result.code >= 200 && result.code < 300)
                        .put("http", result.code)
                        .put("url", result.url)
                        .put("hosts", hosts)
                        .put("response", result.response)
                        .toString();
            } catch (Exception e) {
                return errorJson(e.getMessage());
            }
        }

        @JavascriptInterface
        public String routerBlockedMacs(String ip, String username, String password) {
            try {
                RouterHttpResult rules = routerRuleList(ip, username, password);
                RouterHttpResult hosts = routerInternalHostList(ip, username, password);
                JSONArray ruleItems = parseRouterRecordResponse(rules.response);
                JSONArray hostItems = parseRouterRecordResponse(hosts.response);
                return new JSONObject()
                        .put("ok", rules.code >= 200 && rules.code < 300 && hosts.code >= 200 && hosts.code < 300)
                        .put("rulesHttp", rules.code)
                        .put("hostsHttp", hosts.code)
                        .put("summary", buildBlockedMacSummary(ruleItems, hostItems, rules.code, hosts.code))
                        .put("rules", ruleItems)
                        .put("hosts", hostItems)
                        .toString();
            } catch (Exception e) {
                return errorJson(e.getMessage());
            }
        }

        @JavascriptInterface
        public String routerAddHost(String ip, String username, String password, String entryName, String mac) {
            try {
                return routerResultJson(MainActivity.this.routerAddHost(ip, username, password, entryName, mac));
            } catch (Exception e) {
                return errorJson(e.getMessage());
            }
        }

        @JavascriptInterface
        public String routerAddRule(String ip, String username, String password,
                                    String ruleName, String hostRef, String scheduleRef) {
            try {
                return routerResultJson(MainActivity.this.routerAddRule(ip, username, password,
                        ruleName, hostRef, scheduleRef, true));
            } catch (Exception e) {
                return errorJson(e.getMessage());
            }
        }

        @JavascriptInterface
        public String routerLogout(String ip, String username, String password) {
            try {
                return routerResultJson(MainActivity.this.routerLogout(ip, username, password));
            } catch (Exception e) {
                return errorJson(e.getMessage());
            }
        }

        @JavascriptInterface
        public void openExternal(String url) {
            openExternalUrl(url);
        }

        @JavascriptInterface
        public boolean checkPrinter() {
            if (!ensureBluetoothReady(true)) {
                return false;
            }
            BluetoothDevice printer = findPrinter();
            if (printer == null) {
                toastOnUi("Printer belum ketemu. Pairing Bluetooth " + DEFAULT_PRINTER_NAME + " dulu.");
                return false;
            }
            toastOnUi("Printer siap: " + safeDeviceName(printer));
            return true;
        }

        @JavascriptInterface
        public boolean isPrinterReady() {
            return ensureBluetoothReady(false) && findPrinter() != null;
        }

        @JavascriptInterface
        public String getPrinterStatusJson() {
            try {
                boolean hasPerm = hasBluetoothPermission();
                BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
                boolean btSupported = adapter != null;
                boolean btEnabled = adapter != null && adapter.isEnabled();
                BluetoothDevice printer = (hasPerm && btEnabled) ? findPrinterDevice(adapter, "") : null;
                return new JSONObject()
                        .put("ok", hasPerm && btEnabled && printer != null)
                        .put("hasPermission", hasPerm)
                        .put("bluetoothSupported", btSupported)
                        .put("bluetoothEnabled", btEnabled)
                        .put("printerFound", printer != null)
                        .put("printerName", printer != null ? safeDeviceName(printer) : "")
                        .put("preferredName", DEFAULT_PRINTER_NAME)
                        .toString();
            } catch (Exception e) {
                return errorJson(e.getMessage());
            }
        }

        @JavascriptInterface
        public boolean printReceiptAuto(String text) {
            return startPrint(text, false);
        }

        @JavascriptInterface
        public void requestBluetoothPermission() {
            requestBluetoothPermissionOnly();
        }

        @JavascriptInterface
        public boolean printReceipt(String text) {
            return startPrint(text);
        }

        @JavascriptInterface
        public boolean printReceiptText(String text) {
            return startPrint(text);
        }

        @JavascriptInterface
        public boolean printRawText(String text) {
            return startPrint(text);
        }

        @JavascriptInterface
        public boolean printEscPosText(String text) {
            return startPrint(text);
        }

        @JavascriptInterface
        public boolean printPreviewText(String text) {
            return startPrint(text);
        }

        @JavascriptInterface
        public boolean printShoppingList(String payloadJson) {
            return startPrint(payloadToText(payloadJson));
        }

        @JavascriptInterface
        public String listPaired() {
            try {
                if (!hasBluetoothConnectPermission()) {
                    requestRuntimePermissions();
                    return errorJson("Izin Bluetooth belum diberikan.");
                }
                BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
                if (adapter == null) {
                    return errorJson("Bluetooth tidak tersedia di perangkat ini.");
                }
                if (!adapter.isEnabled()) {
                    return errorJson("Bluetooth belum aktif.");
                }
                JSONArray devices = new JSONArray();
                Set<BluetoothDevice> pairedDevices = adapter.getBondedDevices();
                for (BluetoothDevice device : pairedDevices) {
                    JSONObject item = new JSONObject();
                    item.put("name", device.getName());
                    item.put("address", device.getAddress());
                    devices.put(item);
                }
                JSONObject result = new JSONObject();
                result.put("ok", true);
                result.put("devices", devices);
                return result.toString();
            } catch (SecurityException e) {
                requestRuntimePermissions();
                return errorJson("Izin Bluetooth belum diberikan.");
            } catch (Exception e) {
                return errorJson(e.getMessage());
            }
        }

        @JavascriptInterface
        public String getPairedDevices() {
            return listPaired();
        }

        @JavascriptInterface
        public String print(String text) {
            return printText(text);
        }

        @JavascriptInterface
        public String printText(String text) {
            return startPrintAsJson(text);
        }

        @JavascriptInterface
        public String printBluetooth(String text) {
            return startPrintAsJson(text);
        }

        @JavascriptInterface
        public String cetak(String text) {
            return startPrintAsJson(text);
        }

        @JavascriptInterface
        public String cetakStruk(String text) {
            return startPrintAsJson(text);
        }

        @JavascriptInterface
        public String cetakBluetooth(String text) {
            return startPrintAsJson(text);
        }

        @JavascriptInterface
        public String printTo(String address, String text) {
            try {
                if (address == null || address.trim().length() == 0) {
                    return startPrintAsJson(text);
                }
                byte[] data = (text == null ? "" : text).getBytes(StandardCharsets.UTF_8);
                return printBytes(address, data);
            } catch (Exception e) {
                return errorJson(e.getMessage());
            }
        }

        private String startPrintAsJson(String text) {
            return startPrint(text)
                    ? okJson("Cetak dimulai")
                    : errorJson("Gagal mulai cetak. Cek izin, Bluetooth, dan pairing printer.");
        }

        @JavascriptInterface
        public String printBluetoothTo(String address, String text) {
            return printTo(address, text);
        }

        @JavascriptInterface
        public String cetakKe(String address, String text) {
            return printTo(address, text);
        }

        @JavascriptInterface
        public String printBase64(String address, String base64Text) {
            try {
                byte[] data = Base64.decode(base64Text == null ? "" : base64Text, Base64.DEFAULT);
                return printBytes(address, data);
            } catch (Exception e) {
                return errorJson(e.getMessage());
            }
        }

        @JavascriptInterface
        public String printRawBase64(String base64Text) {
            return printBase64("", base64Text);
        }

        private String printBytes(String address, byte[] data) {
            BluetoothSocket socket = null;
            try {
                if (!hasBluetoothConnectPermission()) {
                    requestRuntimePermissions();
                    return errorJson("Izin Bluetooth belum diberikan.");
                }
                BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
                if (adapter == null) {
                    return errorJson("Bluetooth tidak tersedia di perangkat ini.");
                }
                if (!adapter.isEnabled()) {
                    return errorJson("Bluetooth belum aktif.");
                }
                BluetoothDevice device = findPrinterDevice(adapter, address);
                if (device == null) {
                    return errorJson("Printer Bluetooth belum dipairing di pengaturan Android.");
                }
                try {
                    adapter.cancelDiscovery();
                } catch (SecurityException ignored) {
                    // Cetak tetap dicoba; cancel discovery hanya optimasi koneksi.
                }
                socket = device.createRfcommSocketToServiceRecord(BLUETOOTH_SPP_UUID);
                socket.connect();
                OutputStream output = socket.getOutputStream();
                output.write(data);
                output.flush();
                toastOnUi("Berhasil kirim ke " + safeDeviceName(device));
                return okJson("Berhasil kirim ke " + safeDeviceName(device));
            } catch (SecurityException e) {
                requestRuntimePermissions();
                return errorJson("Izin Bluetooth belum diberikan.");
            } catch (Exception e) {
                return errorJson(e.getMessage());
            } finally {
                if (socket != null) {
                    try {
                        socket.close();
                    } catch (IOException ignored) {
                    }
                }
            }
        }

        private BluetoothDevice findPrinterDevice(BluetoothAdapter adapter, String address) {
            return MainActivity.this.findPrinterDevice(adapter, address);
        }

        private String safeDeviceName(BluetoothDevice device) {
            return MainActivity.this.safeDeviceName(device);
        }
    }

    private interface BackgroundTask {
        void run() throws Exception;
    }

    private static class SourcePayload {
        final String type;
        final String value;

        SourcePayload(String type, String value) {
            this.type = type;
            this.value = value;
        }
    }

    private static class SupabaseConfig {
        final String url;
        final String anonKey;
        final String table;
        final String appName;
        final String packageName;
        final String recordId;

        SupabaseConfig(String url, String anonKey, String table,
                       String appName, String packageName, String recordId) {
            this.url = url;
            this.anonKey = anonKey;
            this.table = table;
            this.appName = appName;
            this.packageName = packageName;
            this.recordId = recordId;
        }
    }

    private static class GithubInfo {
        String owner;
        String repo;
        String branch;
        String rawHtmlUrl;
        String rawBaseUrl;
        boolean repoZipCandidate;
    }
}
