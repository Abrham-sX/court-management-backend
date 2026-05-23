const sequelize = require('./config/database');
const { User, Case, Hearing, Document, Complaint, Judgment, SystemLog, Notification } = require('./models');
const { DataTypes } = require('sequelize');

async function fixDb() {
  try {
    console.log('Starting System-Wide DB fix...');
    await sequelize.authenticate();
    console.log('Connected to database.');

    const queryInterface = sequelize.getQueryInterface();
    
    // Check if notifications table exists
    try {
        await queryInterface.describeTable('notifications');
        console.log('Notifications table already exists.');
    } catch (e) {
        console.log('Creating notifications table...');
        await Notification.sync();
    }

    // Fix Users Table
    const userTable = await queryInterface.describeTable('users');
    if (!userTable.full_name) {
      console.log('Adding full_name to users...');
      await queryInterface.addColumn('users', 'full_name', { type: DataTypes.STRING(100), allowNull: true });
    }
    if (!userTable.verified) {
      console.log('Adding verified to users...');
      await queryInterface.addColumn('users', 'verified', { type: DataTypes.BOOLEAN, defaultValue: true });
    }

    console.log('Syncing models with alter:true...');
    await sequelize.sync({ alter: true });
    console.log('DB fix completed successfully.');
    process.exit(0);
  } catch (err) {
    console.error('DB fix failed:', err);
    process.exit(1);
  }
}

fixDb();
