// server.js
const express = require('express');
const session = require('express-session');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: 'fashion-forward-secret-key',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 } // 24 hours
}));
app.use(express.static('public'));

// Product Data
const products = [
  {
    id: 1,
    name: "Midnight Silk Dress",
    price: 129.99,
    category: "Women",
    image: "https://images.unsplash.com/photo-1539008835657-9e8e9680c956?w=400&h=500&fit=crop",
    description: "Elegant midnight blue silk dress with a flowing silhouette, perfect for evening events."
  },
  {
    id: 2,
    name: "Leather Biker Jacket",
    price: 249.99,
    category: "Men",
    image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=400&h=500&fit=crop",
    description: "Classic black leather jacket with zipper details, timeless streetwear essential."
  },
  {
    id: 3,
    name: "Minimalist Watch",
    price: 89.99,
    category: "Accessories",
    image: "https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=400&h=500&fit=crop",
    description: "Sleek stainless steel watch with a clean white dial, suitable for daily wear."
  },
  {
    id: 4,
    name: "Linen Blazer",
    price: 189.99,
    category: "Men",
    image: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=400&h=500&fit=crop",
    description: "Lightweight beige linen blazer, breathable and perfect for summer occasions."
  },
  {
    id: 5,
    name: "Floral Maxi Skirt",
    price: 79.99,
    category: "Women",
    image: "https://i5.walmartimages.com/seo/Women-s-Boho-Floral-Print-Maxi-Skirt-Elastic-High-Waist-Tiered-Skirt-Summer-Ruched-A-Line-Flowy-Beach-Long-Skirt_7ba32ff2-5572-4224-ac4b-07534c7ccc5e.aaf82ac7b617c54f6d2d84f1f3d602a9.jpeg",
    description: "Vibrant floral print maxi skirt with an elastic waistband for comfort."
  },
  {
    id: 6,
    name: "Leather Crossbody Bag",
    price: 119.99,
    category: "Accessories",
    image: "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=400&h=500&fit=crop",
    description: "Compact genuine leather bag with adjustable strap and gold hardware."
  },
  {
    id: 7,
    name: "Cashmere Sweater",
    price: 159.99,
    category: "Women",
    image: "https://images.unsplash.com/photo-1576871337632-b9aef4c17ab9?w=400&h=500&fit=crop",
    description: "Soft cream cashmere sweater, cozy and luxurious for cooler days."
  },
  {
    id: 8,
    name: "Sunglasses (Aviator)",
    price: 59.99,
    category: "Accessories",
    image: "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=400&h=500&fit=crop",
    description: "Classic aviator sunglasses with UV protection, timeless and stylish."
  }
];

// Helper functions for cart management
function getCartFromSession(session) {
  if (!session.cart) {
    session.cart = [];
  }
  return session.cart;
}

function addToCart(session, productId, quantity) {
  const cart = getCartFromSession(session);
  const existingItem = cart.find(item => item.productId === productId);
  
  if (existingItem) {
    existingItem.quantity += quantity;
  } else {
    cart.push({ productId, quantity });
  }
  session.cart = cart;
  return cart;
}

function updateCartItem(session, productId, quantity) {
  const cart = getCartFromSession(session);
  const itemIndex = cart.findIndex(item => item.productId === productId);
  
  if (itemIndex !== -1) {
    if (quantity <= 0) {
      cart.splice(itemIndex, 1);
    } else {
      cart[itemIndex].quantity = quantity;
    }
  }
  session.cart = cart;
  return cart;
}

function removeFromCart(session, productId) {
  const cart = getCartFromSession(session);
  const filteredCart = cart.filter(item => item.productId !== productId);
  session.cart = filteredCart;
  return filteredCart;
}

function clearCart(session) {
  session.cart = [];
  return [];
}

// API Routes

// Get all products
app.get('/api/products', (req, res) => {
  res.json(products);
});

// Get single product
app.get('/api/products/:id', (req, res) => {
  const product = products.find(p => p.id === parseInt(req.params.id));
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }
  res.json(product);
});

// Get cart with full product details
app.get('/api/cart', (req, res) => {
  const cart = getCartFromSession(req.session);
  const cartItems = cart.map(item => {
    const product = products.find(p => p.id === item.productId);
    return {
      ...item,
      product: product,
      subtotal: product ? product.price * item.quantity : 0
    };
  });
  const total = cartItems.reduce((sum, item) => sum + item.subtotal, 0);
  res.json({ items: cartItems, total });
});

// Add item to cart
app.post('/api/cart/add', (req, res) => {
  const { productId, quantity } = req.body;
  if (!productId || !quantity || quantity < 1) {
    return res.status(400).json({ error: 'Invalid product ID or quantity' });
  }
  
  const product = products.find(p => p.id === productId);
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }
  
  const updatedCart = addToCart(req.session, productId, quantity);
  res.json({ success: true, cart: updatedCart });
});

// Update cart item quantity
app.put('/api/cart/update', (req, res) => {
  const { productId, quantity } = req.body;
  if (!productId || quantity === undefined || quantity < 0) {
    return res.status(400).json({ error: 'Invalid product ID or quantity' });
  }
  
  const updatedCart = updateCartItem(req.session, productId, quantity);
  res.json({ success: true, cart: updatedCart });
});

// Remove item from cart
app.delete('/api/cart/remove', (req, res) => {
  const { productId } = req.body;
  if (!productId) {
    return res.status(400).json({ error: 'Product ID required' });
  }
  
  const updatedCart = removeFromCart(req.session, productId);
  res.json({ success: true, cart: updatedCart });
});

// Clear cart
app.delete('/api/cart/clear', (req, res) => {
  clearCart(req.session);
  res.json({ success: true });
});

// Store orders in memory (for demo)
let orders = [];

// Checkout endpoint
app.post('/api/checkout', (req, res) => {
  const { customer, paymentMethod } = req.body;
  if (!customer || !customer.name || !customer.email || !customer.address) {
    return res.status(400).json({ error: 'Missing customer information' });
  }
  
  const cart = getCartFromSession(req.session);
  if (cart.length === 0) {
    return res.status(400).json({ error: 'Cart is empty' });
  }
  
  const cartItems = cart.map(item => {
    const product = products.find(p => p.id === item.productId);
    return {
      productId: item.productId,
      name: product.name,
      quantity: item.quantity,
      price: product.price,
      subtotal: product.price * item.quantity
    };
  });
  
  const total = cartItems.reduce((sum, item) => sum + item.subtotal, 0);
  
  const order = {
    orderId: Date.now(),
    customer,
    paymentMethod: paymentMethod || 'Credit Card',
    items: cartItems,
    total,
    orderDate: new Date().toISOString(),
    status: 'confirmed'
  };
  
  orders.push(order);
  clearCart(req.session);
  
  res.json({ success: true, order });
});

// Serve the frontend - FIXED: use named wildcard syntax for Express 5 compatibility
app.get('/{*splat}', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});