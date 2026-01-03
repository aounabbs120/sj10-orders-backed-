const router = require('express').Router();
const controller = require('../controllers/orderController');
const auth = require('../middleware/authenticateUser');
router.use(auth);
router.get('/', controller.getMyOrders);
router.post('/', controller.createOrder);
module.exports = router;