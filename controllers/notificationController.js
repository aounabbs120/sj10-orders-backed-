const db = require('../config/database');
const webpush = require('web-push');

webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:admin@sj10.com",
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
);

exports.getVapidPublicKey = (req, res) => res.send(process.env.VAPID_PUBLIC_KEY);

exports.subscribeUser = async (req, res) => {
    try {
        await db.notifications.execute(
            "INSERT INTO user_subscriptions (user_id, subscription) VALUES (?, ?)", 
            [req.user.id, JSON.stringify(req.body.subscription)]
        );
        res.status(201).json({ message: "Subscribed" });
    } catch (e) { res.status(500).json({ message: "Error" }); }
};

exports.getMyNotifications = async (req, res) => {
    try {
        const [rows] = await db.notifications.query(
            "SELECT * FROM notification_logs WHERE recipient_id = ? AND recipient_type = 'user' ORDER BY created_at DESC LIMIT 50", 
            [req.user.id]
        );
        res.json({ notifications: rows, unreadCount: rows.filter(r => r.is_read === 0).length });
    } catch (e) { res.status(500).json({ message: "Error" }); }
};

exports.markAsRead = async (req, res) => {
    try {
        await db.notifications.query(
            "UPDATE notification_logs SET is_read = 1 WHERE recipient_id = ? AND id IN (?)",
            [req.user.id, req.body.notificationIds]
        );
        res.json({ message: "Read" });
    } catch (e) { res.status(500).json({ message: "Error" }); }
};

exports.sendPushToUser = async (userId, payload) => {
    try {
        const [subs] = await db.notifications.query("SELECT subscription FROM user_subscriptions WHERE user_id = ?", [userId]);
        const promises = subs.map(sub => {
            let s = typeof sub.subscription === 'string' ? JSON.parse(sub.subscription) : sub.subscription;
            return webpush.sendNotification(s, JSON.stringify(payload)).catch(e => {});
        });
        await Promise.all(promises);
    } catch(e) {}
};