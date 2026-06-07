// ============================================
// SHOPVIBE — NODE.JS + EXPRESS + FIRESTORE
// ============================================
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
require('dotenv').config({ path: require('path').join(__dirname, '.env') });

const { db } = require('./firebase');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'shopvibe_default_secret_2026';

// ===== MIDDLEWARE =====
app.use(cors());
app.use(express.json());

// Serve frontend files from project root
var staticPath = path.join(__dirname, '..');
app.use(express.static(staticPath));

// ===== HELPERS =====
function generateToken(user) {
    return jwt.sign(
        { id: user.id, email: user.email, name: user.name },
        JWT_SECRET,
        { expiresIn: '7d' }
    );
}

function verifyToken(req, res, next) {
    var authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized — no token provided' });
    }
    var token = authHeader.split(' ')[1];
    try {
        var decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ error: 'Unauthorized — invalid or expired token' });
    }
}

// ============================================
// AUTH ROUTES
// ============================================

// POST /api/signup
app.post('/api/signup', async function (req, res) {
    try {
        var { name, email, phone, password } = req.body;

        // Validate
        if (!name || name.trim().length < 2) {
            return res.status(400).json({ error: 'Full name is required (min 2 characters)' });
        }
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ error: 'Valid email is required' });
        }
        if (!phone || phone.replace(/[^0-9]/g, '').length < 7) {
            return res.status(400).json({ error: 'Valid phone number is required' });
        }
        if (!password || password.length < 8) {
            return res.status(400).json({ error: 'Password must be at least 8 characters' });
        }

        email = email.trim().toLowerCase();
        name = name.trim();
        phone = phone.replace(/[^0-9+]/g, '');

        // Check if user already exists
        var existingUser = await db.collection('users').where('email', '==', email).get();
        if (!existingUser.empty) {
            return res.status(409).json({ error: 'An account with this email already exists' });
        }

        // Hash password
        var hashedPassword = await bcrypt.hash(password, 10);

        // Create user document
        var userData = {
            name: name,
            email: email,
            phone: phone,
            password: hashedPassword,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };

        var docRef = await db.collection('users').add(userData);
        var userId = docRef.id;

        // Generate JWT
        var token = generateToken({ id: userId, email: email, name: name });

        console.log('✅ New user registered:', email);

        res.status(201).json({
            message: 'Account created successfully!',
            token: token,
            user: {
                id: userId,
                name: name,
                email: email,
                phone: phone,
            },
        });
    } catch (err) {
        console.error('❌ Signup error:', err.message);
        res.status(500).json({ error: 'Server error. Please try again.' });
    }
});

