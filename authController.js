
const bcrypt = require("bcryptjs");
const User = require("../models/User");

// ======================================
// REGISTER USER
// ======================================

exports.register = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        const cleanName = String(name || "").trim();
        const cleanEmail = String(email || "").trim().toLowerCase();

        if (
            cleanName.length < 2 ||
            cleanName.length > 80 ||
            !cleanEmail ||
            !password ||
            String(password).length < 8
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid name, email and password of at least 8 characters."
            });
        }

        const existingUser = await User.findOne({
            email: cleanEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email already registered."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = await User.create({
            name: cleanName,
            email: cleanEmail,
            password: hashedPassword,
            role: "customer"
        });

        // Automatically log in after registration
        req.session.userId = user._id.toString();

        req.session.save((error) => {
            if (error) {
                console.error(error);

                return res.status(500).json({
                    success: false,
                    message: "Registration successful, but login session failed."
                });
            }

            res.status(201).json({
                success: true,
                message: "Registration successful.",
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role
                }
            });
        });

    } catch (error) {
        console.error("Register error:", error);

        res.status(500).json({
            success: false,
            message: "Registration failed."
        });
    }
};


// ======================================
// LOGIN USER
// ======================================

exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Enter email and password."
            });
        }

        const user = await User.findOne({
            email: String(email).trim().toLowerCase()
        }).select("+password");

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        const passwordMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        // Prevent session fixation
        req.session.regenerate((error) => {
            if (error) {
                console.error(error);

                return res.status(500).json({
                    success: false,
                    message: "Unable to create login session."
                });
            }

            req.session.userId = user._id.toString();

            req.session.save((saveError) => {
                if (saveError) {
                    console.error(saveError);

                    return res.status(500).json({
                        success: false,
                        message: "Unable to save login session."
                    });
                }

                res.json({
                    success: true,
                    message: "Login successful.",
                    user: {
                        id: user._id,
                        name: user.name,
                        email: user.email,
                        role: user.role
                    }
                });
            });
        });

    } catch (error) {
        console.error("Login error:", error);

        res.status(500).json({
            success: false,
            message: "Login failed."
        });
    }
};


// ======================================
// CHECK LOGIN
// ======================================

exports.requireLogin = (req, res, next) => {

    if (!req.session || !req.session.userId) {
        return res.status(401).json({
            success: false,
            message: "Please log in."
        });
    }

    next();
};


// ======================================
// GET LOGGED-IN USER
// ======================================

exports.me = async (req, res) => {
    try {
        const user = await User.findById(
            req.session.userId
        ).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        res.json({
            success: true,
            user
        });

    } catch (error) {
        console.error("Get user error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to fetch user."
        });
    }
};


// ======================================
// GET USER PROFILE
// ======================================

exports.getProfile = async (req, res) => {
    try {
        const user = await User.findById(
            req.session.userId
        ).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        res.json({
            success: true,
            user
        });

    } catch (error) {
        console.error("Profile error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load profile."
        });
    }
};


// ======================================
// UPDATE USER PROFILE
// ======================================

exports.updateProfile = async (req, res) => {
    try {

        const allowedFields = [
            "name",
            "email",
            "phone",
            "address",
            "city",
            "state",
            "pincode"
        ];

        const updates = {};

        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                updates[field] = String(
                    req.body[field] || ""
                ).trim();
            }
        });

        // Validate name
        if (
            !updates.name ||
            updates.name.length < 2 ||
            updates.name.length > 80
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid name."
            });
        }

        // Validate email
        if (!updates.email) {
            return res.status(400).json({
                success: false,
                message: "Email is required."
            });
        }

        updates.email = updates.email.toLowerCase();

        // Check duplicate email
        const duplicateEmail = await User.findOne({
            email: updates.email,
            _id: { $ne: req.session.userId }
        });

        if (duplicateEmail) {
            return res.status(409).json({
                success: false,
                message: "Email is already in use."
            });
        }

        // Update database
        const user = await User.findByIdAndUpdate(
            req.session.userId,
            { $set: updates },
            {
                new: true,
                runValidators: true
            }
        ).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        res.json({
            success: true,
            message: "Profile updated successfully.",
            user
        });

    } catch (error) {
        console.error("Update profile error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to update profile."
        });
    }
};


// ======================================
// LOGOUT USER
// ======================================

exports.logout = (req, res) => {

    if (!req.session) {
        return res.json({
            success: true,
            message: "Already logged out."
        });
    }

    req.session.destroy((error) => {

        if (error) {
            return res.status(500).json({
                success: false,
                message: "Logout failed."
            });
        }

        res.clearCookie("connect.sid");

        res.json({
            success: true,
            message: "Logout successful."
        });
    });
};
