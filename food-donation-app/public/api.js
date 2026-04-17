// API functions for Share-a-Meal website

// Base API configuration
const API_BASE = '/api';

// Generic API request function with timeout
async function apiRequest(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const config = {
        headers: {
            'Content-Type': 'application/json',
            ...options.headers
        },
        ...options
    };

    // Add timeout to prevent hanging requests
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
    
    config.signal = controller.signal;

    try {
        const response = await fetch(url, config);
        clearTimeout(timeoutId);
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.message || 'API request failed');
        }
        
        return data;
    } catch (error) {
        clearTimeout(timeoutId);
        console.error('API Error:', error);
        
        if (error.name === 'AbortError') {
            throw new Error('Request timeout. Please check your connection and try again.');
        }
        
        throw error;
    }
}

// Authentication functions
async function login(email, password) {
    try {
        return await apiRequest('/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
    } catch (error) {
        // Handle common network errors
        if (error.message.includes('fetch')) {
            throw new Error('Unable to connect to server. Please try again later.');
        }
        throw error;
    }
}

async function register(userData) {
    try {
        return await apiRequest('/register', {
            method: 'POST',
            body: JSON.stringify(userData)
        });
    } catch (error) {
        // Handle common network errors
        if (error.message.includes('fetch')) {
            throw new Error('Unable to connect to server. Please try again later.');
        }
        throw error;
    }
}

// Food donation functions
async function createFoodAlert(alertData) {
    const token = localStorage.getItem('token');
    return apiRequest('/food-alerts', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(alertData)
    });
}

async function getFoodAlerts() {
    return apiRequest('/food-alerts');
}

async function acceptFoodAlert(alertId) {
    const token = localStorage.getItem('token');
    return apiRequest(`/food-alerts/${alertId}/accept`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`
        }
    });
}

// Statistics functions
async function getStats() {
    return apiRequest('/stats');
}

// Contact form submission
async function submitContactForm(formData) {
    return apiRequest('/contact', {
        method: 'POST',
        body: JSON.stringify(formData)
    });
}