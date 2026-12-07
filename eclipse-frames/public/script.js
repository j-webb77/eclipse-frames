// Initialize Lucide Icons
lucide.createIcons();

// --- Cart Logic ---
let cart = JSON.parse(localStorage.getItem('eclipseCart')) || [];
const cartCountElement = document.getElementById('cart-count');

function updateCartCount() {
    if (cartCountElement) {
        cartCountElement.textContent = cart.length;
    }
}
updateCartCount();

function addToCart(name, price) {
    cart.push({ name, price: parseFloat(price) });
    localStorage.setItem('eclipseCart', JSON.stringify(cart));
    updateCartCount();
    
    // Toast Notification
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed; bottom: 2rem; right: 2rem;
        background: #c5a880; color: #0f0f11; padding: 1.2rem 2.5rem;
        z-index: 9999; font-family: 'Inter', sans-serif;
        font-size: 0.85rem; font-weight: 700; letter-spacing: 0.1em;
        text-transform: uppercase;
        transform: translateY(20px); opacity: 0;
        transition: all 0.4s cubic-bezier(0.19, 1, 0.22, 1);
        box-shadow: 0 10px 30px rgba(197, 168, 128, 0.2);
        border-radius: 2px;
    `;
    toast.textContent = `${name} Added`;
    document.body.appendChild(toast);
    
    requestAnimationFrame(() => {
        toast.style.transform = 'translateY(0)';
        toast.style.opacity = '1';
    });

    setTimeout(() => {
        toast.style.transform = 'translateY(20px)';
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 400);
    }, 2500);
}

document.querySelectorAll('.quick-add-btn, .add-to-cart-pdp').forEach(btn => {
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        const name = e.currentTarget.getAttribute('data-name');
        const price = e.currentTarget.getAttribute('data-price');
        if (name && price) addToCart(name, price);
    });
});

// --- Mobile Menu (Accessible) ---
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileMenu = document.getElementById('mobile-menu');
const closeMenuBtn = document.getElementById('close-menu-btn');

function toggleMenu(open) {
    if (open) {
        mobileMenu.classList.add('active');
        mobileMenuBtn.setAttribute('aria-expanded', 'true');
        document.body.style.overflow = 'hidden';
        closeMenuBtn.focus();
    } else {
        mobileMenu.classList.remove('active');
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
        document.body.style.overflow = '';
        mobileMenuBtn.focus();
    }
}

if (mobileMenuBtn && mobileMenu) {
    mobileMenuBtn.addEventListener('click', () => toggleMenu(true));
    closeMenuBtn.addEventListener('click', () => toggleMenu(false));
}

mobileMenu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => toggleMenu(false));
});

// --- Product Filtering & Sorting ---
const filterShape = document.getElementById('filter-shape');
const filterColor = document.getElementById('filter-color');
const sortSelect = document.getElementById('sort-products');
const productGrid = document.getElementById('product-grid');
const productCards = Array.from(document.querySelectorAll('.product-card'));

if (filterShape && filterColor && sortSelect && productGrid) {
    function filterAndSortProducts() {
        const shapeVal = filterShape.value;
        const colorVal = filterColor.value;
        const sortVal = sortSelect.value;

        let visibleCards = productCards.filter(card => {
            // Check if shape matches (using data-shape)
            const matchShape = shapeVal === 'all' || card.dataset.shape === shapeVal;
            // Check if color matches (data-color can be a space-separated list)
            const matchColor = colorVal === 'all' || card.dataset.color.includes(colorVal);
            return matchShape && matchColor;
        });

        if (sortVal === 'price-asc') {
            visibleCards.sort((a, b) => parseFloat(a.dataset.price) - parseFloat(b.dataset.price));
        } else if (sortVal === 'price-desc') {
            visibleCards.sort((a, b) => parseFloat(b.dataset.price) - parseFloat(a.dataset.price));
        }

        productGrid.innerHTML = '';
        visibleCards.forEach(card => productGrid.appendChild(card));
        
        if (visibleCards.length === 0) {
            productGrid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; padding: 4rem; color: #a3a3a3; font-size: 1.1rem;">No products match your criteria.</p>';
        }
    }

    [filterShape, filterColor, sortSelect].forEach(el => {
        el.addEventListener('change', filterAndSortProducts);
    });
}

// --- PDP Colorway Selector (Accessible) ---
const colorDots = document.querySelectorAll('.color-dot');
const selectedColorwayLabel = document.querySelector('.pdp-colorway-selector span');

colorDots.forEach(dot => {
    dot.addEventListener('click', function() {
        colorDots.forEach(d => {
            d.classList.remove('active');
            d.setAttribute('aria-checked', 'false');
        });
        this.classList.add('active');
        this.setAttribute('aria-checked', 'true');
        if (selectedColorwayLabel) {
            selectedColorwayLabel.textContent = this.dataset.colorway;
        }
    });
});

// --- PDP Accordion (Accessible) ---
document.querySelectorAll('.accordion-header').forEach(header => {
    header.addEventListener('click', function() {
        const content = this.nextElementSibling;
        const icon = this.querySelector('i');
        const isExpanded = this.getAttribute('aria-expanded') === 'true';
        
        // Close others
        document.querySelectorAll('.accordion-content').forEach(c => {
            if (c !== content) c.style.maxHeight = null;
        });
        document.querySelectorAll('.accordion-header').forEach(h => {
            if (h !== this) h.setAttribute('aria-expanded', 'false');
        });
        document.querySelectorAll('.accordion-header i').forEach(i => {
            if (i !== icon) i.style.transform = 'rotate(0deg)';
        });

        if (isExpanded) {
            content.style.maxHeight = null;
            this.setAttribute('aria-expanded', 'false');
            icon.style.transform = 'rotate(0deg)';
        } else {
            content.style.maxHeight = content.scrollHeight + 'px';
            this.setAttribute('aria-expanded', 'true');
            icon.style.transform = 'rotate(180deg)';
        }
    });
});

// --- Navbar scroll effect ---
const navbar = document.getElementById('navbar');
if (navbar) {
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });
}