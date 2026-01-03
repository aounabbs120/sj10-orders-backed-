const db = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const { sendPushToUser } = require('./notificationController');

exports.notifyUserOrderUpdate = async (req, res) => {
    let notifConn;
    try {
        const { orderId, title, body, type } = req.body;
        
        const [orders] = await db.orders.query("SELECT user_id FROM orders WHERE id = ?", [orderId]);
        if(orders.length === 0) return res.status(404).json({message: "Order not found"});
        
        const userId = orders[0].user_id;
        notifConn = await db.notifications.getConnection();
        
        const notifId = uuidv4();
        await notifConn.execute(
            `INSERT INTO notification_logs (id, recipient_id, recipient_type, title, body, action_url, type, is_read) VALUES (?, ?, 'user', ?, ?, ?, ?, 0)`,
            [notifId, userId, title, body, `/orders/${orderId}`, type || 'info']
        );

        await sendPushToUser(userId, { title, body, url: `/orders/${orderId}` });
        res.json({message: "Processed"});
    } catch (e) {
        res.status(500).json({message: "Error"});
    } finally {
        if(notifConn) notifConn.release();
    }
};