// POST /api/login
app.post('/api/login', async function (req, res) {
    try {
        var { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        email = email.trim().toLowerCase();

        // Find user
        var snapshot = await db.collection('users').where('email', '==', email).get();
        if (snapshot.empty) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        var userDoc = snapshot.docs[0];
        var userData = userDoc.data();

        // Verify password
        var isMatch = await bcrypt.compare(password, userData.password);
        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // Generate JWT
        var token = generateToken({ id: userDoc.id, email: userData.email, name: userData.name });

        console.log('✅ User logged in:', email);

        res.json({
            message: 'Login successful!',
            token: token,
            user: {
                id: userDoc.id,
                name: userData.name,
                email: userData.email,
                phone: userData.phone,
            },
        });
    } catch (err) {
        console.error('❌ Login error:', err.message);
        res.status(500).json({ error: 'Server error. Please try again.' });
    }
});

// GET /api/me — get current user profile
app.get('/api/me', verifyToken, async function (req, res) {
    try {
        var doc = await db.collection('users').doc(req.user.id).get();
        if (!doc.exists) {
            return res.status(404).json({ error: 'User not found' });
        }
        var data = doc.data();
        res.json({
            user: {
                id: doc.id,
                name: data.name,
                email: data.email,
                phone: data.phone,
                createdAt: data.createdAt,
            },
        });
    } catch (err) {
        console.error('❌ Profile error:', err.message);
        res.status(500).json({ error: 'Server error' });
    }
});

// PUT /api/me — update profile
app.put('/api/me', verifyToken, async function (req, res) {
    try {
        var { name, phone } = req.body;
        var updates = { updatedAt: new Date().toISOString() };
        if (name && name.trim().length >= 2) updates.name = name.trim();
        if (phone) updates.phone = phone.replace(/[^0-9+]/g, '');

        await db.collection('users').doc(req.user.id).update(updates);

        res.json({ message: 'Profile updated successfully', updates: updates });
    } catch (err) {
        console.error('❌ Update error:', err.message);
        res.status(500).json({ error: 'Server error' });
    }
});

// ============================================
// ORDER ROUTES
// ============================================

// POST /api/orders — place an order
app.post('/api/orders', verifyToken, async function (req, res) {
    try {
        var { items, subtotal, delivery, total, paymentMethod, address } = req.body;

        if (!items || !items.length) {
            return res.status(400).json({ error: 'Cart is empty' });
        }
        if (!address || !address.firstName || !address.phone || !address.street) {
            return res.status(400).json({ error: 'Delivery address is required' });
        }

        var orderId = 'SV-' + String(Math.floor(100000 + Math.random() * 900000));

        var orderData = {
            orderId: orderId,
            userId: req.user.id,
            userEmail: req.user.email,
            items: items,
            subtotal: subtotal,
            delivery: delivery,
            total: total,
            paymentMethod: paymentMethod || 'card',
            address: address,
            status: 'pending',
            createdAt: new Date().toISOString(),
        };

        await db.collection('orders').add(orderData);

        console.log('✅ New order placed:', orderId, 'by', req.user.email);

        res.status(201).json({
            message: 'Order placed successfully!',
            orderId: orderId,
            order: orderData,
        });
    } catch (err) {
        console.error('❌ Order error:', err.message);
        res.status(500).json({ error: 'Server error. Please try again.' });
    }
});

// GET /api/orders — get user's orders
app.get('/api/orders', verifyToken, async function (req, res) {
    try {
        var snapshot = await db
            .collection('orders')
            .where('userId', '==', req.user.id)
            .orderBy('createdAt', 'desc')
            .get();

        var orders = [];
        snapshot.forEach(function (doc) {
            orders.push({ id: doc.id, ...doc.data() });
        });

        res.json({ orders: orders });
    } catch (err) {
        console.error('❌ Orders fetch error:', err.message);
        res.status(500).json({ error: 'Server error' });
    }
});

// ============================================
// GUEST ORDER (no auth required)
// ============================================
app.post('/api/orders/guest', async function (req, res) {
    try {
        var { items, subtotal, delivery, total, paymentMethod, address } = req.body;

        if (!items || !items.length) {
            return res.status(400).json({ error: 'Cart is empty' });
        }
        if (!address || !address.firstName || !address.phone || !address.street) {
            return res.status(400).json({ error: 'Delivery address is required' });
        }

        var orderId = 'SV-' + String(Math.floor(100000 + Math.random() * 900000));

        var orderData = {
            orderId: orderId,
            userId: 'guest',
            userEmail: address.email || 'guest',
            items: items,
            subtotal: subtotal,
            delivery: delivery,
            total: total,
            paymentMethod: paymentMethod || 'card',
            address: address,
            status: 'pending',
            createdAt: new Date().toISOString(),
        };

        await db.collection('orders').add(orderData);

        console.log('✅ Guest order placed:', orderId);

        res.status(201).json({
            message: 'Order placed successfully!',
            orderId: orderId,
        });
    } catch (err) {
        console.error('❌ Guest order error:', err.message);
        res.status(500).json({ error: 'Server error. Please try again.' });
    }
});

// ============================================
// PRODUCT CATALOG (AliExpress via Firestore)
// ============================================

// GET /api/products — get all products from Firestore
app.get('/api/products', async function (req, res) {
    try {
        var category = req.query.category || '';
        var search = req.query.search || '';
        var limit = parseInt(req.query.limit) || 60;

        var query = db.collection('products').limit(limit);

        if (category) {
            query = query.where('category', '==', category);
        }

        var snapshot = await query.get();
        var products = [];
        snapshot.forEach(function (doc) {
            products.push({ id: doc.id, ...doc.data() });
        });

        // Client-side search filter if search term provided
        if (search) {
            var s = search.toLowerCase();
            products = products.filter(function (p) {
                return (p.title || '').toLowerCase().indexOf(s) > -1;
            });
        }

        res.json({ products: products, total: products.length });
    } catch (err) {
        console.error('❌ Products error:', err.message);
        res.status(500).json({ error: 'Could not fetch products' });
    }
});

// ============================================
// HEALTH CHECK
// ============================================
app.get('/api/health', function (req, res) {
    res.json({
        status: 'ok',
        service: 'ShopVibe API',
        timestamp: new Date().toISOString(),
    });
});

// ============================================
// START SERVER
// ============================================
app.listen(PORT, function () {
    console.log('');
    console.log('🛒 ==========================================');
    console.log('   ShopVibe API Server');
    console.log('   Running on http://localhost:' + PORT);
    console.log('   Firestore: ' + (process.env.FIREBASE_PROJECT_ID || 'NOT CONFIGURED'));
    console.log('🛒 ==========================================');
    console.log('');
});
