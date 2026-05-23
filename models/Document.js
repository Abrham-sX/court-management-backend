const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Document = sequelize.define('Document', {
  document_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  case_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  file_name: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },evidence_type: {
  type: DataTypes.STRING(50),
  allowNull: true,
  validate: {
    isIn: [['document', 'photo', 'audio', 'video', 'other']],
  },
},
evidence_date: {
  type: DataTypes.DATEONLY,
  allowNull: true,
},
  file_path: {
    type: DataTypes.STRING(500),
    allowNull: false,
  },
  file_type: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  file_size: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },description: {
  type: DataTypes.TEXT,
  allowNull: true,
},
  uploaded_by: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  upload_date: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
}, {
  tableName: 'documents',
  timestamps: false,
});

module.exports = Document;