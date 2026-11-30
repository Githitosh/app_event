package io.github.githitosh.eventbook;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /* The app draws behind the status bar and the navigation bar on every Android, not only where
       Android 15 makes it so: then Capacitor's system bars tell the page how much room the bars take
       (src/index.html: --top, --foot), and the bars take the page's own colours, light or dark. */
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);
    }
}
