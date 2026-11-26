const user = JSON.parse(localStorage.getItem('user'));
if (!user || user.role !== 'Student') {
    window.location.href = 'index.html'; 
}

document.getElementById('welcomeMessage').innerText = `Welcome, ${user.name}!`;

document.addEventListener('DOMContentLoaded', fetchMyBooks);

async function fetchMyBooks() {
    try {
        const response = await fetch(`https://rophine-lms.onrender.com/api/transactions/my-books/${user.id}`);
        const books = await response.json();
        
        const tbody = document.querySelector('#myBooksTable tbody');
        tbody.innerHTML = ''; 

        if (books.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;">You have no borrowed books.</td></tr>';
            return;
        }

        books.forEach(record => {
            const today = new Date().toISOString().slice(0, 10);
            const isOverdue = today > record.due_date;
            const trClass = isOverdue ? 'class="overdue"' : '';

            tbody.innerHTML += `
                <tr ${trClass}>
                    <td>${record.title}</td>
                    <td>${record.author}</td>
                    <td>${record.issue_date.slice(0, 10)}</td>
                    <td>${record.due_date.slice(0, 10)} ${isOverdue ? '(OVERDUE)' : ''}</td>
                </tr>
            `;
        });
    } catch (error) {
        console.error("Error loading your books:", error);
    }
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = 'index.html';
}
async function searchBooks() {
    const query = document.getElementById('searchInput').value;
    const resultsDiv = document.getElementById('searchResults');
    
    if (!query) {
        resultsDiv.innerHTML = '<p style="color:red;">Please enter a search term.</p>';
        return;
    }

    try {
        const response = await fetch(`https://rophine-lms.onrender.com/api/books/search?q=${query}`);
        const books = await response.json();

        resultsDiv.innerHTML = ''; // Clear previous results

        if (books.length === 0) {
            resultsDiv.innerHTML = '<p>No books found matching your search.</p>';
            return;
        }

        let tableHTML = `
            <table style="width:100%; border-collapse: collapse; margin-top:10px;">
                <thead>
                    <tr style="background:#0f172a; color:white;">
                        <th style="padding:8px;">Title</th>
                        <th style="padding:8px;">Author</th>
                        <th style="padding:8px;">Availability</th>
                    </tr>
                </thead>
                <tbody>
        `;

        books.forEach(book => {
            const status = book.available_copies > 0 
                ? `<span style="color: green; font-weight: bold;">Available (${book.available_copies})</span>` 
                : `<span style="color: red; font-weight: bold;">Out of Stock</span>`;
            
            tableHTML += `
                <tr>
                    <td style="padding:8px; border-bottom: 1px solid #ddd;">${book.title}</td>
                    <td style="padding:8px; border-bottom: 1px solid #ddd;">${book.author}</td>
                    <td style="padding:8px; border-bottom: 1px solid #ddd;">${status}</td>
                </tr>
            `;
        });

        tableHTML += `</tbody></table>`;
        resultsDiv.innerHTML = tableHTML;

    } catch (error) {
        console.error("Error searching books:", error);
    }
}