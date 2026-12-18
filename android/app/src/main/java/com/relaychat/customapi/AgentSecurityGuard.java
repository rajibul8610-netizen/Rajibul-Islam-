package com.relaychat.customapi;

import android.view.accessibility.AccessibilityNodeInfo;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

public final class AgentSecurityGuard {

    private static final Map<String, String> ALLOWED_PACKAGES;
    private static final Set<String> ALLOWED_PACKAGE_NAMES;
    private static final Set<String> ALLOWED_ACTIONS;
    private static final List<String> BLOCKED_KEYWORDS;

    static {
        Map<String, String> pkgs = new HashMap<>();
        pkgs.put("facebook", "com.facebook.katana");
        pkgs.put("fb", "com.facebook.katana");
        pkgs.put("com.facebook.katana", "com.facebook.katana");
        pkgs.put("messenger", "com.facebook.orca");
        pkgs.put("com.facebook.orca", "com.facebook.orca");
        pkgs.put("tiktok", "com.zhiliaoapp.musically");
        pkgs.put("com.zhiliaoapp.musically", "com.zhiliaoapp.musically");
        pkgs.put("com.ss.android.ugc.trill", "com.ss.android.ugc.trill");
        pkgs.put("whatsapp", "com.whatsapp");
        pkgs.put("com.whatsapp", "com.whatsapp");
        ALLOWED_PACKAGES = Collections.unmodifiableMap(pkgs);

        ALLOWED_PACKAGE_NAMES = Collections.unmodifiableSet(new HashSet<>(Arrays.asList(
            "com.facebook.katana",
            "com.facebook.orca",
            "com.zhiliaoapp.musically",
            "com.ss.android.ugc.trill",
            "com.whatsapp"
        )));

        ALLOWED_ACTIONS = Collections.unmodifiableSet(new HashSet<>(Arrays.asList(
            "open_app",
            "open_chat",
            "search",
            "click",
            "type_text",
            "send_message",
            "create_post",
            "scroll"
        )));

        BLOCKED_KEYWORDS = Collections.unmodifiableList(Arrays.asList(
            "bkash", "বিকাশ",
            "nagad", "নগদ",
            "rocket", "রকেট",
            "upay", "উপায়",
            "bank", "ব্যাংক", "banking",
            "payment", "পেমেন্ট", "send money", "cash out", "cashout", "recharge",
            "card", "কার্ড", "cvv",
            "wallet", "ওয়ালেট",
            "loan", "লোন",
            "transaction", "transfer money",
            "password", "পাসওয়ার্ড", "passcode",
            "otp", "ওটিপি", "2fa", "two-factor", "verification code",
            "security", "সিকিউরিটি",
            "permission", "পারমিশন",
            "accessibility",
            "delete account", "ডিলিট অ্যাকাউন্ট", "remove account", "deactivate account",
            "factory reset", "uninstall",
            "settings", "সেটিংস"
        ));
    }

    private AgentSecurityGuard() {}

    public static final class ValidationResult {
        public final boolean allowed;
        public final String message;

        public ValidationResult(boolean allowed, String message) {
            this.allowed = allowed;
            this.message = message;
        }
    }

    public static String resolveAllowedPackage(String appName) {
        if (appName == null) return null;
        return ALLOWED_PACKAGES.get(appName.trim().toLowerCase(Locale.ROOT));
    }

    public static boolean isAllowedPackageName(CharSequence packageName) {
        if (packageName == null) return false;
        return ALLOWED_PACKAGE_NAMES.contains(packageName.toString());
    }

    public static String findBlockedKeyword(String text) {
        if (text == null || text.isEmpty()) return null;
        String lower = text.toLowerCase(Locale.ROOT);
        for (String kw : BLOCKED_KEYWORDS) {
            if (lower.contains(kw.toLowerCase(Locale.ROOT))) {
                return kw;
            }
        }
        return null;
    }

    public static ValidationResult validatePlan(JSONObject plan) {
        if (plan == null) {
            return new ValidationResult(false, "Empty action plan.");
        }

        String status = plan.optString("status", "");
        if ("blocked".equalsIgnoreCase(status)) {
            return new ValidationResult(false, plan.optString("reason", "Plan marked as blocked."));
        }

        JSONArray steps = plan.optJSONArray("steps");
        if (steps == null || steps.length() == 0) {
            return new ValidationResult(false, "No executable steps in plan.");
        }

        for (int i = 0; i < steps.length(); i++) {
            JSONObject step = steps.optJSONObject(i);
            if (step == null) {
                return new ValidationResult(false, "Invalid step format at index " + i);
            }

            String app = step.optString("app", "");
            String action = step.optString("action", "").trim().toLowerCase(Locale.ROOT);
            String target = step.optString("target", "");
            String text = step.optString("text", "");

            if (resolveAllowedPackage(app) == null) {
                return new ValidationResult(false, "Blocked disallowed app: " + app);
            }

            if (!ALLOWED_ACTIONS.contains(action)) {
                return new ValidationResult(false, "Blocked disallowed action: " + action);
            }

            String combined = app + " " + action + " " + target + " " + text;
            String hit = findBlockedKeyword(combined);
            if (hit != null) {
                return new ValidationResult(false, "Blocked by security keyword: " + hit);
            }
        }

        return new ValidationResult(true, "Validated");
    }

    public static boolean isScreenSafe(AccessibilityNodeInfo root) {
        if (root == null) return false;
        if (!isAllowedPackageName(root.getPackageName())) {
            return false;
        }
        return scanNodeSafety(root, 0);
    }

    private static boolean scanNodeSafety(AccessibilityNodeInfo node, int depth) {
        if (node == null || depth > 25) return true;
        if (node.isPassword()) {
            return false;
        }

        CharSequence text = node.getText();
        if (text != null && findBlockedKeyword(text.toString()) != null) {
            return false;
        }

        CharSequence desc = node.getContentDescription();
        if (desc != null && findBlockedKeyword(desc.toString()) != null) {
            return false;
        }

        int childCount = node.getChildCount();
        for (int i = 0; i < childCount; i++) {
            AccessibilityNodeInfo child = node.getChild(i);
            if (child != null) {
                boolean safe = scanNodeSafety(child, depth + 1);
                if (!safe) return false;
            }
        }
        return true;
    }
}
