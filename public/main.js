// Main JavaScript for Share-a-Meal website

document.addEventListener('DOMContentLoaded', function() {
    // Initialize all components
    initSlider();
    initModals();
    initForms();
    initBackToTop();
    initImpactCalculator();
    initAnimations();
    initMobileMenu();
});

// Mobile menu functionality
function initMobileMenu() {
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    
    if (mobileMenuBtn && mobileMenu) {
        mobileMenuBtn.addEventListener('click', () => {
            mobileMenu.classList.toggle('active');
        });
    }
}

// Hero slider functionality
function initSlider() {
    const slides = document.querySelectorAll('.slide');
    const dots = document.querySelectorAll('.slider-dot');
    let currentSlide = 0;

    if (slides.length === 0) return;

    function showSlide(index) {
        slides.forEach(slide => slide.classList.remove('active'));
        dots.forEach(dot => dot.classList.remove('active'));
        
        slides[index].classList.add('active');
        if (dots[index]) dots[index].classList.add('active');
    }

    function nextSlide() {
        currentSlide = (currentSlide + 1) % slides.length;
        showSlide(currentSlide);
    }

    // Auto-advance slides
    setInterval(nextSlide, 5000);

    // Dot navigation
    dots.forEach((dot, index) => {
        dot.addEventListener('click', () => {
            currentSlide = index;
            showSlide(currentSlide);
        });
    });

    // Initialize first slide
    showSlide(0);
}

// Modal functionality
function initModals() {
    const loginModal = document.getElementById('login-modal');
    const signupModal = document.getElementById('signup-modal');

    // Show login modal
    window.showLoginModal = function() {
        if (signupModal) signupModal.style.display = 'none';
        if (loginModal) loginModal.style.display = 'flex';
    };

    // Show signup modal
    window.showSignupModal = function(userType) {
        if (loginModal) loginModal.style.display = 'none';
        if (signupModal) signupModal.style.display = 'flex';
        
        // Set user type if provided
        if (userType) {
            selectUserType(userType);
        }
    };

    // Close modal
    window.closeModal = function(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) modal.style.display = 'none';
    };

    // Close modal when clicking outside
    [loginModal, signupModal].forEach(modal => {
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    modal.style.display = 'none';
                }
            });
        }
    });

    // User type selector
    window.selectUserType = function(type) {
        const schoolBtn = document.getElementById('school-btn');
        const charityBtn = document.getElementById('charity-btn');
        const nameLabel = document.getElementById('signup-name-label');

        if (schoolBtn && charityBtn && nameLabel) {
            schoolBtn.classList.toggle('active', type === 'school');
            charityBtn.classList.toggle('active', type === 'charity');
            nameLabel.textContent = type === 'school' ? 'School Name' : 'Charity Name';
        }
    };
}

// Form handling
function initForms() {
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');

    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    if (signupForm) {
        signupForm.addEventListener('submit', handleSignup);
    }

    // Password strength checker
    const signupPassword = document.getElementById('signup-password');
    if (signupPassword) {
        signupPassword.addEventListener('input', (e) => {
            checkPasswordStrength(e.target.value);
        });
    }
}

// Login form handler
async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const submitBtn = e.target.querySelector('button[type="submit"]');

    // Validate inputs
    if (!email || !password) {
        showNotification('Please fill in all fields', 'error');
        return;
    }

    submitBtn.disabled = true;

    try {
        const response = await login(email, password);
        
        // Store token and user info
        localStorage.setItem('token', response.token);
        localStorage.setItem('userType', response.userType);
        localStorage.setItem('orgName', response.orgName);
        
        showNotification('Login successful!', 'success');
        
        // Redirect to dashboard
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1000);
        
    } catch (error) {
        console.error('Login error:', error);
        showNotification(error.message || 'Login failed. Please check your credentials.', 'error');
        submitBtn.disabled = false;
    }
}

// Signup form handler
async function handleSignup(e) {
    e.preventDefault();
    
    const userData = {
        orgName: document.getElementById('signup-name').value,
        email: document.getElementById('signup-email').value,
        phone: document.getElementById('signup-phone').value,
        password: document.getElementById('signup-password').value,
        address: document.getElementById('signup-address').value,
        userType: document.querySelector('.user-type-selector .btn.active')?.id.replace('-btn', '') || 'school'
    };

    // Validate inputs
    if (!userData.orgName || !userData.email || !userData.phone || !userData.password || !userData.address) {
        showNotification('Please fill in all fields', 'error');
        return;
    }

    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;

    try {
        const response = await register(userData);
        
        showNotification('Account created successfully!', 'success');
        
        // Reset form and switch to login modal
        e.target.reset();
        setTimeout(() => {
            closeModal('signup-modal');
            showLoginModal();
        }, 1000);
        
    } catch (error) {
        console.error('Signup error:', error);
        showNotification(error.message || 'Registration failed. Please try again.', 'error');
        submitBtn.disabled = false;
    }
}

// Back to top functionality
function initBackToTop() {
    const backToTopBtn = document.getElementById('back-to-top');
    
    if (backToTopBtn) {
        window.addEventListener('scroll', () => {
            if (window.pageYOffset > 300) {
                backToTopBtn.classList.add('show');
            } else {
                backToTopBtn.classList.remove('show');
            }
        });
        
        backToTopBtn.addEventListener('click', () => {
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        });
    }
}

// Impact calculator
function initImpactCalculator() {
    const mealsInput = document.getElementById('meals-input');
    const calculateBtn = document.querySelector('.calculator-input .btn');
    
    if (mealsInput && calculateBtn) {
        calculateBtn.addEventListener('click', calculateImpact);
        mealsInput.addEventListener('input', calculateImpact);
    }
    
    // Calculate initial impact
    calculateImpact();
}

// Password strength checker
function checkPasswordStrength(password) {
    const strengthBar = document.querySelector('.strength-bar');
    const strengthText = document.querySelector('.strength-text');
    
    if (!strengthBar || !strengthText) return;
    
    let strength = 0;
    let text = 'Weak';
    let color = '#e74c3c';
    
    if (password.length >= 8) strength += 25;
    if (/[a-z]/.test(password)) strength += 25;
    if (/[A-Z]/.test(password)) strength += 25;
    if (/[0-9]/.test(password)) strength += 25;
    
    if (strength >= 75) {
        text = 'Strong';
        color = '#27ae60';
    } else if (strength >= 50) {
        text = 'Medium';
        color = '#f39c12';
    }
    
    strengthBar.style.background = `linear-gradient(to right, ${color} ${strength}%, #e0e0e0 ${strength}%)`;
    strengthText.textContent = text;
    strengthText.style.color = color;
}

// Smooth scrolling for navigation
function initAnimations() {
    // Add smooth scrolling to navigation links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });

    // Animate stats on scroll
    const observerOptions = {
        threshold: 0.5,
        rootMargin: '0px 0px -100px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                animateStats(entry.target);
            }
        });
    }, observerOptions);

    document.querySelectorAll('.stat-number').forEach(stat => {
        observer.observe(stat);
    });
}

// Animate statistics numbers
function animateStats(element) {
    const target = parseInt(element.textContent.replace(/[^\d]/g, ''));
    const duration = 2000;
    const step = target / (duration / 16);
    let current = 0;

    const timer = setInterval(() => {
        current += step;
        if (current >= target) {
            current = target;
            clearInterval(timer);
        }
        
        const suffix = element.textContent.match(/[^\d]+$/)?.[0] || '';
        element.textContent = Math.floor(current).toLocaleString() + suffix;
    }, 16);
}