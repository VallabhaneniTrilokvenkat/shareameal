const validateFoodAlert = (req, res, next) => {
    const { foodType, quantity, bestBefore, pickupLocation } = req.body;

    if (!foodType || !quantity || !bestBefore || !pickupLocation) {
        return res.status(400).json({ message: 'All required fields must be filled' });
    }

    if (quantity < 1) {
        return res.status(400).json({ message: 'Quantity must be at least 1' });
    }

    if (new Date(bestBefore) <= new Date()) {
        return res.status(400).json({ message: 'Best before time must be in the future' });
    }

    next();
};

const validateRegistration = (req, res, next) => {
    const { userType, orgName, email, password, phone, address } = req.body;

    if (!userType || !orgName || !email || !password || !phone || !address) {
        return res.status(400).json({ message: 'All required fields must be filled' });
    }

    if (password.length < 6) {
        return res.status(400).json({ message: 'Password must be at least 6 characters long' });
    }

    if (!email.includes('@')) {
        return res.status(400).json({ message: 'Valid email is required' });
    }

    next();
};

module.exports = {
    validateFoodAlert,
    validateRegistration
};