const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Hearing = sequelize.define('Hearing', {
  hearing_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  case_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  hearing_date: {
    type: DataTypes.DATEONLY,
    allowNull: false,
  },
  hearing_time: {
    type: DataTypes.TIME,
    allowNull: false,
  },
  status: {
    type: DataTypes.STRING(20),
    defaultValue: 'Scheduled',
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
}, {
  tableName: 'hearings',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = Hearing;