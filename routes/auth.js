const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const Admin = require('../models/Admin');
const { isAuthenticated, isGuest } = require('../middleware/auth');
const { sendPasswordResetEmail } = require('../services/email');

const hashResetToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
const isValidResetTokenFormat = (token) => /^[a-f0-9]{64}$/i.test(token);

// GET Login Page
router.get('/login', isGuest, (req, res) => {
    res.render('auth/login', {
        title: 'Librarian Login - IMRD Shahada'
    });
});

// GET Forgot Password Page
router.get('/forgot-password', isGuest, (req, res) => {
    res.render('auth/forgot-password', {
        title: 'Forgot Password - IMRD Shahada'
    });
});

// POST Forgot Password
router.post('/forgot-password', isGuest, async (req, res) => {
    const genericMessage = 'If an account exists for that email address, a password reset link will be sent.';

    try {
        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';

        if (email) {
            const admin = await Admin.findOne({ email });
            if (admin) {
                const resetToken = crypto.randomBytes(32).toString('hex');
                const appUrl = new URL(process.env.APP_URL || process.env.APP_BASE_URL);
                if (!['http:', 'https:'].includes(appUrl.protocol) || appUrl.username || appUrl.password) {
                    throw new Error('APP_URL must be an HTTP(S) URL without credentials.');
                }

                admin.resetPasswordToken = hashResetToken(resetToken);
                admin.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
                await admin.save();

                const resetUrl = new URL(`/reset-password/${resetToken}`, appUrl).toString();
                await sendPasswordResetEmail(admin.email, admin.fullName, resetUrl);
            }
        }

        req.flash('success', genericMessage);
        res.redirect('/forgot-password');
    } catch (err) {
        console.error('Password reset request failed:', err.message);
        req.flash('success', genericMessage);
        res.redirect('/forgot-password');
    }
});

// GET Reset Password Page
router.get('/reset-password/:token', isGuest, async (req, res) => {
    const { token } = req.params;

    if (!isValidResetTokenFormat(token)) {
        req.flash('error', 'This password reset link is invalid or has expired. Please request a new one.');
        return res.redirect('/forgot-password');
    }

    try {
        const admin = await Admin.findOne({
            resetPasswordToken: hashResetToken(token),
            resetPasswordExpires: { $gt: new Date() }
        }).select('+resetPasswordToken +resetPasswordExpires');

        if (!admin) {
            req.flash('error', 'This password reset link is invalid or has expired. Please request a new one.');
            return res.redirect('/forgot-password');
        }

        res.render('auth/reset-password', {
            title: 'Reset Password - IMRD Shahada',
            token
        });
    } catch (err) {
        console.error('Password reset link validation failed:', err.message);
        req.flash('error', 'Unable to validate this password reset link. Please request a new one.');
        res.redirect('/forgot-password');
    }
});

// POST Reset Password
router.post('/reset-password/:token', isGuest, async (req, res) => {
    const { token } = req.params;
    const { password, confirmPassword } = req.body;

    if (!isValidResetTokenFormat(token)) {
        req.flash('error', 'This password reset link is invalid or has expired. Please request a new one.');
        return res.redirect('/forgot-password');
    }

    if (typeof password !== 'string' || password.length < 6) {
        req.flash('error', 'New password must be at least 6 characters long.');
        return res.redirect(`/reset-password/${token}`);
    }

    if (password !== confirmPassword) {
        req.flash('error', 'New passwords do not match.');
        return res.redirect(`/reset-password/${token}`);
    }

    try {
        const passwordHash = await Admin.hashPassword(password);
        const admin = await Admin.findOneAndUpdate(
            {
                resetPasswordToken: hashResetToken(token),
                resetPasswordExpires: { $gt: new Date() }
            },
            {
                $set: { password: passwordHash },
                $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 }
            }
        );

        if (!admin) {
            req.flash('error', 'This password reset link is invalid, expired, or has already been used.');
            return res.redirect('/forgot-password');
        }

        req.flash('success', 'Your password has been reset successfully. Please log in with your new password.');
        res.redirect('/login');
    } catch (err) {
        console.error('Password reset failed:', err.message);
        req.flash('error', 'Unable to reset your password right now. Please try again.');
        res.redirect(`/reset-password/${token}`);
    }
});

