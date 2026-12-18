package com.relaychat.customapi;

import android.app.Activity;
import android.content.Intent;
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

@CapacitorPlugin(name = "GoogleSignInBridge")
public class GoogleSignInPlugin extends Plugin {

    private GoogleSignInClient buildClient() {
        String serverClientId = getContext().getString(R.string.server_client_id).trim();
        GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                .requestIdToken(serverClientId)
                .requestEmail()
                .requestProfile()
                .build();
        return GoogleSignIn.getClient(getActivity(), gso);
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        String serverClientId = getContext().getString(R.string.server_client_id).trim();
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
                call.reject("Google Sign-In configuration error (Code 10): Add package com.relaychat.customapi and your keystore SHA-1 to Firebase / Google Cloud Console.");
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
