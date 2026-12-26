const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const uploadDir = path.join(__dirname, '../uploads/products');
fs.mkdirSync(uploadDir, { recursive: true });
const { protect, adminOnly } = require('../middleware/auth');
const c = require('../controllers/adminController');
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9.-]/g, '')}`)
});
const upload = multer({ storage, limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype))
});
router.use(protect, adminOnly);
router.get('/dashboard', c.dashboard);
router.get('/orders', c.orders);
router.patch('/orders/:id', c.updateOrder);
router.post('/products', upload.single('image'), c.createProduct);
router.put('/products/:id', upload.single('image'), c.updateProduct);
router.delete('/products/:id', c.deleteProduct);
module.exports = router;