const router = require('express').Router();
const c = require('../controllers/orderController');
const { protect } = require('../middleware/auth');
router.use(protect);
router.get('/mine', c.mine);
router.get('/:id', c.getOne);
router.patch('/:id/cancel', c.cancel);
module.exports = router;
