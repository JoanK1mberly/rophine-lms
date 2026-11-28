const user = JSON.parse(localStorage.getItem('user'));
if (!user || user.role !== 'Admin') {
    window.location.href = 'index.html'; 
}

async function handleApiResponse(response) {
    if (!response.ok) {
        let errorMessage = `Server error (Status: ${response.status})`;
        try {
            const errorData = await response.json();
            errorMessage = errorData.message || errorData.error || errorMessage;
        } catch (e) {
            console.error("Could not parse error response as JSON.");
        }
        throw new Error(errorMessage);
    }
    return response.json();
}

document.addEventListener('DOMContentLoaded', () => { 
    fetchBooks(); 
    fetchActiveLoans(); 
});

async function fetchBooks() {
    try {
        const response = await fetch('https://rophine-lms.onrender.com/api/books');
        const books = await handleApiResponse(response);
        
        const tbody = document.querySelector('#booksTable tbody');
        tbody.innerHTML = ''; 

        books.forEach(book => {
            tbody.innerHTML += `
                <tr>
                    <td>${book.book_id}</td>
                    <td>${book.title}</td>
                    <td>${book.author}</td>
                    <td>${book.isbn}</td>
                    <td>${book.available_copies} / ${book.total_copies}</td>
                </tr>
            `;
        });
    } catch (error) {
        console.error("Error loading books:", error);
    }
}

function toggleAddBookForm() {
    const form = document.getElementById('addBookForm');
    form.style.display = (form.style.display === 'none' || form.style.display === '') ? 'block' : 'none';
}

async function addBook() {
    const title = document.getElementById('title').value;
    const author = document.getElementById('author').value;
    const isbn = document.getElementById('isbn').value;
    const total_copies = document.getElementById('copies').value;

    if (!title || !author || !isbn || !total_copies) {
        alert("Please fill in all fields");
        return;
    }

    try {
        const response = await fetch('https://rophine-lms.onrender.com/api/books', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, author, isbn, total_copies })
        });

        await handleApiResponse(response);

        alert("Book added successfully!");
        document.getElementById('addBookForm').style.display = 'none';
        document.getElementById('title').value = '';
        document.getElementById('author').value = '';
        document.getElementById('isbn').value = '';
        document.getElementById('copies').value = '';
        fetchBooks(); 
    } catch (error) {
        console.error("Error adding book:", error);
        alert(error.message); 
    }
}

function toggleIssueBookForm() {
    const form = document.getElementById('issueBookForm');
    form.style.display = (form.style.display === 'none' || form.style.display === '') ? 'block' : 'none';
}

async function issueBook() {
    const student_email = document.getElementById('studentEmail').value;
    const book_id = document.getElementById('bookId').value;

    if (!student_email || !book_id) {
        alert("Please fill in all fields");
        return;
    }

    try {
        const response = await fetch('https://rophine-lms.onrender.com/api/transactions/issue', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ student_email, book_id })
        });

        const data = await handleApiResponse(response);

        alert(`Book issued successfully! Due date is ${data.due_date}`);
        document.getElementById('issueBookForm').style.display = 'none';
        document.getElementById('studentEmail').value = '';
        document.getElementById('bookId').value = '';
        fetchBooks(); 
        fetchActiveLoans(); 
    } catch (error) {
        console.error("Error issuing book:", error);
        alert(error.message); 
    }
}

function toggleReturnBookForm() {
    const form = document.getElementById('returnBookForm');
    form.style.display = (form.style.display === 'none' || form.style.display === '') ? 'block' : 'none';
}

async function returnBook() {
    const transaction_id = document.getElementById('returnTransId').value;

    if (!transaction_id) {
        alert("Please enter the Transaction ID");
        return;
    }

    try {
        const response = await fetch(`https://rophine-lms.onrender.com/api/transactions/return/${transaction_id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' }
        });

        await handleApiResponse(response);

        alert("Book returned successfully! Available stock updated.");
        document.getElementById('returnBookForm').style.display = 'none';
        document.getElementById('returnTransId').value = '';
        fetchBooks();
        fetchActiveLoans(); 
    } catch (error) {
        console.error("Error returning book:", error);
        alert(error.message);
    }
}

async function fetchActiveLoans() {
    try {
        const response = await fetch('https://rophine-lms.onrender.com/api/transactions/active');
        const loans = await handleApiResponse(response);
        
        const tbody = document.querySelector('#activeLoansTable tbody');
        tbody.innerHTML = ''; 

        if (loans.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">No books are currently issued.</td></tr>';
            return;
        }

        loans.forEach(loan => {
            tbody.innerHTML += `
                <tr>
                    <td style="color: #ec4899; font-weight: bold;">${loan.transaction_id}</td>
                    <td>${loan.full_name}</td>
                    <td>${loan.email}</td>
                    <td>${loan.title}</td>
                    <td>${loan.due_date.slice(0, 10)}</td>
                </tr>
            `;
        });
    } catch (error) {
        console.error("Error loading active loans:", error);
    }
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = 'index.html';
}