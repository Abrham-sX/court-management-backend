const sequelize = require('../config/database');

// Import models safely
let User, Case, Hearing, Document, Complaint, Judgment, SystemLog, Notification;

try {
  User = require('./User');
  Case = require('./Case');
  Hearing = require('./Hearing');
  Document = require('./Document');
  Complaint = require('./Complaint');
  Judgment = require('./Judgment');
  SystemLog = require('./SystemLog');
  Notification = require('./Notification');
} catch (err) {
  console.error('Error importing models:', err.message);
  process.exit(1);
}

// Verify all models are loaded
if (!User || !Case || !Hearing || !Document || !Complaint || !Judgment || !SystemLog || !Notification) {
  console.error('One or more models failed to load.');
  process.exit(1);
}

console.log('All models loaded successfully.');

// Define associations
try {
  // constraints: false prevents Sequelize alter:true from trying to DROP/ADD
  // DB-level FK constraints that don't exist on the Neon serverless database,
  // which caused a SequelizeUnknownConstraintError crash on every startup.
  const noConstraints = { constraints: false };

  Case.belongsTo(User, { as: 'judge', foreignKey: 'assigned_judge_id', ...noConstraints });
  Case.belongsTo(User, { as: 'lawyer', foreignKey: 'lawyer_id', ...noConstraints });
  Case.hasMany(Hearing, { foreignKey: 'case_id', ...noConstraints });
  Case.hasMany(Document, { foreignKey: 'case_id', ...noConstraints });

  Hearing.belongsTo(Case, { foreignKey: 'case_id', ...noConstraints });

  Document.belongsTo(Case, { foreignKey: 'case_id', ...noConstraints });
  Document.belongsTo(User, { as: 'uploader', foreignKey: 'uploaded_by', ...noConstraints });
  Complaint.belongsTo(User, { foreignKey: 'user_id', ...noConstraints });
  Complaint.belongsTo(Case, { foreignKey: 'case_id', ...noConstraints });
  Judgment.belongsTo(Case, { foreignKey: 'case_id', ...noConstraints });
  Judgment.belongsTo(User, { as: 'judge', foreignKey: 'judge_id', ...noConstraints });
  SystemLog.belongsTo(User, { foreignKey: 'user_id', ...noConstraints });
  Notification.belongsTo(User, { foreignKey: 'user_id', ...noConstraints });

  User.hasMany(Case, { as: 'assigned_cases', foreignKey: 'assigned_judge_id', ...noConstraints });
  User.hasMany(Case, { as: 'lawyer_cases', foreignKey: 'lawyer_id', ...noConstraints });
  User.hasMany(Document, { foreignKey: 'uploaded_by', ...noConstraints });
  User.hasMany(Complaint, { foreignKey: 'user_id', ...noConstraints });
  User.hasMany(SystemLog, { foreignKey: 'user_id', ...noConstraints });
  User.hasMany(Notification, { foreignKey: 'user_id', ...noConstraints });
  
  Case.hasMany(Complaint, { foreignKey: 'case_id', ...noConstraints });
  Case.hasMany(Judgment, { foreignKey: 'case_id', ...noConstraints });

  console.log('Associations defined successfully.');
} catch (err) {
  console.error('Error setting associations:', err.message);
  process.exit(1);
}

module.exports = { sequelize, User, Case, Hearing, Document, Judgment, Complaint, SystemLog, Notification };
