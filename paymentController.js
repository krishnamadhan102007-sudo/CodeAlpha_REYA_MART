const crypto = require('crypto');
const Razorpay = require('razorpay');
const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const Order = require('../models/Order');

function gateway() {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) {
    const error = new Error('Razorpay test credentials are not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to .env.');
    error.status = 503;
    throw error;
  }
  return { client: new Razorpay({ key_id, key_secret }), key_id };
}

exports.createPayment = async (req, res, next) => {
  let order;
  try {
    const shippingAddress = String(req.body.shippingAddress || '').trim();
    const paymentMethod = String(req.body.paymentMethod || 'upi').toLowerCase();
    if (!['upi', 'card'].includes(paymentMethod)) return res.status(400).json({ message: 'Choose UPI or card for online payment.' });
    if (shippingAddress.length < 10 || shippingAddress.length > 500)
      return res.status(400).json({ message: 'Enter a complete delivery address (10–500 characters).' });

    const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
    if (!cart || !cart.items.length) return res.status(400).json({ message: 'Your cart is empty. Add products before checkout.' });

    let subtotal = 0;
    const items = [];
    for (const row of cart.items) {
      const product = row.product;
      if (!product || !product.active) return res.status(409).json({ message: 'A product in your cart is no longer available. Refresh your cart.' });
      if (!Number.isInteger(row.quantity) || row.quantity < 1 || row.quantity > product.stock)
        return res.status(409).json({ message: `Stock changed for ${product.name}. Update your cart.` });
      subtotal += product.price * row.quantity;
      items.push({ product: product._id, name: product.name, price: product.price, quantity: row.quantity });
    }
    if (!Number.isSafeInteger(Math.round(subtotal * 100)) || subtotal <= 0)
      return res.status(400).json({ message: 'Order total is invalid.' });

    const { client, key_id } = gateway();
    order = await Order.create({
      user: req.user._id, items, subtotal, shipping: 0, total: subtotal,
      shippingAddress, status: 'Payment Pending', paymentMethod, paymentStatus: 'Pending'
    });

    const paymentOrder = await client.orders.create({
      amount: Math.round(subtotal * 100),
      currency: 'INR',
      receipt: `reya_${String(order._id).slice(-18)}`,
      notes: { reyaOrderId: String(order._id), customerId: String(req.user._id) }
    });
    order.razorpayOrderId = paymentOrder.id;
    await order.save();

    res.status(201).json({
      orderId: String(order._id),
      razorpayOrderId: paymentOrder.id,
      amount: paymentOrder.amount,
      currency: paymentOrder.currency,
      keyId: key_id,
      name: 'REYA MART',
      description: `Order ${String(order._id).slice(-8).toUpperCase()}`
    });
  } catch (error) {
    if (order && !order.razorpayOrderId) await Order.deleteOne({ _id: order._id }).catch(() => {});
    next(error);
  }
};


exports.createCodOrder = async (req, res, next) => {
  try {
    const shippingAddress = String(req.body.shippingAddress || '').trim();
    if (shippingAddress.length < 10 || shippingAddress.length > 500)
      return res.status(400).json({ message: 'Enter a complete delivery address (10–500 characters).' });
    const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
    if (!cart || !cart.items.length) return res.status(400).json({ message: 'Your cart is empty.' });
    let subtotal = 0;
    const items = [];
    for (const row of cart.items) {
      const product = row.product;
      if (!product || !product.active) return res.status(409).json({ message: 'A product in your cart is unavailable. Refresh your cart.' });
      if (!Number.isInteger(row.quantity) || row.quantity < 1 || row.quantity > product.stock)
        return res.status(409).json({ message: `Stock changed for ${product.name}. Update your cart.` });
      subtotal += product.price * row.quantity;
      items.push({ product: product._id, name: product.name, price: product.price, quantity: row.quantity });
    }
    if (!Number.isSafeInteger(Math.round(subtotal * 100)) || subtotal <= 0)
      return res.status(400).json({ message: 'Order total is invalid.' });

    // Reserve stock atomically before confirming COD; roll back if any item cannot be reserved.
    const reserved = [];
    for (const item of items) {
      const result = await Product.updateOne(
        { _id: item.product, active: true, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } }
      );
      if (result.modifiedCount !== 1) {
        for (const prior of reserved) await Product.updateOne({ _id: prior.product }, { $inc: { stock: prior.quantity } });
        return res.status(409).json({ message: 'Stock changed while placing the order. Refresh your cart.' });
      }
      reserved.push(item);
    }
    let order;
    try {
      order = await Order.create({
        user: req.user._id, items, subtotal, shipping: 0, total: subtotal,
        shippingAddress, status: 'Placed', paymentMethod: 'cod', paymentStatus: 'COD'
      });
    } catch (error) {
      for (const prior of reserved) await Product.updateOne({ _id: prior.product }, { $inc: { stock: prior.quantity } });
      throw error;
    }
    await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } });
    return res.status(201).json({ success: true, orderId: String(order._id), message: 'Cash on Delivery order placed successfully.' });
  } catch (error) { next(error); }
};

