const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Judgment = sequelize.define('Judgment', {
  judgment_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  case_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,
  },
  judge_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  judgment_text: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  judgment_date: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  final_status: {
    type: DataTypes.STRING(50),
    allowNull: true,
    comment: 'e.g., Granted, Denied, Settled',
  },
}, {
  tableName: 'judgments',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = Judgment;