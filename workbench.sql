SELECT 
    Users.email, 
    Books.title, 
    Transactions.issue_date, 
    Transactions.due_date, 
    Transactions.status
FROM Transactions
JOIN Users ON Transactions.user_id = Users.user_id
JOIN Books ON Transactions.book_id = Books.book_id;