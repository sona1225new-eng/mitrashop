import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", default: null },
  id: { type: String, required: true },
  name: { type: String, required: true },
  kitOptionId: { type: String, default: "" },
  kitOptionName: { type: String, default: "" },
  kitOptionPrice: { type: Number, default: null, min: 0 },
  includes: { type: [String], default: [] },
  category: { type: String, default: "" },
  image: { type: String, default: "" },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1 },
  total: { type: Number, required: true, min: 0 },
}, { _id: false });

const statusEventSchema = new mongoose.Schema({
  status: { type: String, required: true },
  at: { type: Date, default: Date.now },
  note: { type: String, default: "" },
}, { _id: false });

const orderRequestSchema = new mongoose.Schema({
  type: { type: String, enum: ["cancel", "return", "exchange"], required: true },
  items: [{
    index: { type: Number, required: true },
    itemId: { type: String, required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true },
  }],
  reason: { type: String, required: true },
  comment: { type: String, default: "" },
  photos: { type: [String], default: [] },
  refundMethod: { type: String, enum: ["original", "store-credit", null], default: null },
  exchangeOption: { type: String, enum: ["same-product", "different-variant", null], default: null },
  requestedVariant: { type: String, default: "" },
  status: {
    type: String,
    enum: ["Requested", "Approved", "Rejected", "Picked up", "Refunded", "New item shipped", "Cancelled"],
    required: true,
  },
  history: { type: [statusEventSchema], default: [] },
  createdAt: { type: Date, default: Date.now },
}, { _id: true });

const orderSchema = new mongoose.Schema({
  orderId: { type: String, required: true, unique: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", default: null },
  customer: {
    fullName: { type: String, required: true },
    email: { type: String, required: true, lowercase: true },
    mobile: { type: String, required: true },
  },
  items: { type: [orderItemSchema], required: true },
  total: { type: Number, required: true, min: 0 },
  pricing: {
    subtotal: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    couponCode: { type: String, default: null },
    shipping: { type: Number, default: 0 },
    grandTotal: { type: Number, default: 0 },
  },
  payment: {
    method: { type: String, default: "cod" },
    label: { type: String, default: "Cash on Delivery (COD)" },
    status: { type: String, default: "Pay on Delivery" },
  },
  status: {
    type: String,
    enum: ["Placed", "Packed", "Shipped", "Out for delivery", "Delivered", "Cancelled"],
    default: "Placed",
  },
  cancelReason: { type: String, default: "" },
  cancelledAt: { type: Date, default: null },
  statusHistory: { type: [statusEventSchema], default: [] },
  orderRequests: { type: [orderRequestSchema], default: [] },
  requestedItemIndexes: { type: [Number], default: [] },
  deliveryAddress: {
    fullName: { type: String, required: true },
    email: { type: String, default: "" },
    mobile: { type: String, required: true },
    address: { type: String, required: true },
    landmark: { type: String, default: "" },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
  },
  isDemo: { type: Boolean, default: false },
}, { timestamps: { createdAt: true, updatedAt: true } });

orderSchema.index({ status:  1, createdAt: -1 });
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ "customer.email": 1, createdAt: -1 });

export default mongoose.models.Order || mongoose.model("Order", orderSchema);
