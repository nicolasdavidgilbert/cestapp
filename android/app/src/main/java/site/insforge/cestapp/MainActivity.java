package site.insforge.cestapp;

import android.graphics.Color;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeBrowserPlugin.class);
        registerPlugin(NativeSessionPlugin.class);
        super.onCreate(savedInstanceState);
        // Seen until the page paints; white by default.
        getBridge().getWebView().setBackgroundColor(Color.parseColor("#141612"));
    }
}
