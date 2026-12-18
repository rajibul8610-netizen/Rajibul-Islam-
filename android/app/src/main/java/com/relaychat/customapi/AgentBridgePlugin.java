package com.relaychat.customapi;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.provider.Settings;
import android.text.TextUtils;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

@CapacitorPlugin(name = "AgentBridge")
public class AgentBridgePlugin extends Plugin {

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("accessibilityEnabled", isAccessibilityServiceEnabled(getContext()));

        JSArray apps = new JSArray();
        apps.put("Facebook");
        apps.put("Messenger");
        apps.put("TikTok");
        apps.put("WhatsApp");
        ret.put("allowedApps", apps);

        call.resolve(ret);
    }

    @PluginMethod
    public void openAccessibilitySettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void executePlan(PluginCall call) {
        boolean confirmed = Boolean.TRUE.equals(call.getBoolean("confirmed", false));
        String planJson = call.getString("planJson", "");

        if (!confirmed) {
            JSObject res = new JSObject();
            res.put("success", false);
            res.put("executedSteps", 0);
            res.put("message", "Execution denied: explicit user confirmation is required.");
            call.resolve(res);
            return;
        }

        if (!isAccessibilityServiceEnabled(getContext()) || RelayAccessibilityService.getInstance() == null) {
            JSObject res = new JSObject();
            res.put("success", false);
            res.put("executedSteps", 0);
            res.put("message", "Accessibility Service is not enabled. Enable RelayChat Agent in Android Settings.");
            call.resolve(res);
            return;
        }

        try {
            JSONObject plan = new JSONObject(planJson);
            AgentSecurityGuard.ValidationResult check = AgentSecurityGuard.validatePlan(plan);
            if (!check.allowed) {
                JSObject res = new JSObject();
                res.put("success", false);
                res.put("executedSteps", 0);
                res.put("message", "Blocked by native security guard: " + check.message);
                call.resolve(res);
                return;
            }

            int count = RelayAccessibilityService.getInstance().executeValidatedPlan(plan);
            JSObject res = new JSObject();
            res.put("success", count > 0);
            res.put("executedSteps", count);
            res.put("message", count > 0
                ? "Executed " + count + " validated step(s) safely."
                : "No steps were executed.");
            call.resolve(res);
        } catch (Exception ex) {
            JSObject res = new JSObject();
            res.put("success", false);
            res.put("executedSteps", 0);
            res.put("message", "Failed to parse action plan: " + ex.getMessage());
            call.resolve(res);
        }
    }

    private boolean isAccessibilityServiceEnabled(Context context) {
        ComponentName expected = new ComponentName(context, RelayAccessibilityService.class);
        String enabledServices = Settings.Secure.getString(
            context.getContentResolver(),
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        );
        if (enabledServices == null) return false;

        TextUtils.SimpleStringSplitter splitter = new TextUtils.SimpleStringSplitter(':');
        splitter.setString(enabledServices);
        while (splitter.hasNext()) {
            String componentStr = splitter.next();
            ComponentName enabled = ComponentName.unflattenFromString(componentStr);
            if (enabled != null && enabled.equals(expected)) {
                return true;
            }
        }
        return false;
    }
}
