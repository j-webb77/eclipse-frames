lucide.createIcons();

const token = localStorage.getItem('eclipseToken');
const user = JSON.parse(localStorage.getItem('eclipseUser'));

// Protect Route
if (!token || !user || !user.isAdmin) {
    window.location.href = 'login.html';
}

const authHeaders = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
};

const logoutBtn = document.getElementById('logout-btn');
logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('eclipseToken');
    localStorage.removeItem('eclipseUser');
    window.location.href = 'login.html';
});

async function fetchDashboardData() {
    try {
        // Fetch Orders
        const ordersRes = await fetch('/api/admin/orders', { headers: authHeaders });
        if (ordersRes.status === 401 || ordersRes.status === 403) {
            localStorage.removeItem('eclipseToken');
            window.location.href = 'login.html';
            return;
        }
        const orders = await ordersRes.json();
        renderOrders(orders);

        // Fetch Users
        const usersRes = await fetch('/api/admin/users', { headers: authHeaders });
        const users = await usersRes.json();
        renderUsers(users);

    } catch (error) {
        console.error('Error fetching dashboard data:', error);
    }
}

function renderOrders(orders) {
    const tbody = document.getElementById('orders-table-body');
    const totalRevenueEl = document.getElementById('total-revenue');
    const totalOrdersEl = document.getElementById('total-orders');

    if (orders.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="no-data">No orders yet.</td></tr>';
        totalRevenueEl.textContent = '$0.00';
        totalOrdersEl.textContent = '0';
        return;
    }

    let totalRevenue = 0;
    tbody.innerHTML = '';

    // Sort by date descending
    orders.sort((a, b) => new Date(b.date) - new Date(a.date));

    orders.forEach(order => {
        totalRevenue += order.total;
        const date = new Date(order.date).toLocaleDateString();
        const items = order.items.map(i => i.name).join(', ');
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${order.id}</td>
            <td>${date}</td>
            <td>${order.customerDetails.name}</td>
            <td>${order.customerDetails.email}</td>
            <td>${items}</td>
            <td>$${order.total.toFixed(2)}</td>
            <td><span class="status-badge">${order.status}</span></td>
        `;
        tbody.appendChild(tr);
    });

    totalRevenueEl.textContent = `$${totalRevenue.toFixed(2)}`;
    totalOrdersEl.textContent = orders.length;
}

function renderUsers(users) {
    const tbody = document.getElementById('users-table-body');
    const totalUsersEl = document.getElementById('total-users');

    if (users.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" class="no-data">No users registered.</td></tr>';
        totalUsersEl.textContent = '0';
        return;
    }

    tbody.innerHTML = '';
    
    users.forEach(u => {
        const role = u.isAdmin ? '<span style="color: var(--accent-gold);">Admin</span>' : 'Customer';
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${u.name}</td>
            <td>${u.email}</td>
            <td>${role}</td>
        `;
        tbody.appendChild(tr);
    });

    totalUsersEl.textContent = users.length;
}

// Initialize
fetchDashboardData();