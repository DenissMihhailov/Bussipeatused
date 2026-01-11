const mysql = require("mysql2/promise");
require("dotenv").config();

const TABLE_PREFIX = process.env.TABLE_PREFIX || "denissmihhailov";
const t = (name) => `\`${TABLE_PREFIX}_${name}\``;

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST,
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
  port: Number(process.env.MYSQL_PORT || 3306),
  waitForConnections: true,
  connectionLimit: 10
});

module.exports = { pool, t, TABLE_PREFIX };
