require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const db = require('./db');

const app = express();

app.use(cors());
app.use(express.json());

// Serve frontend files from ../frontend
app.use(express.static(path.join(__dirname, '../frontend')));

app.get('/api', (req, res) => {
    res.send('Rophine Library API is running!');
});

app.post('/api/auth/register', async (req, res) => {
    try {
        const { full_name, email, password, role } = req.body;

        const [existingUser] = await db.query('SELECT * FROM Users WHERE email = ?', [email]);
        if (existingUser.length > 0) {
            return res.status(400).json({ message: "User already exists" });
        }
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);
        const userRole = role === 'Admin' ? 'Admin' : 'Student';
        const [result] = await db.query(
            'INSERT INTO Users (full_name, email, password, role) VALUES (?, ?, ?, ?)',
            [full_name, email, hashedPassword, userRole]
        );
        res.status(201).json({ message: "User registered successfully!", userId: result.insertId });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error during registration" });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        const [users] = await db.query('SELECT * FROM Users WHERE email = ?', [email]);
        if (users.length === 0) {
            return res.status(400).json({ message: "Invalid email or password" });
        }
        const user = users[0];
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(400).json({ message: "Invalid email or password" });
        }
        const token = jwt.sign(
            { id: user.user_id, role: user.role, name: user.full_name },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        res.status(200).json({
            message: "Login successful",
            token: token,
            user: { id: user.user_id, name: user.full_name, role: user.role }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error during login" });
    }
});

app.post('/api/books', async (req, res) => {
    try {
        const { title, author, isbn, total_copies } = req.body;
        const [existingBook] = await db.query('SELECT * FROM Books WHERE isbn = ?', [isbn]);
        if (existingBook.length > 0) {
            return res.status(400).json({ message: "A book with this ISBN already exists" });
        }
        const [result] = await db.query(
            'INSERT INTO Books (title, author, isbn, total_copies, available_copies) VALUES (?, ?, ?, ?, ?)',
            [title, author, isbn, total_copies, total_copies]
        );

        res.status(201).json({ message: "Book added successfully!", bookId: result.insertId });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error while adding book" });
    }
});

app.get('/api/books', async (req, res) => {
    try {
        const [books] = await db.query('SELECT * FROM Books');
        res.status(200).json(books);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error while fetching books" });
    }
});

app.get('/api/books/search', async (req, res) => {
    try {
        const query = req.query.q;
        if (!query) {
            return res.status(400).json({ message: "Search query is required" });
        }

        const [books] = await db.query(
            'SELECT * FROM Books WHERE title LIKE ? OR author LIKE ?',
            [`%${query}%`, `%${query}%`]
        );
        res.status(200).json(books);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error during search" });
    }
});

app.post('/api/transactions/issue', async (req, res) => {
    try {
        const { student_email, book_id } = req.body;

        const [users] = await db.query('SELECT user_id FROM Users WHERE email = ?', [student_email]);
        if (users.length === 0) {
            return res.status(404).json({ message: "Student not found" });
        }
        const user_id = users[0].user_id;

        const [books] = await db.query('SELECT available_copies FROM Books WHERE book_id = ?', [book_id]);
        if (books.length === 0) {
            return res.status(404).json({ message: "Book not found" });
        }
        if (books[0].available_copies <= 0) {
            return res.status(400).json({ message: "Book is currently out of stock" });
        }

        const issue_date = new Date().toISOString().slice(0, 10);

        let due_date = new Date();
        due_date.setDate(due_date.getDate() + 14);
        due_date = due_date.toISOString().slice(0, 10);

        await db.query(
            "INSERT INTO Transactions (user_id, book_id, issue_date, due_date, status) VALUES (?, ?, ?, ?, 'Issued')",
            [user_id, book_id, issue_date, due_date]
        );

        await db.query('UPDATE Books SET available_copies = available_copies - 1 WHERE book_id = ?', [book_id]);

        res.status(201).json({ message: "Book issued successfully!", due_date: due_date });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error while issuing book" });
    }
});

app.get('/api/transactions/my-books/:user_id', async (req, res) => {
    try {
        const user_id = req.params.user_id;
        const [records] = await db.query(`
            SELECT t.transaction_id, b.title, b.author, t.issue_date, t.due_date, t.status
            FROM Transactions t
            JOIN Books b ON t.book_id = b.book_id
            WHERE t.user_id = ? AND t.status = 'Issued'
        `, [user_id]);

        res.status(200).json(records);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error while fetching student books" });
    }
});

app.put('/api/transactions/return/:transaction_id', async (req, res) => {
    try {
        const { transaction_id } = req.params;

        const [transactions] = await db.query(
            'SELECT book_id, status FROM Transactions WHERE transaction_id = ?',
            [transaction_id]
        );

        if (transactions.length === 0) {
            return res.status(404).json({ message: "Transaction not found" });
        }

        if (transactions[0].status === 'Returned') {
            return res.status(400).json({ message: "This book has already been returned" });
        }

        const book_id = transactions[0].book_id;

        await db.query(
            "UPDATE Transactions SET status = 'Returned' WHERE transaction_id = ?",
            [transaction_id]
        );

        await db.query(
            'UPDATE Books SET available_copies = available_copies + 1 WHERE book_id = ?',
            [book_id]
        );

        res.status(200).json({ message: "Book returned successfully!" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error while returning book" });
    }
});

app.get('/api/transactions/active', async (req, res) => {
    try {
        const [records] = await db.query(`
            SELECT t.transaction_id, u.full_name, u.email, b.title, t.issue_date, t.due_date
            FROM Transactions t
            JOIN Users u ON t.user_id = u.user_id
            JOIN Books b ON t.book_id = b.book_id
            WHERE t.status = 'Issued'
            ORDER BY t.issue_date DESC
        `);
        res.status(200).json(records);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error fetching active loans" });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
});