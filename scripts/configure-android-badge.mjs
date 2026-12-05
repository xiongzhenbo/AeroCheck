import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const androidDir = path.join(root, 'android');
const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');

if (!fs.existsSync(manifestPath)) {
  console.error(`AndroidManifest.xml not found at ${manifestPath}`);
  process.exit(1);
}

// 1. Patch AndroidManifest.xml with <queries> (Android 11+ visibility) & OEM badge permissions
let manifest = fs.readFileSync(manifestPath, 'utf8');

const permissions = [
  'com.hihonor.android.launcher.permission.CHANGE_BADGE',
  'com.hihonor.android.launcher.permission.READ_SETTINGS',
  'com.hihonor.android.launcher.permission.WRITE_SETTINGS',
  'com.huawei.android.launcher.permission.CHANGE_BADGE',
  'com.huawei.android.launcher.permission.READ_SETTINGS',
  'com.huawei.android.launcher.permission.WRITE_SETTINGS',
  'com.sec.android.provider.badge.permission.READ',
  'com.sec.android.provider.badge.permission.WRITE',
  'com.oppo.launcher.permission.READ_SETTINGS',
  'com.oppo.launcher.permission.WRITE_SETTINGS',
  'com.vivo.notification.permission.BADGE_ICON',
];

const missingPerms = permissions
  .filter((perm) => !manifest.includes(perm))
  .map((perm) => `    <uses-permission android:name="${perm}" />`);

if (missingPerms.length > 0) {
  manifest = manifest.replace('</manifest>', `${missingPerms.join('\n')}\n</manifest>`);
}

if (!manifest.includes('com.hihonor.android.launcher.settings')) {
  const queriesBlock = `    <queries>
        <package android:name="com.hihonor.android.launcher" />
        <package android:name="com.huawei.android.launcher" />
        <package android:name="com.miui.home" />
        <package android:name="com.oppo.launcher" />
        <package android:name="com.bbk.launcher2" />
        <package android:name="com.sec.android.app.launcher" />
        <provider android:authorities="com.hihonor.android.launcher.settings" />
        <provider android:authorities="com.huawei.android.launcher.settings" />
        <intent>
            <action android:name="android.intent.action.MAIN" />
            <category android:name="android.intent.category.HOME" />
        </intent>
    </queries>
`;
  manifest = manifest.replace('<application', `${queriesBlock}\n    <application`);
}

fs.writeFileSync(manifestPath, manifest, 'utf8');
console.log('Updated AndroidManifest.xml with <queries> and OEM badge permissions.');

// 2. Locate MainActivity.java & determine package name
const javaRoot = path.join(androidDir, 'app', 'src', 'main', 'java');

function findMainActivity(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const hit = findMainActivity(full);
      if (hit) return hit;
    } else if (entry.isFile() && entry.name === 'MainActivity.java') {
      return full;
    }
  }
  return null;
}

const mainActivityPath = findMainActivity(javaRoot);
if (!mainActivityPath) {
  console.error(`MainActivity.java not found under ${javaRoot}`);
  process.exit(1);
}

const mainActivityDir = path.dirname(mainActivityPath);
const packageName = path.relative(javaRoot, mainActivityDir).split(path.sep).join('.');
console.log(`Detected Android package: ${packageName} (${mainActivityPath})`);

