package app.novelia.reader;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.os.Build;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

public class NoveliaFirebaseMessagingService extends FirebaseMessagingService {
    private static final String CHANNEL_ID = "novelia_updates";

    @Override
    public void onNewToken(String token) {
        super.onNewToken(token);
        getSharedPreferences("novelia_push", MODE_PRIVATE).edit().putString("fcm_token", token).apply();
        MainActivity.onFcmTokenUpdated(token);
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        super.onMessageReceived(message);
        Map<String, String> data = message.getData();
        RemoteMessage.Notification notification = message.getNotification();
        String title = notification != null && notification.getTitle() != null
            ? notification.getTitle() : (data.get("title") == null ? "Novelia" : data.get("title"));
        String body = notification != null && notification.getBody() != null
            ? notification.getBody() : (data.get("body") == null ? "Tu as une nouvelle notification." : data.get("body"));
        String url = (data.get("url") == null ? "https://johntoulassi31-rgb.github.io/novelia/notifications.html" : data.get("url"));
        showNotification(title, body, url, message.getMessageId());
    }

    private void showNotification(String title, String body, String url, String messageId) {
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Actualités Novelia", NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription("Nouveaux chapitres, commentaires, abonnements et annonces.");
            manager.createNotificationChannel(channel);
        }
        Intent openApp = new Intent(this, MainActivity.class);
        openApp.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        openApp.putExtra("novelia_url", url);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pendingIntent = PendingIntent.getActivity(this, 0, openApp, flags);
        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(this, CHANNEL_ID) : new Notification.Builder(this);
        builder.setSmallIcon(R.mipmap.ic_launcher).setContentTitle(title).setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body)).setAutoCancel(true).setContentIntent(pendingIntent);
        int id = messageId == null ? (int) System.currentTimeMillis() : messageId.hashCode();
        manager.notify(id, builder.build());
    }
}
