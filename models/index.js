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
  Case.belongsTo(User, { as: 'judge', foreignKey: 'assigned_judge_id' });
  Case.belongsTo(User, { as: 'lawyer', foreignKey: 'lawyer_id' });
  Case.hasMany(Hearing, { foreignKey: 'case_id' });
  Case.hasMany(Document, { foreignKey: 'case_id' });

  Hearing.belongsTo(Case, { foreignKey: 'case_id' });

  Document.belongsTo(Case, { foreignKey: 'case_id' });
  Document.belongsTo(User, { as: 'uploader', foreignKey: 'uploaded_by' });
  Complaint.belongsTo(User, { foreignKey: 'user_id' });
  Complaint.belongsTo(Case, { foreignKey: 'case_id' });
  Judgment.belongsTo(Case, { foreignKey: 'case_id' });
  Judgment.belongsTo(User, { as: 'judge', foreignKey: 'judge_id' });
  SystemLog.belongsTo(User, { foreignKey: 'user_id' });
  Notification.belongsTo(User, { foreignKey: 'user_id' });

  User.hasMany(Case, { as: 'assigned_cases', foreignKey: 'assigned_judge_id' });
  User.hasMany(Case, { as: 'lawyer_cases', foreignKey: 'lawyer_id' });
  User.hasMany(Document, { foreignKey: 'uploaded_by' });
  User.hasMany(Complaint, { foreignKey: 'user_id' });
  User.hasMany(SystemLog, { foreignKey: 'user_id' });
  User.hasMany(Notification, { foreignKey: 'user_id' });
  
  Case.hasMany(Complaint, { foreignKey: 'case_id' });
  Case.hasMany(Judgment, { foreignKey: 'case_id' });

  console.log('Associations defined successfully.');
} catch (err) {
  console.error('Error setting associations:', err.message);
  process.exit(1);
}

module.exports = { sequelize, User, Case, Hearing, Document, Judgment, Complaint, SystemLog, Notification };
