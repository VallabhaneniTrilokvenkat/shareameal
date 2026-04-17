const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// MongoDB Connection with better error handling
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/food_donation', {
    useNewUrlParser: true,
    useUnifiedTopology: true,
})
.then(() => {
    console.log('✅ MongoDB connected successfully');
})
.catch((error) => {
    console.log('❌ MongoDB connection error:', error.message);
});

// User Schema
const userSchema = new mongoose.Schema({
    userType: { type: String, enum: ['school', 'charity'], required: true },
    orgName: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    phone: { type: String, required: true },
    address: { type: String, required: true }
}, { timestamps: true });

// Food Alert Schema
const foodAlertSchema = new mongoose.Schema({
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    foodType: { type: String, enum: ['veg', 'nonveg'], required: true },
    quantity: { type: Number, required: true },
    bestBefore: { type: Date, required: true },
    pickupLocation: { type: String, required: true },
    notes: { type: String },
    status: { 
        type: String, 
        enum: ['active', 'accepted', 'completed', 'cancelled'], 
        default: 'active' 
    },
    acceptedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

// Notification Schema
const notificationSchema = new mongoose.Schema({
    recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    foodAlertId: { type: mongoose.Schema.Types.ObjectId, ref: 'FoodAlert', required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, enum: ['food_available', 'pickup_reminder', 'pickup_confirmed'], default: 'food_available' },
    read: { type: Boolean, default: false },
    data: {
        schoolName: String,
        foodType: String,
        quantity: Number,
        location: String,
        pickupTime: Date
    }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);
const FoodAlert = mongoose.model('FoodAlert', foodAlertSchema);
const Notification = mongoose.model('Notification', notificationSchema);

// Test route - Check if server is working
app.get('/test', (req, res) => {
    res.json({ 
        message: '🎉 Server is working perfectly!',
        database: 'MongoDB connected: ' + (mongoose.connection.readyState === 1 ? 'Yes' : 'No'),
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ 
        status: 'OK',
        database: mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

// Register endpoint
app.post('/api/register', async (req, res) => {
    try {
        const { userType, orgName, email, password, phone, address } = req.body;

        console.log('Registration attempt:', { userType, orgName, email });

        // Check if user exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: 'User already exists' });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create user
        const user = new User({
            userType,
            orgName,
            email,
            password: hashedPassword,
            phone,
            address
        });

        await user.save();

        console.log('User registered successfully:', userType, orgName);

        res.status(201).json({ 
            message: 'User registered successfully',
            userType: userType
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Login endpoint
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        console.log('Login attempt:', email);

        // Find user
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        // Check password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        // Generate token
        const token = jwt.sign(
            { userId: user._id, userType: user.userType },
            process.env.JWT_SECRET || 'your-secret-key-here',
            { expiresIn: '24h' }
        );

        console.log('Login successful:', user.userType, user.orgName);

        res.json({
            token,
            userType: user.userType,
            orgName: user.orgName,
            message: 'Login successful'
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Create food alert
app.post('/api/food-alerts', async (req, res) => {
    try {
        const { createdBy, foodType, quantity, bestBefore, pickupLocation, notes } = req.body;

        const foodAlert = new FoodAlert({
            createdBy,
            foodType,
            quantity,
            bestBefore: new Date(bestBefore),
            pickupLocation,
            notes
        });

        await foodAlert.save();
        await foodAlert.populate('createdBy', 'orgName phone');

        console.log('Food alert created:', foodAlert._id);

        res.status(201).json({ 
            message: 'Food alert created successfully', 
            id: foodAlert._id,
            alert: foodAlert 
        });
    } catch (error) {
        console.error('Food alert creation error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get all active food alerts
app.get('/api/food-alerts', async (req, res) => {
    try {
        const alerts = await FoodAlert.find({ status: 'active' })
            .populate('createdBy', 'orgName phone')
            .sort({ createdAt: -1 });

        console.log('Retrieved', alerts.length, 'active food alerts');

        res.json(alerts);
    } catch (error) {
        console.error('Get food alerts error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get user's food alerts
app.get('/api/food-alerts/user/:userId', async (req, res) => {
    try {
        const alerts = await FoodAlert.find({ createdBy: req.params.userId })
            .populate('acceptedBy', 'orgName phone')
            .sort({ createdAt: -1 });

        res.json(alerts);
    } catch (error) {
        console.error('Get user alerts error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Accept food alert
app.post('/api/food-alerts/:id/accept', async (req, res) => {
    try {
        const { acceptedBy } = req.body;

        const alert = await FoodAlert.findById(req.params.id);
        if (!alert) {
            return res.status(404).json({ message: 'Food alert not found' });
        }

        if (alert.status !== 'active') {
            return res.status(400).json({ message: 'Food alert is no longer available' });
        }

        alert.status = 'accepted';
        alert.acceptedBy = acceptedBy;

        await alert.save();
        await alert.populate('createdBy', 'orgName phone');
        await alert.populate('acceptedBy', 'orgName phone');

        console.log('Food alert accepted:', alert._id);

        res.json({ 
            message: 'Food alert accepted successfully', 
            alert 
        });
    } catch (error) {
        console.error('Accept food alert error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Serve HTML pages
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/register', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'register.html'));
});

app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

// Notify charities about new food donation
app.post('/api/notify-charities', async (req, res) => {
    try {
        const { foodAlertId, schoolName, foodType, quantity, location, pickupTime } = req.body;
        
        // Get all charity users
        const charities = await User.find({ userType: 'charity' });
        
        // Get the school user who created the alert
        const foodAlert = await FoodAlert.findById(foodAlertId).populate('createdBy');
        if (!foodAlert) {
            return res.status(404).json({ message: 'Food alert not found' });
        }
        
        // Create notifications for all charities
        const notifications = charities.map(charity => ({
            recipientId: charity._id,
            senderId: foodAlert.createdBy._id,
            foodAlertId: foodAlertId,
            title: 'New Food Available',
            message: `${quantity} servings of ${foodType} available at ${schoolName}`,
            type: 'food_available',
            data: {
                schoolName,
                foodType,
                quantity,
                location,
                pickupTime: new Date(pickupTime)
            }
        }));
        
        await Notification.insertMany(notifications);
        
        console.log(`Notified ${charities.length} charities about new food donation`);
        
        res.json({ 
            message: 'Charities notified successfully',
            notifiedCount: charities.length
        });
    } catch (error) {
        console.error('Notify charities error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get notifications for a user
app.get('/api/notifications', async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ message: 'No token provided' });
        }
        
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key-here');
        const userId = decoded.userId;
        
        const notifications = await Notification.find({ recipientId: userId })
            .populate('senderId', 'orgName')
            .populate('foodAlertId')
            .sort({ createdAt: -1 })
            .limit(20);
        
        const formattedNotifications = notifications.map(notification => ({
            id: notification._id,
            title: notification.title,
            message: notification.message,
            time: getTimeAgo(notification.createdAt),
            unread: !notification.read,
            data: notification.data
        }));
        
        res.json(formattedNotifications);
    } catch (error) {
        console.error('Get notifications error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get new notifications (unread)
app.get('/api/notifications/new', async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ message: 'No token provided' });
        }
        
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key-here');
        const userId = decoded.userId;
        
        const newNotifications = await Notification.find({ 
            recipientId: userId, 
            read: false,
            createdAt: { $gte: new Date(Date.now() - 60000) } // Last minute
        })
        .populate('senderId', 'orgName')
        .sort({ createdAt: -1 });
        
        const formattedNotifications = newNotifications.map(notification => ({
            id: notification._id,
            title: notification.title,
            message: notification.message,
            schoolName: notification.data.schoolName,
            quantity: notification.data.quantity,
            foodType: notification.data.foodType,
            location: notification.data.location,
            pickupTime: notification.data.pickupTime
        }));
        
        res.json(formattedNotifications);
    } catch (error) {
        console.error('Get new notifications error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Get notification count
app.get('/api/notifications/count', async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ message: 'No token provided' });
        }
        
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key-here');
        const userId = decoded.userId;
        
        const unreadCount = await Notification.countDocuments({ 
            recipientId: userId, 
            read: false 
        });
        
        res.json({ unreadCount });
    } catch (error) {
        console.error('Get notification count error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Mark notification as read
app.put('/api/notifications/:id/read', async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ message: 'No token provided' });
        }
        
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key-here');
        const userId = decoded.userId;
        
        await Notification.findOneAndUpdate(
            { _id: req.params.id, recipientId: userId },
            { read: true }
        );
        
        res.json({ message: 'Notification marked as read' });
    } catch (error) {
        console.error('Mark notification as read error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
});

// Helper function to format time ago
function getTimeAgo(date) {
    const now = new Date();
    const diffInMs = now - date;
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
    const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
    
    if (diffInMinutes < 1) {
        return 'Just now';
    } else if (diffInMinutes < 60) {
        return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
    } else if (diffInHours < 24) {
        return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
    } else {
        return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
    }
}

// Catch all other routes - serve index.html
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log('='.repeat(50));
    console.log('🚀 FoodSave App Started Successfully!');
    console.log('='.repeat(50));
    console.log(`📍 Port: ${PORT}`);
    console.log(`🌐 URL: http://localhost:${PORT}`);
    console.log(`🔧 API Test: http://localhost:${PORT}/test`);
    console.log(`❤️  Health Check: http://localhost:${PORT}/health`);
    console.log(`💾 Database: ${process.env.MONGODB_URI || 'mongodb://localhost:27017/food_donation'}`);
    console.log('='.repeat(50));
    console.log('📝 Available Endpoints:');
    console.log('   POST /api/register - User registration');
    console.log('   POST /api/login - User login');
    console.log('   POST /api/food-alerts - Create food alert');
    console.log('   GET  /api/food-alerts - Get all active alerts');
    console.log('   POST /api/notify-charities - Notify charities about new food');
    console.log('   GET  /api/notifications - Get user notifications');
    console.log('   GET  /api/notifications/new - Get new notifications');
    console.log('   GET  /api/notifications/count - Get notification count');
    console.log('='.repeat(50));
});