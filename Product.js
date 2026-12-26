
const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
    {
        sku: {
            type: String,
            required: true,
            unique: true
        },
        name: {
            type: String,
            required: true,
            trim: true
        },
        brand: {
            type: String,
            default: "Generic"
        },
        category: {
            type: String,
            required: true
        },
        description: {
            type: String,
            default: ""
        },
        price: {
            type: Number,
            required: true,
            min: 0
        },
        mrp: {
            type: Number,
            required: true,
            min: 0
        },
        imageUrl: { type: String, default: "/images/product-placeholder.svg" },
        galleryImages: { type: [String], default: [] },
        rating: { type: Number, default: null, min: 0, max: 5 },
        reviewCount: { type: Number, default: 0, min: 0 },
        deliveryMinDays: { type: Number, default: 3, min: 1 },
        deliveryMaxDays: { type: Number, default: 5, min: 1 },
        stock: {
            type: Number,
            default: 0,
            min: 0
        },
        featured: {
            type: Boolean,
            default: false
        },
        active: {
            type: Boolean,
            default: true
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Product", productSchema);
