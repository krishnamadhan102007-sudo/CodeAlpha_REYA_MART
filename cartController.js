const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Product = require('../models/Product');

exports.getCart = async (req, res, next) => {
  try {
    let cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
    if (!cart) cart = await Cart.create({ user: req.user._id, items: [] });
    cart.items = cart.items.filter(item => item.product && item.product.active);
    await cart.save();
    await cart.populate('items.product');
    res.json(cart);
  } catch (e) { next(e); }
};

exports.addItem = async (req, res, next) => {
  try {
    const productId = String(req.body.productId || '');
    const quantity = Number(req.body.quantity || 1);
    if (!mongoose.Types.ObjectId.isValid(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99)
      return res.status(400).json({ message: 'Choose a valid product and quantity.' });
    const product = await Product.findOne({ _id: productId, active: true });
    if (!product) return res.status(404).json({ message: 'Product is unavailable.' });
    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) cart = new Cart({ user: req.user._id, items: [] });
    const item = cart.items.find(i => String(i.product) === productId);
    const nextQty = (item?.quantity || 0) + quantity;
    if (nextQty > product.stock) return res.status(409).json({ message: `Only ${product.stock} unit(s) are available.` });
    if (item) item.quantity = nextQty;
    else cart.items.push({ product: product._id, quantity });
    await cart.save();
    res.json(await cart.populate('items.product'));
  } catch (e) { next(e); }
};

exports.updateItem = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ message: 'Cart not found.' });
    const item = cart.items.find(i => String(i.product) === req.params.productId);
    if (!item) return res.status(404).json({ message: 'Item not found.' });
    const quantity = Number(req.body.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return res.status(400).json({ message: 'Quantity must be between 1 and 99.' });
    const product = await Product.findOne({ _id: req.params.productId, active: true });
    if (!product || quantity > product.stock) return res.status(409).json({ message: 'Requested quantity is unavailable.' });
    item.quantity = quantity;
    await cart.save();
    res.json(await cart.populate('items.product'));
  } catch (e) { next(e); }
};

exports.removeItem = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (cart) {
      cart.items = cart.items.filter(i => String(i.product) !== req.params.productId);
      await cart.save();
    }
    res.json({ message: 'Item removed.' });
  } catch (e) { next(e); }
};
