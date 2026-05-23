const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Case = sequelize.define('Case', {
  case_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  case_number: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true,
  },
  case_type: {
    type: DataTypes.STRING(50),
    allowNull: false,
  },
  plaintiff_name: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  defendant_name: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  status: {
    type: DataTypes.STRING(20),
    defaultValue: 'Registered',
  },
  filing_date: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  lawyer_name: { type: DataTypes.STRING(100), allowNull: true },
  assigned_judge_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  judge_name: { type: DataTypes.STRING(100), allowNull: true },
  case_user_name: { type: DataTypes.STRING(100), allowNull: true },
}, {
  tableName: 'cases',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

// Generate case number hook
Case.beforeCreate(async (caseInstance) => {
  if (!caseInstance.case_number) {
    const year = new Date().getFullYear();
    const count = await Case.count();
    caseInstance.case_number = `CASE-${year}-${String(count + 1).padStart(4, '0')}`;
  }
});

module.exports = Case;