const mongoose = require('mongoose');
const Order = require('../models/Order');

exports.mine = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
    res.json(orders);
  } catch (error) { next(error); }
};

exports.getOne = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid order ID.' });
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    res.json(order);
  } catch (error) { next(error); }
};

exports.cancel = async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (!['Placed', 'Processing', 'Payment Pending'].includes(order.status))
      return res.status(409).json({ message: 'This order can no longer be cancelled online.' });
    if (order.paymentStatus === 'Paid')
      return res.status(409).json({ message: 'This paid order requires an admin refund workflow. Contact store support.' });
    order.status = 'Cancelled';
    order.paymentStatus = order.paymentStatus === 'Pending' ? 'Failed' : order.paymentStatus;
    await order.save();
    res.json({ success: true, order });
  } catch (error) { next(error); }
};
