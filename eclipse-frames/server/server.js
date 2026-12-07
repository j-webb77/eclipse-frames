const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const stripe = require('stripe');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const DB_PATH = path.join(__dirname, 'db.json');

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Initialize Stripe
const stripeClient = stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_mock');

// Database Helper Functions
const readDB = () => {
    try {
        const data = fs.readFileSync(DB_PATH, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        return { users: [], orders: [] };
    }
};

const writeDB = (data) => {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
};

// Initialize Admin User on startup
const initializeAdmin = async () => {
    const db = readDB();
    if (db.users.length === 0) {
        const hashedPassword = await bcrypt.hash('admin123', 10);
        db.users.push({
            id: Date.now().toString(),
            name: 'System Admin',
            email: process.env.ADMIN_EMAIL || 'admin@eclipseframes.com',
            password: hashedPassword,
            isAdmin: true
        });
        writeDB(db);
        console.log('Default admin created: admin@eclipseframes.com / admin123');
    }
};
initializeAdmin();

// Nodemailer Setup (Ethereal for dev, standard SMTP for prod)
let transporter;
const setupEmail = async () => {
    if (process.env.SMTP_HOST && process.env.SMTP_USER) {
        transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: process.env.SMTP_PORT,
            auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        });
    } else {
        // Use Ethereal for testing if no SMTP provided
        const testAccount = await nodemailer.createTestAccount();
        transporter = nodemailer.createTransport({
            host: 'smtp.ethereal.email',
            port: 587,
            secure: false,
            auth: {
                user: testAccount.user,
                pass: testAccount.pass
            }
        });
        console.log('Using Ethereal Email. Emails will be logged to console.');
    }
};
setupEmail();

// Auth Middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) return res.status(401).json({ error: 'Access denied. No token provided.' });

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid or expired token.' });
        req.user = user;
        next();
    });
};

const isAdmin = (req, res, next) => {
    if (!req.user.isAdmin) {
        return res.status(403).json({ error: 'Access denied. Admin privileges required.' });
    }
    next();
};

// --- ROUTES ---

// 1. User Signup
app.post('/api/signup', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        if (!name || !email || !password) {
            return res.status(400).json({ error: 'All fields are required.' });
        }

        const db = readDB();
        const existingUser = db.users.find(u => u.email === email);
        if (existingUser) {
            return res.status(400).json({ error: 'User already exists with this email.' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = {
            id: Date.now().toString(),
            name,
            email,
            password: hashedPassword,
            isAdmin: false
        };

        db.users.push(newUser);
        writeDB(db);

        res.status(201).json({ message: 'User created successfully.' });
    } catch (error) {
        res.status(500).json({ error: 'Server error during signup.' });
    }
});

// 2. User Login
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const db = readDB();
        const user = db.users.find(u => u.email === email);

        if (!user) {
            return res.status(400).json({ error: 'Invalid email or password.' });
        }

        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(400).json({ error: 'Invalid email or password.' });
        }

        const token = jwt.sign(
            { id: user.id, email: user.email, isAdmin: user.isAdmin, name: user.name },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({ token, user: { name: user.name, email: user.email, isAdmin: user.isAdmin } });
    } catch (error) {
        res.status(500).json({ error: 'Server error during login.' });
    }
});

// 3. Create Stripe Checkout Session
app.post('/api/create-checkout-session', async (req, res) => {
    try {
        const { cartItems, customerEmail } = req.body;

        if (!cartItems || cartItems.length === 0) {
            return res.status(400).json({ error: 'Cart is empty.' });
        }

        const lineItems = cartItems.map(item => ({
            price_data: {
                currency: 'usd',
                product_data: {
                    name: item.name,
                },
                unit_amount: item.price * 100, // Stripe uses cents
            },
            quantity: 1,
        }));

        // Use Vercel/Netlify frontend URL for redirects
        const domainURL = req.headers.origin || 'http://localhost:5000';

        const session = await stripeClient.checkout.sessions.create({
            payment_method_types: ['card'],
            line_items: lineItems,
            mode: 'payment',
            customer_email: customerEmail,
            success_url: `${domainURL}/checkout.html?success=true&session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${domainURL}/checkout.html?canceled=true`,
        });

        res.json({ id: session.id, url: session.url });
    } catch (error) {
        console.error('Stripe Error:', error);
        res.status(500).json({ error: 'Failed to create checkout session.' });
    }
});

// 4. Confirm Order & Send Email
app.post('/api/confirm-order', async (req, res) => {
    try {
        const { sessionId, customerDetails, cartItems, totalAmount } = req.body;
        const db = readDB();

        const newOrder = {
            id: 'ORD-' + Date.now().toString().slice(-6),
            sessionId,
            customerDetails,
            items: cartItems,
            total: totalAmount,
            status: 'Paid',
            date: new Date().toISOString()
        };

        db.orders.push(newOrder);
        writeDB(db);

        // Send Email to Admin
        try {
            const info = await transporter.sendMail({
                from: '"Eclipse Frames" <no-reply@eclipseframes.com>',
                to: process.env.ADMIN_EMAIL || 'admin@eclipseframes.com',
                subject: `New Order Received: ${newOrder.id}`,
                text: `New Order! \n\nOrder ID: ${newOrder.id}\nCustomer: ${customerDetails.name}\nEmail: ${customerDetails.email}\nTotal: $${totalAmount}\nItems: ${cartItems.map(i => i.name).join(', ')}`,
                html: `<h3>New Order!</h3><p><strong>Order ID:</strong> ${newOrder.id}</p><p><strong>Customer:</strong> ${customerDetails.name} (${customerDetails.email})</p><p><strong>Total:</strong> $${totalAmount}</p><p><strong>Items:</strong> ${cartItems.map(i => i.name).join(', ')}</p>`
            });
            console.log('Admin Email Sent. Preview URL: %s', nodemailer.getTestMessageUrl(info));
        } catch (emailError) {
            console.error('Email failed to send:', emailError);
        }

        res.status(201).json({ message: 'Order confirmed', orderId: newOrder.id });
    } catch (error) {
        res.status(500).json({ error: 'Failed to confirm order.' });
    }
});

// 5. Admin: Get All Orders
app.get('/api/admin/orders', authenticateToken, isAdmin, (req, res) => {
    const db = readDB();
    res.json(db.orders);
});

// 6. Admin: Get All Users
app.get('/api/admin/users', authenticateToken, isAdmin, (req, res) => {
    const db = readDB();
    const usersWithoutPasswords = db.users.map(({ password, ...user }) => user);
    res.json(usersWithoutPasswords);
});

// Fallback for SPA routing (Serve index.html for unknown routes)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});