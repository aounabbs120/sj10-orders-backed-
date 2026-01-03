const db = require('../config/database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

exports.register = async (req, res) => {
    try {
        const { fullName, email, password, phone } = req.body;
        if (!fullName || !email || !password) return res.status(400).json({ message: 'Missing fields' });

        const [existing] = await db.users.query("SELECT email FROM users WHERE email = ?", [email]);
        if (existing.length > 0) return res.status(409).json({ message: 'Email taken' });

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUserId = uuidv4();

        await db.users.execute(
            `INSERT INTO users (id, full_name, email, password_hash, phone, role, status) VALUES (?, ?, ?, ?, ?, 'customer', 'active')`,
            [newUserId, fullName, email, hashedPassword, phone || null]
        );

        res.status(201).json({ message: 'Registered successfully!', userId: newUserId });
    } catch (error) {
        res.status(500).json({ message: 'Registration failed.' });
    }
};

exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;
        const [rows] = await db.users.query("SELECT * FROM users WHERE email = ?", [email]);
        if (rows.length === 0) return res.status(401).json({ message: 'Invalid credentials' });

        const user = rows[0];
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });

        await db.users.query("UPDATE users SET last_login_at = NOW() WHERE id = ?", [user.id]);

        const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
        res.json({ message: 'Login successful', token });
    } catch (error) {
        res.status(500).json({ message: 'Login failed.' });
    }
};