exports.retryPayment = async (req, res, next) => {
  try {
    const { client, key_id } = gateway();
    const order = await Order.findOne({ _id: req.params.orderId, user: req.user._id });
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (order.status !== 'Payment Pending' || order.paymentStatus !== 'Pending')
      return res.status(409).json({ message: 'This order is not awaiting payment.' });
    const paymentOrder = await client.orders.create({
      amount: Math.round(order.total * 100), currency: 'INR',
      receipt: `reya_${String(order._id).slice(-18)}_${Date.now().toString().slice(-6)}`,
      notes: { reyaOrderId: String(order._id), customerId: String(req.user._id) }
    });
    order.razorpayOrderId = paymentOrder.id;
    await order.save();
    res.json({
      orderId: String(order._id), razorpayOrderId: paymentOrder.id,
      amount: paymentOrder.amount, currency: paymentOrder.currency,
      keyId: key_id, name: 'REYA MART',
      description: `Retry payment for order ${String(order._id).slice(-8).toUpperCase()}`
    });
  } catch (error) { next(error); }
};

exports.verifyPayment = async (req, res, next) => {
  try {
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!mongoose.Types.ObjectId.isValid(String(orderId || ''))) return res.status(400).json({ message: 'Invalid order ID.' });
    if (![orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature].every(v => typeof v === 'string' && v.length))
      return res.status(400).json({ message: 'Payment verification details are incomplete.' });

    const order = await Order.findOne({ _id: orderId, user: req.user._id });
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (order.paymentStatus === 'Paid') return res.json({ success: true, orderId: order._id, message: 'Payment already verified.' });
    if (order.razorpayOrderId !== razorpay_order_id) return res.status(400).json({ message: 'Payment order does not match.' });

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) return res.status(503).json({ message: 'Payment verification is not configured.' });
    const expected = crypto.createHmac('sha256', secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');

    const a = Buffer.from(expected);
    const b = Buffer.from(razorpay_signature);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      order.paymentStatus = 'Failed';
      await order.save();
      return res.status(400).json({ message: 'Payment signature verification failed. Do not retry from this screen; check your payment status.' });
    }

    // Atomically claim this callback so repeated provider callbacks cannot deduct stock twice.
    const claimed = await Order.findOneAndUpdate(
      { _id: order._id, user: req.user._id, paymentStatus: 'Pending', status: 'Payment Pending' },
      { $set: { paymentStatus: 'Paid', razorpayPaymentId: razorpay_payment_id, paidAt: new Date(), status: 'Processing' } },
      { new: true }
    );
    if (!claimed) {
      const latest = await Order.findById(order._id);
      if (latest?.paymentStatus === 'Paid') return res.json({ success: true, orderId: latest._id, message: 'Payment already verified.' });
      return res.status(409).json({ message: 'This payment is already being processed. Refresh your orders shortly.' });
    }

    // Reserve inventory only after the provider signature is verified.
    const reserved = [];
    for (const item of claimed.items) {
      const result = await Product.updateOne(
        { _id: item.product, active: true, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } }
      );
      if (result.modifiedCount !== 1) {
        for (const r of reserved) await Product.updateOne({ _id: r.product }, { $inc: { stock: r.quantity } });
        return res.status(409).json({ message: 'Payment was verified, but inventory needs manual review. Contact store support with your order ID.' });
      }
      reserved.push(item);
    }

    claimed.status = 'Placed';
    await claimed.save();
    await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } });
    res.json({ success: true, orderId: order._id, message: 'Payment verified and order placed.' });
  } catch (error) { next(error); }
};
