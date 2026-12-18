package com.relaychat.customapi;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.os.Build;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.auth.api.signin.GoogleSignInStatusCodes;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;
import java.security.MessageDigest;
import java.util.Locale;

@CapacitorPlugin(name = "GoogleSignInBridge")
public class GoogleSignInPlugin extends Plugin {

    private String resolveServerClientId() {
        Context ctx = getContext();
        int defaultId = ctx.getResources().getIdentifier("default_web_client_id", "string", ctx.getPackageName());
        if (defaultId != 0) {
            String fromGoogleServices = ctx.getString(defaultId).trim();
            if (!fromGoogleServices.isEmpty() && !fromGoogleServices.startsWith("YOUR_")) {
                return fromGoogleServices;
            }
        }
        return ctx.getString(R.string.server_client_id).trim();
    }

    private GoogleSignInClient buildClient() {
        String serverClientId = resolveServerClientId();
        GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                .requestIdToken(serverClientId)
                .requestEmail()
                .requestProfile()
                .build();
        return GoogleSignIn.getClient(getActivity(), gso);
    }

    private String[] getApkFingerprints() {
        String sha1 = "";
        String sha256 = "";
        try {
            Context ctx = getContext();
            PackageManager pm = ctx.getPackageManager();
            String pkg = ctx.getPackageName();
            Signature[] signatures = null;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageInfo info = pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES);
                SigningInfo signingInfo = info.signingInfo;
                if (signingInfo != null) {
                    signatures = signingInfo.hasMultipleSigners()
                            ? signingInfo.getApkContentsSigners()
                            : signingInfo.getSigningCertificateHistory();
                }
            } else {
                signatures = getLegacySignatures(pm, pkg);
            }

            if (signatures != null && signatures.length > 0) {
                byte[] certBytes = signatures[0].toByteArray();
                sha1 = digestHex(certBytes, "SHA-1");
                sha256 = digestHex(certBytes, "SHA-256");
            }
        } catch (Exception ignored) {
            // Leave empty if unavailable
        }
        return new String[] { sha1, sha256 };
    }

    @SuppressWarnings("deprecation")
    private Signature[] getLegacySignatures(PackageManager pm, String pkg) throws PackageManager.NameNotFoundException {
        PackageInfo info = pm.getPackageInfo(pkg, PackageManager.GET_SIGNATURES);
        return info.signatures;
    }

    private String digestHex(byte[] input, String algorithm) {
        try {
            MessageDigest md = MessageDigest.getInstance(algorithm);
            byte[] digest = md.digest(input);
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < digest.length; i++) {
                if (i > 0) sb.append(':');
                sb.append(String.format(Locale.US, "%02X", digest[i] & 0xFF));
            }
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    @PluginMethod
    public void getSigningInfo(PluginCall call) {
        String[] fp = getApkFingerprints();
        JSObject ret = new JSObject();
        ret.put("packageName", getContext().getPackageName());
        ret.put("sha1", fp[0]);
        ret.put("sha256", fp[1]);
        call.resolve(ret);
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        String serverClientId = resolveServerClientId();
        if (serverClientId.isEmpty() || serverClientId.startsWith("YOUR_")) {
            call.reject("Missing server_client_id in android/app/src/main/res/values/strings.xml.");
            return;
        }

        GoogleSignInClient client = buildClient();
        // Signing out of Play Services client ensures the native Gmail account picker always opens.
        client.signOut().addOnCompleteListener(task -> {
            Intent signInIntent = client.getSignInIntent();
            startActivityForResult(call, signInIntent, "handleSignInResult");
        });
    }

    @ActivityCallback
    private void handleSignInResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }

        Intent data = result.getData();
        if (result.getResultCode() == Activity.RESULT_CANCELED && data == null) {
            call.reject("Google Sign-In cancelled.");
            return;
        }

        Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(data);
        try {
            GoogleSignInAccount account = task.getResult(ApiException.class);
            if (account == null) {
                call.reject("No Google account selected.");
                return;
            }

            String idToken = account.getIdToken();
            if (idToken == null || idToken.isEmpty()) {
                call.reject("Google Sign-In failed: missing ID token. Verify Web Client ID & Android SHA-1 in Firebase.");
                return;
            }

            JSObject res = new JSObject();
            res.put("idToken", idToken);
            res.put("email", account.getEmail() != null ? account.getEmail() : "");
            res.put("displayName", account.getDisplayName() != null ? account.getDisplayName() : "");
            res.put("photoUrl", account.getPhotoUrl() != null ? account.getPhotoUrl().toString() : "");
            call.resolve(res);
        } catch (ApiException e) {
            int code = e.getStatusCode();
            if (code == GoogleSignInStatusCodes.SIGN_IN_CANCELLED) {
                call.reject("Google Sign-In cancelled.");
            } else if (code == GoogleSignInStatusCodes.DEVELOPER_ERROR) {
                String[] fp = getApkFingerprints();
                String pkg = getContext().getPackageName();
                call.reject("CODE_10_CONFIG|pkg=" + pkg + "|sha1=" + fp[0] + "|sha256=" + fp[1]);
            } else {
                call.reject("Google Sign-In failed (code " + code + "): " + GoogleSignInStatusCodes.getStatusCodeString(code));
            }
        }
    }

    @PluginMethod
    public void signOut(PluginCall call) {
        GoogleSignInClient client = buildClient();
        client.signOut().addOnCompleteListener(task -> call.resolve());
    }
}