// POST Login
router.post('/login', isGuest, async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            req.flash('error', 'Please provide both username and password.');
            return res.redirect('/login');
        }

        const admin = await Admin.findOne({ username: username.toLowerCase().trim() });
        if (!admin) {
            req.flash('error', 'Invalid username or password.');
            return res.redirect('/login');
        }

        const isMatch = await admin.comparePassword(password);
        if (!isMatch) {
            req.flash('error', 'Invalid username or password.');
            return res.redirect('/login');
        }

        // Update last login
        admin.lastLogin = new Date();
        await admin.save();

        // Save session
        req.session.admin = {
            id: admin._id,
            username: admin.username,
            fullName: admin.fullName,
            email: admin.email,
            role: admin.role,
            staffId: admin.staffId
        };

        req.flash('success', `Welcome back, ${admin.fullName}! Successfully authenticated.`);
        res.redirect('/dashboard');
    } catch (err) {
        console.error('Login error:', err);
        req.flash('error', 'An error occurred during login. Please try again.');
        res.redirect('/login');
    }
});

// GET Logout
router.get('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) console.error('Logout error:', err);
        res.redirect('/login');
    });
});

// GET Admin Profile
router.get('/profile', isAuthenticated, async (req, res) => {
    try {
        const admin = await Admin.findById(req.session.admin.id);
        res.render('auth/profile', {
            title: 'Staff Profile & Settings - IMRD Shahada',
            admin
        });
    } catch (err) {
        req.flash('error', 'Could not load profile.');
        res.redirect('/dashboard');
    }
});

// POST Update Profile Details
router.post('/profile', isAuthenticated, async (req, res) => {
    try {
        const { fullName, email, phone, role } = req.body;
        const admin = await Admin.findById(req.session.admin.id);

        if (!admin) {
            req.flash('error', 'Admin not found.');
            return res.redirect('/login');
        }

        admin.fullName = fullName || admin.fullName;
        admin.email = email || admin.email;
        admin.phone = phone || admin.phone;
        if (role) admin.role = role;

        await admin.save();

        // Update session info
        req.session.admin.fullName = admin.fullName;
        req.session.admin.email = admin.email;
        req.session.admin.role = admin.role;

        req.flash('success', 'Profile details updated successfully.');
        res.redirect('/profile');
    } catch (err) {
        console.error('Profile update error:', err);
        req.flash('error', 'Failed to update profile: ' + err.message);
        res.redirect('/profile');
    }
});

// POST Change Password
router.post('/profile/change-password', isAuthenticated, async (req, res) => {
    try {
        const { currentPassword, newPassword, confirmPassword } = req.body;
        const admin = await Admin.findById(req.session.admin.id);

        if (!admin) {
            req.flash('error', 'Admin not found.');
            return res.redirect('/login');
        }

        const isMatch = await admin.comparePassword(currentPassword);
        if (!isMatch) {
            req.flash('error', 'Current password entered is incorrect.');
            return res.redirect('/profile');
        }

        if (newPassword.length < 6) {
            req.flash('error', 'New password must be at least 6 characters long.');
            return res.redirect('/profile');
        }

        if (newPassword !== confirmPassword) {
            req.flash('error', 'New passwords do not match.');
            return res.redirect('/profile');
        }

        admin.password = newPassword; // Will be hashed in pre('save')
        await admin.save();

        req.flash('success', 'Password changed successfully! Keep your credentials secure.');
        res.redirect('/profile');
    } catch (err) {
        console.error('Password change error:', err);
        req.flash('error', 'Failed to change password: ' + err.message);
        res.redirect('/profile');
    }
});

module.exports = router;
