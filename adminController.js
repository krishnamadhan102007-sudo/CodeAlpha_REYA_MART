const crypto = require('crypto');
const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');

exports.createProduct = async (req, res, next) => {
  try {
    const price = Number(req.body.price);
    const data = {
      sku: String(req.body.sku || `RM-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`).toUpperCase(),
      name: String(req.body.name || '').trim(),
      brand: String(req.body.brand || 'REYA MART').trim(),
      category: String(req.body.category || '').trim(),
      description: String(req.body.description || '').trim(),
      price,
      mrp: Number(req.body.mrp || price),
      stock: Number(req.body.stock || 0),
      imageUrl: req.file ? `/uploads/products/${req.file.filename}` : String(req.body.imageUrl || '/images/product-placeholder.svg'),
      galleryImages: req.file ? [`/uploads/products/${req.file.filename}`] : [],
      active: true
    };
    const product = await Product.create(data);
    res.status(201).json(product);
  } catch (e) { next(e); }
};
exports.updateProduct = async (req, res, next) => {
  try {
    const data = { ...req.body };
    delete data._id; delete data.sku;
    if (req.file) { data.imageUrl = `/uploads/products/${req.file.filename}`; data.galleryImages = [data.imageUrl]; }
    if (typeof data.galleryImages === 'string') { try { data.galleryImages = JSON.parse(data.galleryImages); } catch { data.galleryImages = [data.galleryImages]; } }
    if (data.price !== undefined) data.price = Number(data.price);
    if (data.mrp !== undefined) data.mrp = Number(data.mrp);
    if (data.stock !== undefined) data.stock = Number(data.stock);
    const p = await Product.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
    if (!p) return res.status(404).json({ message: 'Product not found' });
    res.json(p);
  } catch (e) { next(e); }
};
exports.deleteProduct = async (req, res, next) => {
  try {
    const p = await Product.findByIdAndUpdate(req.params.id, { active: false }, { new: true });
    if (!p) return res.status(404).json({ message: 'Product not found' });
    res.json({ message: 'Product archived' });
  } catch (e) { next(e); }
};
exports.dashboard = async (req, res, next) => {
  try {
    const [products, orders, users, revenue] = await Promise.all([
      Product.countDocuments({ active: true }), Order.countDocuments(), User.countDocuments(),
      Order.aggregate([{ $match: { paymentStatus: 'Paid' } }, { $group: { _id: null, total: { $sum: '$total' } } }])
    ]);
    res.json({ products, orders, users, paidRevenue: revenue[0]?.total || 0 });
  } catch (e) { next(e); }
};
exports.orders = async (req, res, next) => {
  try { res.json(await Order.find().populate('user', 'name email').sort({ createdAt: -1 }).lean()); }
  catch (e) { next(e); }
};
exports.updateOrder = async (req, res, next) => {
  try {
    const allowed = ['Placed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
    if (!allowed.includes(req.body.status)) return res.status(400).json({ message: 'Invalid order status' });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.paymentStatus !== 'Paid' && req.body.status !== 'Cancelled')
      return res.status(409).json({ message: 'Only paid orders can be processed for fulfilment.' });
    if (order.status === 'Delivered' || order.status === 'Cancelled')
      return res.status(409).json({ message: 'This order is already closed.' });
    order.status = req.body.status;
    await order.save();
    res.json(order);
  } catch (e) { next(e); }
};
