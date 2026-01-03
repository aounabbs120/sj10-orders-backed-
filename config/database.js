require('dotenv').config();
const mysql = require('mysql2/promise');
const { URL } = require('url');

const createPool = (connectionUrl) => {
    if (!connectionUrl) return null;
    try {
        const url = new URL(connectionUrl);
        return mysql.createPool({
            host: url.hostname,
            user: url.username,
            password: url.password,
            database: url.pathname.substring(1),
            port: url.port || 3306,
            ssl: { rejectUnauthorized: true },
            waitForConnections: true,
            connectionLimit: 1, // Vercel Optimization
            queueLimit: 0,
            connectTimeout: 20000,
            enableKeepAlive: true
        });
    } catch (error) {
        console.error(`🔴 DB Config Error`, error);
        return null;
    }
};

const pools = {
    users: createPool(process.env.DB_USERS_URL),
    orders: createPool(process.env.DB_ORDERS_URL),
    wallet: createPool(process.env.DB_WALLET_URL),
    chats: createPool(process.env.DB_CHATS_URL),
    notifications: createPool(process.env.DB_NOTIFICATIONS_URL),
    carts: createPool(process.env.DB_CARTS_URL) // Needed for checkout logic
};

module.exports = pools;