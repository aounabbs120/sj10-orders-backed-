const db = require('../config/database');
const bcrypt = require('bcryptjs');

exports.getMyProfile = async (req, res) => {
    try {
        const userId = req.user.id; 
        const [userRows, paymentRows] = await Promise.all([
            db.users.query("SELECT * FROM users WHERE id = ?", [userId]),
            db.wallet.query("SELECT * FROM users_payments_method WHERE user_id = ?", [userId])
        ]);
        
        if (userRows[0].length === 0) return res.status(404).json({ message: "User not found." });
        
        const fullProfile = { ...userRows[0][0], payment_methods: paymentRows[0] };
        delete fullProfile.password_hash;
        res.status(200).json(fullProfile);
    } catch (error) { res.status(500).json({ message: "Error" }); }
};

exports.updateMyProfile = async (req, res) => {
    try {
        const { fullName, phone, profilePic } = req.body;
        const fields = [], values = [];
        if (fullName) { fields.push('full_name = ?'); values.push(fullName); }
        if (phone) { fields.push('phone = ?'); values.push(phone); }
        if (profilePic) { fields.push('profile_pic = ?'); values.push(profilePic); }

        if (fields.length === 0) return res.status(400).json({ message: "No fields" });
        values.push(req.user.id);
        
        await db.users.execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
        res.status(200).json({ message: "Updated" });
    } catch (error) { res.status(500).json({ message: "Error" }); }
};

exports.changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword || newPassword.length < 6) return res.status(400).json({ message: "Invalid input" });

        const [rows] = await db.users.query("SELECT password_hash FROM users WHERE id = ?", [req.user.id]);
        if (!await bcrypt.compare(currentPassword, rows[0].password_hash)) return res.status(401).json({ message: "Wrong password" });

        const newHash = await bcrypt.hash(newPassword, 10);
        await db.users.execute("UPDATE users SET password_hash = ? WHERE id = ?", [newHash, req.user.id]);
        res.status(200).json({ message: "Password changed" });
    } catch (error) { res.status(500).json({ message: "Error" }); }
};