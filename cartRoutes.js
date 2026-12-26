const router = require('express').Router();
const c = require('../controllers/cartController');
const { protect } = require('../middleware/auth');
router.use(protect);
router.get('/', c.getCart);
router.post('/items', c.addItem);
router.patch('/items/:productId', c.updateItem);
router.delete('/items/:productId', c.removeItem);
module.exports = router;