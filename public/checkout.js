lucide.createIcons();

let cart = JSON.parse(localStorage.getItem('eclipseCart')) || [];
const cartItemsContainer = document.getElementById('cart-items-container');
const cartTotalPrice = document.getElementById('cart-total-price');
const checkoutForm = document.getElementById('checkout-form');
const payBtn = document.getElementById('pay-btn');
const checkoutMessage = document.getElementById('checkout-message');

// Handle successful redirect from Stripe
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get('success') === 'true') {
    const sessionId = urlParams.get('session_id');
    handleSuccessfulPayment(sessionId);
} else if (urlParams.get('canceled') === 'true') {
    checkoutMessage.textContent = 'Payment canceled. Your cart is still saved.';
    checkoutMessage.className = 'message error';
}

function renderCart() {
    if (cart.length === 0) {
        cartItemsContainer.innerHTML = '<div class="empty-cart">Your cart is empty.</div>';
        cartTotalPrice.textContent = '$0.00';
        payBtn.disabled = true;
        payBtn.style.opacity = '0.5';
        return;
    }

    let total = 0;
    cartItemsContainer.innerHTML = '';
    
    cart.forEach(item => {
        total += item.price;
        const itemDiv = document.createElement('div');
        itemDiv.className = 'cart-item';
        itemDiv.innerHTML = `
            <span>${item.name}</span>
            <span>$${item.price.toFixed(2)}</span>
        `;
        cartItemsContainer.appendChild(itemDiv);
    });

    cartTotalPrice.textContent = `$${total.toFixed(2)}`;
}

renderCart();

// Handle Checkout
checkoutForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if (cart.length === 0) return;

    payBtn.disabled = true;
    payBtn.textContent = 'Redirecting to Stripe...';
    checkoutMessage.className = 'message';

    const customerName = document.getElementById('customer-name').value;
    const customerEmail = document.getElementById('customer-email').value;

    try {
        const response = await fetch('/api/create-checkout-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                cartItems: cart,
                customerEmail: customerEmail,
                customerName: customerName
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to initiate checkout.');
        }

        // Save customer details for the success callback
        localStorage.setItem('eclipsePendingCustomer', JSON.stringify({ name: customerName, email: customerEmail }));

        // Redirect to Stripe Checkout
        window.location.href = data.url;

    } catch (error) {
        checkoutMessage.textContent = error.message;
        checkoutMessage.className = 'message error';
        payBtn.disabled = false;
        payBtn.textContent = 'Pay with Stripe';
    }
});

async function handleSuccessfulPayment(sessionId) {
    const pendingCustomer = JSON.parse(localStorage.getItem('eclipsePendingCustomer'));
    const pendingCart = JSON.parse(localStorage.getItem('eclipseCart')) || [];
    
    if (!sessionId || pendingCart.length === 0) return;

    cartItemsContainer.innerHTML = '<div class="empty-cart">Processing your order...</div>';
    
    let total = pendingCart.reduce((sum, item) => sum + item.price, 0);

    try {
        const response = await fetch('/api/confirm-order', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                sessionId: sessionId,
                customerDetails: pendingCustomer,
                cartItems: pendingCart,
                totalAmount: total
            })
        });

        if (!response.ok) {
            throw new Error('Failed to confirm order on server.');
        }

        const data = await response.json();
        
        // Clear cart
        localStorage.removeItem('eclipseCart');
        localStorage.removeItem('eclipsePendingCustomer');
        
        document.querySelector('.checkout-summary').innerHTML = `
            <div class="empty-cart" style="color: var(--accent-gold);">
                <h2>Order Confirmed!</h2>
                <p style="margin-top: 1rem; color: var(--text-primary);">Order ID: ${data.orderId}</p>
                <p style="margin-top: 0.5rem; color: var(--text-secondary);">A confirmation email has been sent.</p>
                <a href="index.html" class="btn-primary" style="display: inline-block; margin-top: 2rem;">Return to Store</a>
            </div>
        `;
        document.querySelector('.checkout-form').style.display = 'none';

    } catch (error) {
        checkoutMessage.textContent = 'Payment successful, but there was an issue confirming your order. Please contact support.';
        checkoutMessage.className = 'message error';
    }
}