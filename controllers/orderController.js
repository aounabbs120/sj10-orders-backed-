const db = require('../config/database');
const { clients } = require('../config/tursoConnection');
const { v4: uuidv4 } = require('uuid');
const axios = require('axios');
const { calculateCommission } = require('../utils/commissionCalculator');
const { calculateDeliveryFee } = require('../utils/deliveryCalculator');

const fetchProductsFromTurso = async (productIds) => {
    if (!productIds || productIds.length === 0) return [];
    const uniqueIds = [...new Set(productIds)];
    const promises = Object.values(clients).map(async (client) => {
        try {
            const placeholders = uniqueIds.map(() => '?').join(',');
            const res = await client.execute({
                sql: `SELECT id, title, price, discounted_price, supplier_id, image_urls, package_information FROM products WHERE id IN (${placeholders})`,
                args: uniqueIds
            });
            return res.rows;
        } catch (e) { return []; }
    });
    return (await Promise.all(promises)).flat();
};

exports.createOrder = async (req, res) => {
    const orderConnection = await db.orders.getConnection();
    const cartConnection = await db.carts.getConnection();

    try {
        const userId = req.user.id;
        const { customer_name, customer_phone, customer_address, items, customer_email, customer_city } = req.body;
        
        await orderConnection.beginTransaction();
        await cartConnection.beginTransaction();

        let finalItemsToOrder = [];
        let isDirectBuy = false;

        // Logic: Did user buy from Cart or "Buy Now"?
        if (items && items.length > 0) {
            isDirectBuy = true;
            finalItemsToOrder = items.map(item => ({
                product_id: item.productId, 
                quantity: parseInt(item.quantity), 
                options: item.options || {}, 
                profit: parseFloat(item.profit || 0)
            }));
        } else {
            // Read from Cart DB (Cross-Service Read)
            const [cartRows] = await cartConnection.query("SELECT * FROM cart WHERE user_id = ?", [userId]);
            if (cartRows.length === 0) throw new Error("Cart is empty.");
            finalItemsToOrder = cartRows.map(row => ({
                product_id: row.product_id,
                quantity: row.quantity,
                options: (typeof row.options === 'string') ? JSON.parse(row.options) : {},
                profit: parseFloat(row.profit) || 0
            }));
        }

        // Fetch Real-time Product Data from Turso (Snapshotting)
        const productIds = finalItemsToOrder.map(item => item.product_id);
        const products = await fetchProductsFromTurso(productIds);
        const productMap = new Map(products.map(p => [p.id, p]));

        const itemsBySupplier = {};
        let productsPrice = 0, totalUserProfit = 0, totalDeliveryFee = 0, totalCommission = 0;

        for (const item of finalItemsToOrder) {
            const product = productMap.get(item.product_id);
            if (!product) throw new Error(`Product ${item.product_id} unavailable.`);

            const basePrice = parseFloat(product.discounted_price || product.price);
            productsPrice += basePrice * item.quantity;
            totalUserProfit += item.profit * item.quantity;
            
            const delivery = calculateDeliveryFee(product.package_information) * item.quantity;
            totalDeliveryFee += delivery;
            const comm = calculateCommission(basePrice) * item.quantity;
            totalCommission += comm;

            const supplierId = product.supplier_id || 'unknown';
            if (!itemsBySupplier[supplierId]) itemsBySupplier[supplierId] = [];
            
            itemsBySupplier[supplierId].push({
                ...item,
                title: product.title,
                price_at_purchase: basePrice,
                system_commission: comm,
                delivery_charge: delivery,
            });
        }
        
        const finalPriceForCustomer = productsPrice + totalUserProfit + totalDeliveryFee + totalCommission;
        const newOrderId = uuidv4();

        // Save Order to DB
        await orderConnection.execute(
            `INSERT INTO orders (id, user_id, customer_name, customer_phone, customer_email, customer_address, customer_city, total_price, total_delivery_charge, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Processing', NOW())`,
            [newOrderId, userId, customer_name, customer_phone, customer_email, customer_address, customer_city, finalPriceForCustomer, totalDeliveryFee]
        );

        // Save Order Items & Shipments
        for (const supplierId in itemsBySupplier) {
            const supplierItems = itemsBySupplier[supplierId];
            const newShipmentId = uuidv4();
            await orderConnection.execute("INSERT INTO shipments (id, order_id, supplier_id, current_status) VALUES (?, ?, ?, 'processing')", [newShipmentId, newOrderId, supplierId]);
            const orderItemValues = supplierItems.map(item => [
                newOrderId, item.product_id, item.quantity, item.price_at_purchase, 
                JSON.stringify(item.options), item.profit, item.system_commission, 
                item.delivery_charge, 'pending'
            ]);
            await orderConnection.query("INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase, options, profit, system_commission, delivery_charge, commission_status) VALUES ?", [orderItemValues]);
        }

        // Clear Cart if needed
        if (!isDirectBuy) {
            await cartConnection.execute("DELETE FROM cart WHERE user_id = ?", [userId]);
        }

        await orderConnection.commit();
        await cartConnection.commit();

        // NOTIFY SUPPLIERS (Async - Fire and Forget)
        for (const supplierId in itemsBySupplier) {
            const supplierTotal = itemsBySupplier[supplierId].reduce((sum, i) => sum + (i.price_at_purchase * i.quantity), 0);
            if (process.env.SUPPLIER_BACKEND_URL) {
                axios.post(`${process.env.SUPPLIER_BACKEND_URL}/api/internal/notify/new-order`, {
                    orderId: newOrderId, supplierId, total_price: supplierTotal, productName: itemsBySupplier[supplierId][0].title
                }, { headers: { 'x-internal-api-key': process.env.INTERNAL_API_KEY }, timeout: 5000 }).catch(e => console.error("Notify failed", e.message));
            }
        }

        res.status(201).json({ message: "Order placed successfully!", orderId: newOrderId });

    } catch (error) {
        await orderConnection.rollback();
        await cartConnection.rollback();
        res.status(500).json({ message: "Failed to create order.", error: error.message });
    } finally {
        orderConnection.release();
        cartConnection.release();
    }
};

exports.getMyOrders = async (req, res) => {
    try {
        const [orders] = await db.orders.query("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC", [req.user.id]);
        res.status(200).json(orders);
    } catch (error) {
        res.status(500).json({ message: "Failed to fetch orders." });
    }
};