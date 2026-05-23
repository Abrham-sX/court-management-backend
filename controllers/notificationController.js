const { Op } = require('sequelize');
const { Notification, User } = require('../models');

const buildNotificationPayload = (notification) => {
  const plain = notification.get({ plain: true });
  const recipient = plain.User || null;
  const deliveryType = plain.user_id ? 'direct' : 'broadcast';

  return {
    ...plain,
    delivery_type: deliveryType,
    recipient: recipient
      ? {
          user_id: recipient.user_id,
          username: recipient.username,
          email: recipient.email,
          full_name: recipient.full_name,
        }
      : null,
  };
};

exports.getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.findAll({
      where: {
        [Op.or]: [{ user_id: req.user.userId }, { user_id: null }],
      },
      include: [
        {
          model: User,
          attributes: ['user_id', 'username', 'email', 'full_name'],
        },
      ],
      order: [['created_at', 'DESC']],
      limit: 50,
    });

    res.json(notifications.map(buildNotificationPayload));
  } catch (error) {
    res.status(500).json({ message: 'Error fetching notifications' });
  }
};

exports.markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const notification = await Notification.findByPk(id);
    if (!notification) return res.status(404).json({ message: 'Notification not found' });

    notification.read = true;
    await notification.save();
    res.json(notification);
  } catch (error) {
    res.status(500).json({ message: 'Error updating notification' });
  }
};

exports.createNotification = async (req, res) => {
  try {
    const { recipient, message, type } = req.body;

    if (!['admin', 'clerk'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized to send notifications' });
    }

    if (!message || !message.trim()) {
      return res.status(400).json({ message: 'Notification message is required' });
    }

    let userId = null;
    let recipientUser = null;

    if (recipient && recipient.trim()) {
      const normalizedRecipient = recipient.trim();
      recipientUser = await User.findOne({
        where: {
          [Op.or]: [{ username: normalizedRecipient }, { email: normalizedRecipient }],
        },
      });

      if (!recipientUser) {
        return res.status(404).json({ message: 'Recipient user not found' });
      }

      userId = recipientUser.user_id;
    }

    const notification = await Notification.create({
      user_id: userId,
      message: message.trim(),
      type: type || 'info',
    });

    const payload = {
      ...notification.get({ plain: true }),
      delivery_type: userId ? 'direct' : 'broadcast',
      recipient: recipientUser
        ? {
            user_id: recipientUser.user_id,
            username: recipientUser.username,
            email: recipientUser.email,
            full_name: recipientUser.full_name,
          }
        : null,
    };

    res.status(201).json(payload);
  } catch (error) {
    console.error('Create notification error:', error);
    res.status(500).json({ message: 'Error creating notification' });
  }
};
