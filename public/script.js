class FoodDonationApp {
    constructor() {
        this.token = localStorage.getItem('token');
        this.userType = localStorage.getItem('userType');
        this.socket = io();
        this.map = null;
        this.markers = [];
        this.currentLocation = null;
        this.init();
    }

    async init() {
        this.checkAuth();
        this.attachEventListeners();
        this.loadDashboardData();
        this.initSocket();
        this.initMap();
        this.loadNotifications();
        this.requestLocation();
    }

    checkAuth() {
        if (!this.token) {
            window.location.href = 'login.html';
            return;
        }

        // Show appropriate dashboard
        document.getElementById('userWelcome').textContent = `Welcome, ${localStorage.getItem('orgName')}!`;
        
        if (this.userType === 'school') {
            document.getElementById('schoolDashboard').style.display = 'block';
        } else if (this.userType === 'charity') {
            document.getElementById('charityDashboard').style.display = 'block';
        } else if (this.userType === 'admin') {
            document.getElementById('adminDashboard').style.display = 'block';
            this.loadAdminData();
        }
    }

    initSocket() {
        this.socket.emit('register', JSON.parse(atob(this.token.split('.')[1])).userId);

        this.socket.on('notification', (data) => {
            this.showModalNotification(data.title, data.message);
            this.loadNotifications();
            this.playNotificationSound();
        });

        this.socket.on('foodAlertUpdate', (data) => {
            this.showNotification('Food alert updated!', 'info');
            this.loadDashboardData();
        });
    }

    initMap() {
        if (document.getElementById('mapContainer')) {
            this.map = L.map('mapContainer').setView([40.7128, -74.0060], 12);
            
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors'
            }).addTo(this.map);

            // Add current location marker if available
            if (this.currentLocation) {
                L.marker([this.currentLocation.lat, this.currentLocation.lng])
                    .addTo(this.map)
                    .bindPopup('Your Location')
                    .openPopup();
            }
        }
    }

    async requestLocation() {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    this.currentLocation = {
                        lat: position.coords.latitude,
                        lng: position.coords.longitude
                    };
                    
                    if (this.map) {
                        this.map.setView([this.currentLocation.lat, this.currentLocation.lng], 12);
                    }
                },
                (error) => {
                    console.log('Location access denied:', error);
                }
            );
        }
    }

    attachEventListeners() {
        // Logout button
        document.getElementById('logoutBtn').addEventListener('click', () => {
            localStorage.clear();
            window.location.href = 'index.html';
        });

        // Notifications button
        document.getElementById('notificationsBtn').addEventListener('click', () => {
            this.toggleNotifications();
        });

        // Food alert form
        const foodAlertForm = document.getElementById('foodAlertForm');
        if (foodAlertForm) {
            foodAlertForm.addEventListener('submit', (e) => this.createFoodAlert(e));
        }

        // Image upload
        const uploadArea = document.getElementById('uploadArea');
        if (uploadArea) {
            uploadArea.addEventListener('click', () => {
                document.getElementById('foodImage').click();
            });

            uploadArea.addEventListener('dragover', (e) => {
                e.preventDefault();
                uploadArea.classList.add('dragover');
            });

            uploadArea.addEventListener('dragleave', () => {
                uploadArea.classList.remove('dragover');
            });

            uploadArea.addEventListener('drop', (e) => {
                e.preventDefault();
                uploadArea.classList.remove('dragover');
                const files = e.dataTransfer.files;
                if (files.length > 0) {
                    this.handleImageUpload(files[0]);
                }
            });

            document.getElementById('foodImage').addEventListener('change', (e) => {
                if (e.target.files.length > 0) {
                    this.handleImageUpload(e.target.files[0]);
                }
            });
        }

        // Distance filter
        const distanceFilter = document.getElementById('distanceFilter');
        if (distanceFilter) {
            distanceFilter.addEventListener('change', () => {
                this.loadFoodAlerts();
            });
        }

        // Rating stars
        const ratingStars = document.getElementById('ratingStars');
        if (ratingStars) {
            const stars = ratingStars.querySelectorAll('.star');
            stars.forEach((star, index) => {
                star.addEventListener('click', () => {
                    this.setRating(index + 1);
                });
                star.addEventListener('mouseover', () => {
                    this.highlightStars(index + 1);
                });
            });

            ratingStars.addEventListener('mouseleave', () => {
                this.highlightStars(this.currentRating || 0);
            });
        }
    }

    handleImageUpload(file) {
        if (!file.type.startsWith('image/')) {
            this.showNotification('Please select an image file', 'error');
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            this.showNotification('Image size should be less than 5MB', 'error');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const preview = document.getElementById('imagePreview');
            preview.src = e.target.result;
            preview.style.display = 'block';
        };
        reader.readAsDataURL(file);
    }

    setRating(rating) {
        this.currentRating = rating;
        const stars = document.querySelectorAll('.star');
        stars.forEach((star, index) => {
            star.style.color = index < rating ? '#ffd700' : '#ccc';
        });
    }

    highlightStars(rating) {
        const stars = document.querySelectorAll('.star');
        stars.forEach((star, index) => {
            star.style.color = index < rating ? '#ffd700' : '#ccc';
        });
    }

    async createFoodAlert(e) {
        e.preventDefault();
        
        const formData = new FormData();
        formData.append('foodType', document.getElementById('foodType').value);
        formData.append('quantity', document.getElementById('quantity').value);
        formData.append('bestBefore', document.getElementById('bestBefore').value);
        formData.append('pickupLocation', document.getElementById('pickupLocation').value);
        formData.append('notes', document.getElementById('notes').value);
        
        const imageFile = document.getElementById('foodImage').files[0];
        if (imageFile) {
            formData.append('image', imageFile);
        }

        try {
            const response = await fetch('/api/food-alerts', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`
                },
                body: formData
            });

            const data = await response.json();
            
            if (response.ok) {
                this.showNotification('Food alert created successfully!', 'success');
                document.getElementById('foodAlertForm').reset();
                document.getElementById('imagePreview').style.display = 'none';
                this.loadActiveAlerts();
                this.loadStats();
            } else {
                this.showNotification('Error: ' + data.message, 'error');
            }
        } catch (error) {
            this.showNotification('Failed to create alert. Please try again.', 'error');
        }
    }

    async loadDashboardData() {
        await this.loadStats();
        
        if (this.userType === 'school') {
            await this.loadActiveAlerts();
        } else if (this.userType === 'charity') {
            await this.loadFoodAlerts();
            await this.loadAcceptedDonations();
        }
    }

    async loadStats() {
        try {
            const response = await fetch('/api/stats', {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            const stats = await response.json();
            
            if (this.userType === 'school') {
                document.getElementById('totalAlerts').textContent = stats.totalAlerts || 0;
                document.getElementById('completedAlerts').textContent = stats.completedAlerts || 0;
                document.getElementById('activeAlertsCount').textContent = stats.activeAlerts || 0;
                document.getElementById('userRating').textContent = stats.userRating ? stats.userRating.toFixed(1) : '0.0';
            } else if (this.userType === 'charity') {
                document.getElementById('totalAlerts').textContent = stats.acceptedDonations || 0;
                document.getElementById('completedAlerts').textContent = stats.completedDonations || 0;
                document.getElementById('userRating').textContent = stats.userRating ? stats.userRating.toFixed(1) : '0.0';
            } else if (this.userType === 'admin') {
                document.getElementById('totalUsers').textContent = stats.totalUsers || 0;
                document.getElementById('totalDonations').textContent = stats.totalDonations || 0;
                document.getElementById('completionRate').textContent = stats.completionRate ? `${stats.completionRate}%` : '0%';
            }
        } catch (error) {
            console.error('Error loading stats:', error);
        }
    }

    async loadFoodAlerts() {
        try {
            const distance = document.getElementById('distanceFilter').value;
            let url = '/api/food-alerts/available';
            
            if (this.currentLocation && distance > 0) {
                url += `?maxDistance=${distance * 1000}&lat=${this.currentLocation.lat}&lng=${this.currentLocation.lng}`;
            }

            const response = await fetch(url, {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            const alerts = await response.json();
            const container = document.getElementById('foodAlertsList');
            
            if (alerts.length === 0) {
                container.innerHTML = '<p>No food alerts available in your area</p>';
                this.clearMapMarkers();
                return;
            }

            container.innerHTML = alerts.map(alert => `
                <div class="alert-card">
                    ${alert.image ? `<img src="/uploads/${alert.image}" alt="Food" class="food-image">` : ''}
                    <h4>${alert.foodType.toUpperCase()} Food - ${alert.quantity} servings</h4>
                    <p>🏫 <strong>From:</strong> ${alert.createdBy.orgName}</p>
                    <p>⭐ <strong>Rating:</strong> ${alert.createdBy.rating ? alert.createdBy.rating.toFixed(1) : 'Not rated'}</p>
                    <p>⏰ <strong>Best Before:</strong> ${new Date(alert.bestBefore).toLocaleString()}</p>
                    <p>📍 <strong>Location:</strong> ${alert.pickupLocation}</p>
                    <p>📝 <strong>Notes:</strong> ${alert.notes || 'None'}</p>
                    <button onclick="app.acceptFoodAlert('${alert._id}')" class="btn btn-primary">Accept Donation</button>
                </div>
            `).join('');

            // Update map
            this.updateMapWithAlerts(alerts);
        } catch (error) {
            console.error('Error loading food alerts:', error);
        }
    }

    updateMapWithAlerts(alerts) {
        if (!this.map) return;

        this.clearMapMarkers();

        alerts.forEach(alert => {
            if (alert.location && alert.location.coordinates) {
                const marker = L.marker([alert.location.coordinates[1], alert.location.coordinates[0]])
                    .addTo(this.map)
                    .bindPopup(`
                        <strong>${alert.createdBy.orgName}</strong><br>
                        ${alert.quantity} servings<br>
                        ${alert.foodType} food<br>
                        <button onclick="app.acceptFoodAlert('${alert._id}')" class="btn btn-primary">Accept</button>
                    `);
                this.markers.push(marker);
            }
        });
    }

    clearMapMarkers() {
        this.markers.forEach(marker => this.map.removeLayer(marker));
        this.markers = [];
    }

    async loadNotifications() {
        try {
            const response = await fetch('/api/notifications', {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            const notifications = await response.json();
            const container = document.getElementById('notificationPanel');
            const countBadge = document.getElementById('notificationCount');

            const unreadCount = notifications.filter(n => !n.isRead).length;
            countBadge.textContent = unreadCount;
            countBadge.style.display = unreadCount > 0 ? 'flex' : 'none';

            container.innerHTML = notifications.map(notification => `
                <div class="notification-item ${notification.isRead ? '' : 'unread'}" 
                     onclick="app.markNotificationRead('${notification._id}')">
                    <strong>${notification.title}</strong>
                    <p>${notification.message}</p>
                    <small>${new Date(notification.createdAt).toLocaleString()}</small>
                </div>
            `).join('') || '<p>No notifications</p>';
        } catch (error) {
            console.error('Error loading notifications:', error);
        }
    }

    async markNotificationRead(notificationId) {
        try {
            await fetch(`/api/notifications/${notificationId}/read`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });
            this.loadNotifications();
        } catch (error) {
            console.error('Error marking notification as read:', error);
        }
    }

    toggleNotifications() {
        const panel = document.getElementById('notificationPanel');
        panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    }

    showModalNotification(title, message) {
        const modal = document.getElementById('notificationModal');
        document.getElementById('modalMessage').textContent = message;
        modal.style.display = 'flex';
    }

    playNotificationSound() {
        // Simple notification sound
        const audio = new Audio('data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA');
        audio.play().catch(() => {}); // Ignore errors if autoplay is blocked
    }

    async submitRating() {
        if (!this.currentRating) {
            this.showNotification('Please select a rating', 'error');
            return;
        }

        const comment = document.getElementById('ratingComment').value;
        
        try {
            const response = await fetch(`/api/food-alerts/${this.ratingAlertId}/rate`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.token}`
                },
                body: JSON.stringify({
                    rating: this.currentRating,
                    comment: comment
                })
            });

            if (response.ok) {
                this.showNotification('Rating submitted successfully!', 'success');
                document.getElementById('ratingSection').style.display = 'none';
                this.loadDashboardData();
            } else {
                this.showNotification('Error submitting rating', 'error');
            }
        } catch (error) {
            this.showNotification('Failed to submit rating', 'error');
        }
    }

    showRatingSection(alertId) {
        this.ratingAlertId = alertId;
        document.getElementById('ratingSection').style.display = 'block';
    }

    showNotification(message, type) {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <span>${message}</span>
            <button onclick="this.parentElement.remove()">×</button>
        `;
        
        // Add styles for notification
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 1rem 1.5rem;
            border-radius: 10px;
            color: white;
            z-index: 1000;
            animation: slideIn 0.3s ease;
            background: ${type === 'success' ? '#27ae60' : type === 'error' ? '#e74c3c' : '#3498db'};
            box-shadow: 0 5px 15px rgba(0,0,0,0.2);
        `;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            if (notification.parentElement) {
                notification.remove();
            }
        }, 5000);
    }
}

// Initialize app when dashboard loads
if (window.location.pathname.includes('dashboard.html')) {
    const app = new FoodDonationApp();
    window.app = app;
}