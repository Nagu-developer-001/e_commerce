// public/script.js
// DOM Elements
const productsGrid = document.getElementById('products-grid');
const cartItemsList = document.getElementById('cart-items-list');
const cartSummaryDiv = document.getElementById('cart-summary');
const cartCountSpan = document.getElementById('cart-count');
const views = ['products-view', 'cart-view', 'checkout-view', 'confirmation-view'];
let currentView = 'products-view';
let allProducts = [];
let currentFilter = 'all';
let searchQuery = '';

// Modal
const modal = document.getElementById('product-modal');
const modalDetailDiv = document.getElementById('modal-product-detail');
let currentProductId = null;

// Helper fetch with credentials
async function apiFetch(url, options = {}) {
    const res = await fetch(url, {
        ...options,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', ...options.headers }
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
}

// Load products from backend
async function loadProducts() {
    try {
        const data = await apiFetch('/api/products');
        allProducts = data;
        renderProducts();
    } catch (err) {
        productsGrid.innerHTML = '<p>Error loading products. Please refresh.</p>';
    }
}

// Render filtered products
function renderProducts() {
    let filtered = [...allProducts];
    if (currentFilter !== 'all') {
        filtered = filtered.filter(p => p.category === currentFilter);
    }
    if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        filtered = filtered.filter(p => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
    }
    if (filtered.length === 0) {
        productsGrid.innerHTML = '<div class="empty-state">✨ No products match. Try another style.</div>';
        return;
    }
    productsGrid.innerHTML = filtered.map(product => `
        <div class="product-card">
            <img class="product-image" src="${product.image}" alt="${product.name}" loading="lazy">
            <div class="product-info">
                <div class="product-category">${product.category}</div>
                <div class="product-title">${product.name}</div>
                <div class="product-price">$${product.price.toFixed(2)}</div>
                <div class="product-actions">
                    <button class="btn-outline view-details" data-id="${product.id}">Quick View</button>
                    <button class="btn-primary add-to-cart" data-id="${product.id}"><i class="fas fa-bag-shopping"></i> Add</button>
                </div>
            </div>
        </div>
    `).join('');
    
    document.querySelectorAll('.add-to-cart').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = parseInt(btn.dataset.id);
            addToCartHandler(id, 1);
        });
    });
    document.querySelectorAll('.view-details').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = parseInt(btn.dataset.id);
            showProductModal(id);
        });
    });
}

// Add to cart
async function addToCartHandler(productId, quantity) {
    try {
        await apiFetch('/api/cart/add', {
            method: 'POST',
            body: JSON.stringify({ productId, quantity })
        });
        updateCartBadge();
        showTemporaryNotification('Added to bag!');
    } catch (err) {
        alert('Could not add to cart');
    }
}

async function updateCartBadge() {
    try {
        const cartData = await apiFetch('/api/cart');
        const itemCount = cartData.items.reduce((sum, i) => sum + i.quantity, 0);
        cartCountSpan.innerText = itemCount;
    } catch (e) { console.warn(e); }
}

// Show cart view with items
async function renderCartView() {
    if (currentView !== 'cart-view') return;
    try {
        const cartData = await apiFetch('/api/cart');
        const { items, total } = cartData;
        if (items.length === 0) {
            cartItemsList.innerHTML = `<div class="empty-cart">Your bag feels light. <i class="fas fa-heart"></i> Add some style!</div>`;
            cartSummaryDiv.innerHTML = '';
            return;
        }
        cartItemsList.innerHTML = items.map(item => `
            <div class="cart-item" data-id="${item.productId}">
                <img class="cart-item-img" src="${item.product.image}" alt="${item.product.name}">
                <div class="cart-item-details">
                    <div class="cart-item-name">${item.product.name}</div>
                    <div class="cart-item-price">$${item.product.price.toFixed(2)}</div>
                    <div class="quantity-control">
                        <button class="quantity-btn dec-qty" data-id="${item.productId}">-</button>
                        <span class="item-qty">${item.quantity}</span>
                        <button class="quantity-btn inc-qty" data-id="${item.productId}">+</button>
                        <button class="remove-item" data-id="${item.productId}"><i class="fas fa-trash-alt"></i> Remove</button>
                    </div>
                </div>
                <div class="cart-item-subtotal">$${item.subtotal.toFixed(2)}</div>
            </div>
        `).join('');
        cartSummaryDiv.innerHTML = `
            <div class="cart-total">Subtotal: $${total.toFixed(2)}</div>
            <button id="proceed-checkout-btn" class="btn-primary">Proceed to Checkout</button>
        `;
        document.getElementById('proceed-checkout-btn')?.addEventListener('click', () => switchView('checkout-view'));
        attachCartEvents();
    } catch (err) { console.error(err); cartItemsList.innerHTML = '<p>Error loading cart</p>'; }
}

