const router = require('express').Router();
const { protect } = require('../middleware/auth');
const payment = require('../controllers/paymentController');
router.use(protect);
router.post('/create-order', payment.createPayment);
router.post('/cod', payment.createCodOrder);
router.post('/retry/:orderId', payment.retryPayment);
router.post('/verify', payment.verifyPayment);
module.exports = router;
