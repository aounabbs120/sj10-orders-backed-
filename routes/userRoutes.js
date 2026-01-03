const router = require('express').Router();
const controller = require('../controllers/userController');
const auth = require('../middleware/authenticateUser');
router.use(auth);
router.get('/profile', controller.getMyProfile);
router.put('/profile', controller.updateMyProfile);
router.put('/password', controller.changePassword);
module.exports = router;