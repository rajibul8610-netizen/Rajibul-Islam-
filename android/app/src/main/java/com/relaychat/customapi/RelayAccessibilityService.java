package com.relaychat.customapi;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public class RelayAccessibilityService extends AccessibilityService {

    private static volatile RelayAccessibilityService instance;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    public static RelayAccessibilityService getInstance() {
        return instance;
    }

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        instance = this;
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        // Events are observed on demand when executing validated JSON steps
    }

    @Override
    public void onInterrupt() {
        mainHandler.removeCallbacksAndMessages(null);
    }

    @Override
    public void onDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        instance = null;
        super.onDestroy();
    }

    public int executeValidatedPlan(JSONObject plan) {
        AgentSecurityGuard.ValidationResult check = AgentSecurityGuard.validatePlan(plan);
        if (!check.allowed) {
            return 0;
        }

        JSONArray steps = plan.optJSONArray("steps");
        if (steps == null) return 0;

        long delayMs = 0L;
        for (int i = 0; i < steps.length(); i++) {
            JSONObject step = steps.optJSONObject(i);
            if (step == null) continue;

            final String app = step.optString("app", "");
            final String action = step.optString("action", "").trim().toLowerCase(Locale.ROOT);
            final String target = step.optString("target", "");
            final String text = step.optString("text", "");

            mainHandler.postDelayed(() -> performSingleStep(app, action, target, text, true), delayMs);
            if ("open_app".equals(action)) {
                delayMs += 2000L;
            } else if ("open_chat".equals(action) || "search".equals(action)) {
                delayMs += 1100L;
            } else {
                delayMs += 800L;
            }
        }
        return steps.length();
    }

    private void performSingleStep(
        String app,
        String action,
        String target,
        String text,
        boolean allowTransitionRetry
    ) {
        String pkg = AgentSecurityGuard.resolveAllowedPackage(app);
        if (pkg == null) return;

        if ("open_app".equals(action)) {
            launchAllowedPackage(pkg);
            return;
        }

        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) {
            if (allowTransitionRetry) {
                mainHandler.postDelayed(
                    () -> performSingleStep(app, action, target, text, false),
                    900L
                );
            }
            return;
        }

        CharSequence currentPkg = root.getPackageName();
        if (currentPkg != null && getPackageName().equals(currentPkg.toString())) {
            if (allowTransitionRetry) {
                mainHandler.postDelayed(
                    () -> performSingleStep(app, action, target, text, false),
                    900L
                );
            }
            return;
        }

        // Abort immediately if current screen is outside allowlist or shows password/OTP/payment
        if (!AgentSecurityGuard.isScreenSafe(root)) {
            return;
        }

        switch (action) {
            case "open_chat":
            case "click":
                clickNodeByTextOrDesc(root, target);
                break;
            case "search": {
                final String query = text.isEmpty() ? target : text;
                if (!typeIntoEditable(root, query)) {
                    if (clickNodeByTextOrDesc(root, "Search") || clickNodeByTextOrDesc(root, "সার্চ")) {
                        mainHandler.postDelayed(() -> {
                            AccessibilityNodeInfo updatedRoot = getRootInActiveWindow();
                            if (AgentSecurityGuard.isScreenSafe(updatedRoot)) {
                                typeIntoEditable(updatedRoot, query);
                            }
                        }, 550L);
                    }
                } else {
                    clickNodeByTextOrDesc(root, "Search");
                }
                break;
            }
            case "type_text":
                typeIntoEditable(root, text.isEmpty() ? target : text);
                break;
            case "send_message":
                if (!text.isEmpty()) {
                    typeIntoEditable(root, text);
                }
                if (!clickNodeByTextOrDesc(root, "Send")) {
                    clickNodeByTextOrDesc(root, "পাঠান");
                }
                break;
            case "create_post":
                if (!text.isEmpty()) {
                    typeIntoEditable(root, text);
                }
                break;
            case "scroll":
                scrollForward(root);
                break;
            default:
                break;
        }
    }

    private void launchAllowedPackage(String packageName) {
        if (!AgentSecurityGuard.isAllowedPackageName(packageName)) return;
        PackageManager pm = getPackageManager();
        Intent launchIntent = pm.getLaunchIntentForPackage(packageName);
        if (launchIntent == null && "com.zhiliaoapp.musically".equals(packageName)) {
            launchIntent = pm.getLaunchIntentForPackage("com.ss.android.ugc.trill");
        }
        if (launchIntent != null) {
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(launchIntent);
        }
    }

    private boolean clickNodeByTextOrDesc(AccessibilityNodeInfo root, String targetText) {
        if (root == null || targetText == null || targetText.trim().isEmpty()) return false;
        String query = targetText.trim();
        List<AccessibilityNodeInfo> matches = root.findAccessibilityNodeInfosByText(query);
        if (matches != null && !matches.isEmpty()) {
            for (AccessibilityNodeInfo node : matches) {
                AccessibilityNodeInfo clickable = findClickableParent(node);
                if (clickable != null && clickable.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
                    return true;
                }
            }
        }

        AccessibilityNodeInfo fallbackMatch = findNodeByContentDesc(root, query.toLowerCase(Locale.ROOT), 0);
        if (fallbackMatch != null) {
            AccessibilityNodeInfo clickable = findClickableParent(fallbackMatch);
            if (clickable != null) {
                return clickable.performAction(AccessibilityNodeInfo.ACTION_CLICK);
            }
        }
        return false;
    }

    private AccessibilityNodeInfo findNodeByContentDesc(
        AccessibilityNodeInfo node,
        String lowerQuery,
        int depth
    ) {
        if (node == null || depth > 22) return null;
        CharSequence desc = node.getContentDescription();
        if (desc != null && desc.toString().toLowerCase(Locale.ROOT).contains(lowerQuery)) {
            return node;
        }
        CharSequence txt = node.getText();
        if (txt != null && txt.toString().toLowerCase(Locale.ROOT).contains(lowerQuery)) {
            return node;
        }
        int count = node.getChildCount();
        for (int i = 0; i < count; i++) {
            AccessibilityNodeInfo found = findNodeByContentDesc(node.getChild(i), lowerQuery, depth + 1);
            if (found != null) return found;
        }
        return null;
    }

    private AccessibilityNodeInfo findClickableParent(AccessibilityNodeInfo node) {
        AccessibilityNodeInfo current = node;
        int hops = 0;
        while (current != null && hops < 6) {
            if (current.isClickable()) {
                return current;
            }
            current = current.getParent();
            hops++;
        }
        return null;
    }

    private boolean typeIntoEditable(AccessibilityNodeInfo root, String value) {
        if (root == null || value == null) return false;
        AccessibilityNodeInfo editable = findFirstEditableNode(root, 0);
        if (editable == null || editable.isPassword()) return false;

        Bundle args = new Bundle();
        args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, value);
        return editable.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
    }

    private AccessibilityNodeInfo findFirstEditableNode(AccessibilityNodeInfo node, int depth) {
        if (node == null || depth > 22) return null;
        if (node.isEditable() && !node.isPassword()) {
            return node;
        }
        int count = node.getChildCount();
        for (int i = 0; i < count; i++) {
            AccessibilityNodeInfo found = findFirstEditableNode(node.getChild(i), depth + 1);
            if (found != null) return found;
        }
        return null;
    }

    private boolean scrollForward(AccessibilityNodeInfo node) {
        if (node == null) return false;
        if (node.isScrollable()) {
            return node.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD);
        }
        int count = node.getChildCount();
        for (int i = 0; i < count; i++) {
            if (scrollForward(node.getChild(i))) return true;
        }
        return false;
    }
}