function attachCartEvents() {
    document.querySelectorAll('.dec-qty').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const id = parseInt(btn.dataset.id);
            const qtySpan = btn.parentElement.querySelector('.item-qty');
            let newQty = parseInt(qtySpan.innerText) - 1;
            if (newQty < 1) newQty = 0;
            await updateCartItemQty(id, newQty);
            await renderCartView();
            updateCartBadge();
        });
    });
    document.querySelectorAll('.inc-qty').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const id = parseInt(btn.dataset.id);
            const qtySpan = btn.parentElement.querySelector('.item-qty');
            let newQty = parseInt(qtySpan.innerText) + 1;
            await updateCartItemQty(id, newQty);
            await renderCartView();
            updateCartBadge();
        });
    });
    document.querySelectorAll('.remove-item').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const id = parseInt(btn.dataset.id);
            await updateCartItemQty(id, 0);
            await renderCartView();
            updateCartBadge();
        });
    });
}

async function updateCartItemQty(productId, quantity) {
    if (quantity === 0) {
        await apiFetch('/api/cart/remove', { method: 'DELETE', body: JSON.stringify({ productId }) });
    } else {
        await apiFetch('/api/cart/update', { method: 'PUT', body: JSON.stringify({ productId, quantity }) });
    }
}

// Checkout view prepopulate order summary
async function renderCheckoutView() {
    if (currentView !== 'checkout-view') return;
    const cartData = await apiFetch('/api/cart');
    const { items, total } = cartData;
    const checkoutItemsDiv = document.getElementById('checkout-items');
    if (items.length === 0) {
        checkoutItemsDiv.innerHTML = '<p>Cart empty. Please add items.</p>';
        document.getElementById('checkout-total').innerText = '$0.00';
        return;
    }
    checkoutItemsDiv.innerHTML = items.map(item => `<div class="checkout-line">${item.quantity}x ${item.product.name} <span>$${item.subtotal.toFixed(2)}</span></div>`).join('');
    document.getElementById('checkout-total').innerText = `$${total.toFixed(2)}`;
}

// Place order
document.getElementById('checkout-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const customer = {
        name: document.getElementById('full-name').value,
        email: document.getElementById('email').value,
        address: document.getElementById('address').value,
        city: document.getElementById('city').value,
        zip: document.getElementById('zip').value
    };
    const paymentMethod = document.getElementById('payment-method').value;
    try {
        const result = await apiFetch('/api/checkout', {
            method: 'POST',
            body: JSON.stringify({ customer, paymentMethod })
        });
        if (result.success) {
            const order = result.order;
            document.getElementById('order-details-summary').innerHTML = `
                <p><strong>Order #${order.orderId}</strong></p>
                <p>Total: $${order.total.toFixed(2)}</p>
                <p>We'll send updates to ${order.customer.email}</p>
            `;
            switchView('confirmation-view');
            updateCartBadge();
        }
    } catch (err) {
        alert('Checkout failed: ' + err.message);
    }
});

// Modal product detail
async function showProductModal(productId) {
    const product = allProducts.find(p => p.id === productId);
    if (!product) return;
    modalDetailDiv.innerHTML = `
        <div style="text-align:center;">
            <img src="${product.image}" style="width:100%; max-height:300px; object-fit:cover; border-radius:24px;">
            <h3>${product.name}</h3>
            <p>${product.description}</p>
            <div class="product-price">$${product.price.toFixed(2)}</div>
            <button id="modal-add-cart" class="btn-primary" data-id="${product.id}">Add to Cart</button>
        </div>
    `;
    modal.style.display = 'flex';
    document.getElementById('modal-add-cart')?.addEventListener('click', () => {
        addToCartHandler(product.id, 1);
        modal.style.display = 'none';
    });
}

// Navigation and View switching
function switchView(viewId) {
    views.forEach(v => {
        const el = document.getElementById(v);
        if (el) el.classList.remove('active');
    });
    document.getElementById(viewId).classList.add('active');
    currentView = viewId;
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    if (viewId === 'products-view') document.querySelector('.nav-btn[data-view="products"]')?.classList.add('active');
    if (viewId === 'cart-view') document.querySelector('.nav-btn[data-view="cart"]')?.classList.add('active');
    
    if (viewId === 'cart-view') renderCartView();
    if (viewId === 'checkout-view') renderCheckoutView();
}

// Event Listeners for navigation
document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const view = btn.dataset.view;
        if (view === 'products') switchView('products-view');
        if (view === 'cart') switchView('cart-view');
    });
});
document.getElementById('continue-shopping-btn')?.addEventListener('click', () => switchView('products-view'));

// Search and Filter
document.getElementById('search-input').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    if (currentView === 'products-view') renderProducts();
});
document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', (e) => {
        document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        currentFilter = chip.dataset.category;
        if (currentView === 'products-view') renderProducts();
    });
});

// Close modal
document.querySelector('.close-modal').addEventListener('click', () => modal.style.display = 'none');
window.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });

// Notification helper
function showTemporaryNotification(msg) {
    const notif = document.createElement('div');
    notif.className = 'toast-notif';
    notif.innerText = msg;
    notif.style.position = 'fixed'; notif.style.bottom = '20px'; notif.style.right = '20px';
    notif.style.background = '#2c2c36'; notif.style.color = 'white'; notif.style.padding = '12px 24px';
    notif.style.borderRadius = '40px'; notif.style.zIndex = '2000';
    document.body.appendChild(notif);
    setTimeout(() => notif.remove(), 1800);
}

// Initialize
async function init() {
    await loadProducts();
    await updateCartBadge();
    switchView('products-view');
}
init();