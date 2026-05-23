const bcrypt = require('bcrypt');
const { User, SystemLog } = require('../models');
const { upload } = require('../utils/helpers');

exports.getAllUsers = async (req, res) => {
    try {
        const users = await User.findAll({
            where: { verified: true },
            attributes: { exclude: ['password'] }
        });
        res.json(users);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.getProfile = async (req, res) => {
    try {
        const user = await User.findByPk(req.user.user_id, {
            attributes: { exclude: ['password'] }
        });

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json({ user });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.updateProfile = async (req, res) => {
    try {
        const { full_name, email, username } = req.body;
        const user = await User.findByPk(req.user.user_id);

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const existingUser = await User.findOne({
            where: {
                email,
                user_id: { [require('sequelize').Op.ne]: req.user.user_id }
            }
        });

        if (existingUser) {
            return res.status(400).json({ error: 'Email is already in use' });
        }

        const existingUsername = await User.findOne({
            where: {
                username,
                user_id: { [require('sequelize').Op.ne]: req.user.user_id }
            }
        });

        if (existingUsername) {
            return res.status(400).json({ error: 'Username is already in use' });
        }

        user.full_name = full_name;
        user.email = email;
        user.username = username;
        await user.save();

        await SystemLog.create({
            user_id: req.user.user_id,
            action: `Updated profile for ${user.username}`
        });

        const sanitizedUser = user.toJSON();
        delete sanitizedUser.password;

        res.json({ user: sanitizedUser, message: 'Profile updated successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        const user = await User.findByPk(req.user.user_id);

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const isValidPassword = await bcrypt.compare(currentPassword, user.password);
        if (!isValidPassword) {
            return res.status(400).json({ error: 'Current password is incorrect' });
        }

        user.password = newPassword;
        await user.save();

        await SystemLog.create({
            user_id: req.user.user_id,
            action: `Changed password for ${user.username}`
        });

        res.json({ message: 'Password changed successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.uploadAvatar = async (req, res) => {
    upload.single('avatar')(req, res, async (err) => {
        try {
            if (err) {
                return res.status(400).json({ error: err.message });
            }

            if (!req.file) {
                return res.status(400).json({ error: 'No image uploaded' });
            }

            if (!req.file.mimetype.startsWith('image/')) {
                return res.status(400).json({ error: 'Only image files are allowed for profile pictures' });
            }

            const user = await User.findByPk(req.user.user_id);
            if (!user) {
                return res.status(404).json({ error: 'User not found' });
            }

            user.avatar_url = `/uploads/${req.file.filename}`;
            await user.save();

            await SystemLog.create({
                user_id: req.user.user_id,
                action: `Updated profile photo for ${user.username}`
            });

            const sanitizedUser = user.toJSON();
            delete sanitizedUser.password;

            res.json({
                user: sanitizedUser,
                avatar_url: user.avatar_url,
                message: 'Profile picture updated successfully'
            });
        } catch (uploadError) {
            res.status(500).json({ error: uploadError.message });
        }
    });
};

exports.removeAvatar = async (req, res) => {
    try {
        const user = await User.findByPk(req.user.user_id);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        user.avatar_url = null;
        await user.save();

        await SystemLog.create({
            user_id: req.user.user_id,
            action: `Removed profile photo for ${user.username}`
        });

        const sanitizedUser = user.toJSON();
        delete sanitizedUser.password;

        res.json({ user: sanitizedUser, message: 'Profile picture removed' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.createUser = async (req, res) => {
    try {
        const { username, password, email, full_name, role } = req.body;
        const user = await User.create({
            username, password, email, full_name, role, status: 'active'
        });
        await SystemLog.create({ user_id: req.user.user_id, action: `Created user ${username}` });
        res.status(201).json({ user_id: user.user_id, message: 'User created' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.updateUser = async (req, res) => {
    try {
        const { role, status } = req.body;
        const user = await User.findByPk(req.params.id);
        if (!user) return res.status(404).json({ error: 'User not found' });
        if (role) user.role = role;
        if (status) user.status = status;
        await user.save();
        await SystemLog.create({ user_id: req.user.user_id, action: `Updated user ${user.username}` });
        res.json({ message: 'User updated' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.deleteUser = async (req, res) => {
    try {
        const user = await User.findByPk(req.params.id);
        if (!user) return res.status(404).json({ error: 'User not found' });
        await user.destroy();
        await SystemLog.create({ user_id: req.user.user_id, action: `Deleted user ${user.username}` });
        res.json({ message: 'User deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
