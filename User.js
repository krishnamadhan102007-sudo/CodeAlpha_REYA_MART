
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({

    // USER NAME
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80
    },

    // EMAIL ADDRESS
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },

    // PASSWORD
    password: {
        type: String,
        required: true,
        minlength: 8,
        select: false
    },

    // USER ROLE
    role: {
        type: String,
        enum: ['customer', 'admin'],
        default: 'customer'
    }

}, {
    timestamps: true
});

// EXPORT USER MODEL
module.exports = mongoose.model('User', userSchema);
