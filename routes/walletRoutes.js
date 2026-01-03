const router = require('express').Router();
const controller = require('../controllers/walletController');
const auth = require('../middleware/authenticateUser');
router.use(auth);
router.get('/payment-methods', controller.getPaymentMethods);
router.post('/payment-methods', controller.addPaymentMethod);
router.post('/withdrawals', controller.requestWithdrawal);
module.exports = router;