// 3. Write LauncherBadgePlugin.java for Honor MagicOS / Huawei EMUI & Settings shortcut
const launcherBadgeJava = `package ${packageName};

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.lang.reflect.Method;

@CapacitorPlugin(name = "LauncherBadge")
public class LauncherBadgePlugin extends Plugin {

    private static final String CHANNEL_ID = "aerocheck-cert-expiry";

    private static String resolveLaunchClassName(Context context) {
        try {
            Intent launchIntent = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
            if (launchIntent != null && launchIntent.getComponent() != null) {
                return launchIntent.getComponent().getClassName();
            }
        } catch (Throwable ignored) {
        }
        return context.getPackageName() + ".MainActivity";
    }

    public static JSObject applyBadgeInternal(Context context, int rawCount) {
        int safeCount = Math.max(0, rawCount);
        String pkg = context.getPackageName();
        String launchClass = resolveLaunchClassName(context);

        boolean honorApplied = false;
        boolean huaweiApplied = false;
        boolean shortcutApplied = false;

        Bundle bundle = new Bundle();
        bundle.putString("package", pkg);
        bundle.putString("class", launchClass);
        bundle.putInt("badgenumber", safeCount);

        try {
            context.getContentResolver().call(
                Uri.parse("content://com.hihonor.android.launcher.settings/badge/"),
                "change_badge",
                null,
                bundle
            );
            honorApplied = true;
        } catch (Throwable ignored) {
        }

        try {
            context.getContentResolver().call(
                Uri.parse("content://com.huawei.android.launcher.settings/badge/"),
                "change_badge",
                null,
                bundle
            );
            huaweiApplied = true;
        } catch (Throwable ignored) {
        }

        try {
            Class<?> badgerClass = Class.forName("me.leolin.shortcutbadger.ShortcutBadger");
            Method applyMethod = badgerClass.getMethod("applyCount", Context.class, int.class);
            Object res = applyMethod.invoke(null, context, safeCount);
            if (res instanceof Boolean) {
                shortcutApplied = (Boolean) res;
            }
        } catch (Throwable ignored) {
        }

        boolean notificationsEnabled = false;
        boolean channelBadgeEnabled = true;
        try {
            notificationsEnabled = NotificationManagerCompat.from(context).areNotificationsEnabled();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationManager nm = context.getSystemService(NotificationManager.class);
                if (nm != null) {
                    NotificationChannel ch = nm.getNotificationChannel(CHANNEL_ID);
                    if (ch != null) {
                        channelBadgeEnabled = ch.canShowBadge();
                    }
                }
            }
        } catch (Throwable ignored) {
        }

        JSObject out = new JSObject();
        out.put("applied", honorApplied || huaweiApplied || shortcutApplied);
        out.put("honorApplied", honorApplied);
        out.put("huaweiApplied", huaweiApplied);
        out.put("shortcutApplied", shortcutApplied);
        out.put("notificationsEnabled", notificationsEnabled);
        out.put("channelBadgeEnabled", channelBadgeEnabled);
        out.put("launchClass", launchClass);
        return out;
    }

    public static void applyBadgeCount(Context context, int count) {
        applyBadgeInternal(context, count);
    }

    @PluginMethod
    public void setBadge(PluginCall call) {
        int count = call.getInt("count", 0);
        JSObject result = applyBadgeInternal(getContext(), count);
        call.resolve(result);
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        Context ctx = getContext();
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, ctx.getPackageName());
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
                    .setData(Uri.fromParts("package", ctx.getPackageName(), null));
            }
            if (getActivity() != null) {
                getActivity().startActivity(intent);
            } else {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
            }
            call.resolve();
        } catch (Exception ex) {
            try {
                Intent fallback = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
                    .setData(Uri.fromParts("package", ctx.getPackageName(), null))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(fallback);
                call.resolve();
            } catch (Exception inner) {
                call.reject(inner.getLocalizedMessage());
            }
        }
    }
}
`;

fs.writeFileSync(path.join(mainActivityDir, 'LauncherBadgePlugin.java'), launcherBadgeJava, 'utf8');
console.log('Generated LauncherBadgePlugin.java.');

// 4. Register LauncherBadgePlugin in MainActivity.java
const mainActivityJava = `package ${packageName};

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LauncherBadgePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`;

fs.writeFileSync(mainActivityPath, mainActivityJava, 'utf8');
console.log('Updated MainActivity.java to register LauncherBadgePlugin.');

// 5. Hook TimedNotificationPublisher.kt so background alarms also refresh Honor/Huawei badges
const publisherPath = path.join(
  root,
  'node_modules',
  '@capacitor',
  'local-notifications',
  'android',
  'src',
  'main',
  'kotlin',
  'com',
  'capacitorjs',
  'plugins',
  'localnotifications',
  'TimedNotificationPublisher.kt'
);

if (fs.existsSync(publisherPath)) {
  let publisherCode = fs.readFileSync(publisherPath, 'utf8');
  const marker = 'LauncherBadgePlugin';
  if (!publisherCode.includes(marker)) {
    const target = 'notificationManager.notify(id, notification)';
    const replacement = `${target}
        if (notification.number > 0) {
            try {
                Class.forName("${packageName}.LauncherBadgePlugin")
                    .getMethod("applyBadgeCount", Context::class.java, Int::class.javaPrimitiveType)
                    .invoke(null, context, notification.number)
            } catch (_: Throwable) {}
        }`;
    if (publisherCode.includes(target)) {
      publisherCode = publisherCode.replace(target, replacement);
      fs.writeFileSync(publisherPath, publisherCode, 'utf8');
      console.log('Patched TimedNotificationPublisher.kt with background LauncherBadge sync.');
    }
  }
}
