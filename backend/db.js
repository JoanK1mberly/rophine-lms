const mysql = require('mysql2');
require('dotenv').config();

const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: process.env.DB_PASSWORD,
    database: 'rophine_lms',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

const promisePool = pool.promise();

promisePool.query('SELECT 1')
    .then(() => console.log('✅ Connected to MySQL Database!'))
    .catch(err => console.error('❌ Database connection failed:', err.message));

module.exports = promisePool;