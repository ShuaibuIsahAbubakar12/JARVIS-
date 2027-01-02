package com.thegreat.jarvis;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.JSObject;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.List;

@CapacitorPlugin(name = "AppDiscovery")
public class AppDiscoveryPlugin extends Plugin {

    @PluginMethod
    public void getInstalledApps(PluginCall call) {

        try {
            PackageManager pm = getContext().getPackageManager();

            Intent intent = new Intent(Intent.ACTION_MAIN);
            intent.addCategory(Intent.CATEGORY_LAUNCHER);

            List<ResolveInfo> apps =
                pm.queryIntentActivities(intent, 0);

            JSONArray appList = new JSONArray();

            for (ResolveInfo info : apps) {

                String packageName =
                    info.activityInfo.packageName;

                String appName =
                    info.loadLabel(pm).toString();

                JSONObject app = new JSONObject();

                app.put("name", appName);
                app.put("packageName", packageName);

                appList.put(app);
            }

            JSObject result = new JSObject();
            result.put("apps", appList);

            call.resolve(result);

        } catch (Exception error) {

            call.reject(
                "Unable to discover installed apps",
                error
            );
        }
    }

    // OPEN ANDROID SETTINGS
    @PluginMethod
    public void openSettings(PluginCall call) {
        try {
            Intent intent = new Intent(
                android.provider.Settings.ACTION_SETTINGS
            );

            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);

            call.resolve();

        } catch (Exception error) {
            call.reject("Unable to open Android Settings", error);
        }
    }

}
