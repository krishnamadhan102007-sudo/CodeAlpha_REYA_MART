
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const bcrypt = require("bcryptjs");
const session = require("express-session");
const MongoStore = require("connect-mongo");

const connectDatabase = require("./config/database");
const User = require("./models/User");

const { notFound, errorHandler } =
    require("./middleware/errorHandler");

// ======================================
// IMPORT ROUTES
// ======================================

const authRoutes = require("./routes/authRoutes");
const productRoutes = require("./routes/productRoutes");
const cartRoutes = require("./routes/cartRoutes");
const orderRoutes = require("./routes/orderRoutes");
const adminRoutes = require("./routes/adminRoutes");
const paymentRoutes = require("./routes/paymentRoutes");

// ======================================
// INITIALIZE EXPRESS
// ======================================

const app = express();

// ======================================
// ENVIRONMENT CHECK
// ======================================

if (!process.env.SESSION_SECRET) {
    throw new Error("SESSION_SECRET is missing in .env");
}

if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing in .env");
}

// ======================================
// CORS
// ======================================

app.use(cors({
    origin: process.env.CLIENT_URL || `http://localhost:${process.env.PORT || 5000}`,
    credentials: true
}));

// ======================================
// BODY PARSING
// ======================================

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// ======================================
// SESSION CONFIGURATION
// IMPORTANT: BEFORE ALL API ROUTES
// ======================================

if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

app.use(session({
    name: "connect.sid",

    secret: process.env.SESSION_SECRET,

    resave: false,
    saveUninitialized: false,

    store: MongoStore.create({
        mongoUrl: process.env.MONGODB_URI
    }),

    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000
    }
}));

console.log("Session middleware configured");

// ======================================
// SESSION DEBUGGING
// ======================================

app.use((req, res, next) => {
    console.log(
        "SESSION CHECK:",
        !!req.session,
        "USER:",
        req.session?.userId || "Not logged in"
    );

    next();
});

// ======================================
// STATIC FILES
// ======================================

const publicPath = path.join(__dirname, "public");
const uploadsPath = path.join(__dirname, "uploads");

console.log("Project folder:", __dirname);
console.log("Public folder:", publicPath);

console.log(
    "Products CSS exists:",
    fs.existsSync(path.join(publicPath, "css", "products.css"))
);

app.use(express.static(publicPath));
app.use("/uploads", express.static(uploadsPath));

// ======================================
// API ROUTES
// ======================================

app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/admin", adminRoutes);

// ======================================
// HEALTH CHECK
// ======================================

app.get("/api/health", (req, res) => {
    res.json({
        status: "ok",
        app: "REYA MART",
        message: "Server is running successfully"
    });
});

// ======================================
// ERROR HANDLING
// ======================================

app.use(notFound);
app.use(errorHandler);

// ======================================
// START SERVER
// ======================================

async function startServer() {
    try {
        await connectDatabase();

        console.log("MongoDB connected successfully");

        // CREATE DEFAULT ADMIN
        if (
            process.env.ADMIN_EMAIL &&
            process.env.ADMIN_PASSWORD
        ) {
            const email = process.env.ADMIN_EMAIL
                .trim()
                .toLowerCase();

            const exists = await User.findOne({ email });

            if (!exists) {
                await User.create({
                    name: "REYA MART Admin",
                    email,
                    password: await bcrypt.hash(
                        process.env.ADMIN_PASSWORD,
                        12
                    ),
                    role: "admin"
                });

                console.log("Admin account created successfully");
            } else {
                console.log("Admin account already exists");
            }
        }

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log("================================");
            console.log("       REYA MART SERVER");
            console.log("================================");
            console.log(`Website: http://localhost:${PORT}`);
            console.log(`Products: http://localhost:${PORT}/products.html`);
            console.log(`CSS: http://localhost:${PORT}/css/products.css`);
            console.log(`API: http://localhost:${PORT}/api/health`);
            console.log("================================");
        });

    } catch (error) {
        console.error("Server startup failed:", error);
        process.exit(1);
    }
}

startServer();
