
const express = require("express");
const router = express.Router();

const authController = require("../controllers/authController");

// Register
router.post("/register", authController.register);

// Login
router.post("/login", authController.login);

// Check logged-in user
router.get(
    "/me",
    authController.requireLogin,
    authController.getProfile
);

// Get profile
router.get(
    "/profile",
    authController.requireLogin,
    authController.getProfile
);

// Update profile
router.put(
    "/profile",
    authController.requireLogin,
    authController.updateProfile
);

// Logout
router.post(
    "/logout",
    authController.logout
);

module.exports = router;
