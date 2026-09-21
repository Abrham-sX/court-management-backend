const { neon } = require('@neondatabase/serverless');
const { Sequelize } = require('sequelize');
require('dotenv').config();

const sql = neon(process.env.DATABASE_URL);

const sequelize = new Sequelize(process.env.DATABASE_URL, {
  dialect: 'postgres',
  dialectModule: require('@neondatabase/serverless'),
  logging: false,
  dialectOptions: {
    ssl: true,
  },
});

module.exports = sequelize;