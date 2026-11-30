package io.github.githitosh.eventbook;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /* The app draws behind the status bar and the navigation bar on every Android, not only where
       Android 15 makes it so: then Capacitor's system bars tell the page how much room the bars take
       (src/index.html: the names top and foot), and the bars take the page's own colours, light or dark.

       After super.onCreate, on purpose: that is where Capacitor changes from the theme of the opening
       screen to the app's own and makes the window. Asked for before, the window would be made with the
       opening screen's theme, and stay so. */
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
