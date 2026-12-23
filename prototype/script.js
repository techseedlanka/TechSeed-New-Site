// Initialize Lucide Icons
lucide.createIcons();

document.addEventListener('DOMContentLoaded', () => {
    // Navbar scroll effect
    const navbar = document.getElementById('navbar');
    
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });

    // Mobile Menu Toggle
    const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
    const mobileNav = document.getElementById('mobileNav');
    const mobileLinks = document.querySelectorAll('.mobile-link');

    let isMobileNavOpen = false;

    function toggleMobileNav() {
        isMobileNavOpen = !isMobileNavOpen;
        if (isMobileNavOpen) {
            mobileNav.classList.add('active');
            // Change icon to close
            mobileMenuBtn.innerHTML = '<i data-lucide="x"></i>';
        } else {
            mobileNav.classList.remove('active');
            // Change icon back to menu
            mobileMenuBtn.innerHTML = '<i data-lucide="menu"></i>';
        }
        lucide.createIcons();
    }

    mobileMenuBtn.addEventListener('click', toggleMobileNav);

    mobileLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            // Check if this is a dropdown toggle
            if (link.classList.contains('mobile-dropdown-toggle')) {
                e.preventDefault();
                const dropdown = link.closest('.mobile-dropdown');
                dropdown.classList.toggle('active');
                return;
            }

            if (isMobileNavOpen) {
                toggleMobileNav();
            }
        });
    });

    // Close mobile nav when clicking a link inside a dropdown
    const mobileDropdownLinks = document.querySelectorAll('.mobile-dropdown-menu a');
    mobileDropdownLinks.forEach(link => {
        link.addEventListener('click', () => {
            if (isMobileNavOpen) {
                toggleMobileNav();
            }
        });
    });

    // Clean URL Strip (Remove .html from address bar)
    if (window.location.pathname.endsWith('.html')) {
        const cleanPath = window.location.pathname.replace('.html', '');
        window.history.replaceState({}, '', cleanPath);
    }

    // Intersection Observer for active section highlighting (optional)
    const observerOptions = {
        root: null,
        rootMargin: '-20% 0px -70% 0px',
        threshold: 0
    };

    const sectionObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                // Section-based logic here if needed for single-page scrolling
            }
        });
    }, observerOptions);

    document.querySelectorAll('section[id]').forEach(section => {
        sectionObserver.observe(section);
    });

    const observer = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });

    // Add fade-up class to elements we want to animate
    const animateElements = document.querySelectorAll('.service-card, .portfolio-card, .testimonial-card, .section-header, .cta-card, .hero-content, .hero-clients, .clutch-review');
    
    animateElements.forEach((el, index) => {
        el.classList.add('fade-up');
        el.style.transitionDelay = `${(index % 3) * 0.1}s`;
        observer.observe(el);
    });

    // Dynamic Client Logos Fetch
    fetch('clients.txt')
        .then(response => {
            if (!response.ok) throw new Error('Failed to load clients.txt');
            return response.text();
        })
        .then(text => {
            const clients = text.split('\n').map(c => c.trim()).filter(c => c.length > 0);
            const track = document.getElementById('logoTrack');
            if (track && clients.length > 0) {
                let htmlContent = '';
                clients.forEach(client => {
                    htmlContent += `<div class="client-logo-txt">${client}</div>`;
                });
                clients.forEach(client => {
                    htmlContent += `<div class="client-logo-txt">${client}</div>`;
                });
                track.innerHTML = htmlContent;
            }
        })
        .catch(err => console.error('Error loading client names:', err));
});
