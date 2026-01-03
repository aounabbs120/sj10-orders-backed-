const db = require('../config/database');
const { v4: uuidv4 } = require('uuid');

exports.addPaymentMethod = async (req, res) => {
    try {
        const { provider_name, account_holder_name, account_number } = req.body;
        const id = uuidv4();
        await db.wallet.execute("INSERT INTO users_payments_method VALUES (?, ?, ?, ?, ?)", [id, req.user.id, provider_name, account_holder_name, account_number]);
        res.status(201).json({ message: "Added" });
    } catch (e) { res.status(500).json({ message: "Error" }); }
};

exports.getPaymentMethods = async (req, res) => {
    try {
        const [rows] = await db.wallet.query("SELECT * FROM users_payments_method WHERE user_id = ?", [req.user.id]);
        res.json(rows);
    } catch (e) { res.status(500).json({ message: "Error" }); }
};

exports.requestWithdrawal = async (req, res) => {
    try {
        const { amount, payment_method_id } = req.body;
        await db.wallet.execute("INSERT INTO user_withdrawals (id, user_id, amount, status, payment_method_id) VALUES (?, ?, ?, 'pending', ?)", [uuidv4(), req.user.id, amount, payment_method_id]);
        res.status(201).json({ message: "Requested" });
    } catch (e) { res.status(500).json({ message: "Error" }); }
};