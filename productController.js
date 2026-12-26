
const Product = require("../models/Product");

// GET /api/products
exports.getProducts = async (req, res) => {
    try {
        const {
            category,
            search,
            sort,
            featured
        } = req.query;

        const filter = { active: true };

        if (category && category !== "All") {
            filter.category = category;
        }

        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: "i" } },
                { brand: { $regex: search, $options: "i" } },
                { category: { $regex: search, $options: "i" } }
            ];
        }

        if (featured === "true") {
            filter.featured = true;
        }

        let query = Product.find(filter);

        if (sort === "price-low") {
            query = query.sort({ price: 1 });
        } else if (sort === "price-high") {
            query = query.sort({ price: -1 });
        } else if (sort === "newest") {
            query = query.sort({ createdAt: -1 });
        } else {
            query = query.sort({ featured: -1, createdAt: -1 });
        }

        const products = await query;

        res.json(products);
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to load products"
        });
    }
};

// GET /api/products/:id
exports.getProductById = async (req, res) => {
    try {
        const product = await Product.findOne({
            _id: req.params.id,
            active: true
        });

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        res.json(product);
    } catch (error) {
        res.status(400).json({
            success: false,
            message: "Invalid product ID"
        });
    }
};
