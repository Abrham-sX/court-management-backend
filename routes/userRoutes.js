const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { User } = require('../models');
const { authenticate } = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');
const bcrypt = require('bcrypt');

router.post('/create', async (req, res) => {
  const hashedPassword = await bcrypt.hash(req.body.password, 10);

  const user = await User.create({
    username: req.body.username,
    password: hashedPassword,
    role: req.body.role
  });

  res.json(user);
});
router.get('/profile', authenticate, userController.getProfile);
router.put('/profile', authenticate, userController.updateProfile);
router.put('/change-password', authenticate, userController.changePassword);
router.post('/avatar', authenticate, userController.uploadAvatar);
router.delete('/avatar', authenticate, userController.removeAvatar);
router.get('/judges', authenticate, async (req, res) => {
  try {
    const judges = await User.findAll({
      where: { role: 'judge', status: 'active' },
      attributes: ['user_id', 'full_name', 'username'],
      order: [['full_name', 'ASC']],
    });
    res.json(judges);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});
router.get('/', authenticate, roleCheck('admin'), userController.getAllUsers);
router.post('/', authenticate, roleCheck('admin'), userController.createUser);
router.put('/:id', authenticate, roleCheck('admin'), userController.updateUser);
router.delete('/:id', authenticate, roleCheck('admin'), userController.deleteUser);

module.exports = router;
