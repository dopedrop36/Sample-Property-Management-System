/**
 * PropertyPro - Modern Property Management System
 * Core Application Logic
 */

const App = {
    state: {
        currentView: 'dashboard',
        user: JSON.parse(localStorage.getItem('pms_user')) || null,
        users: JSON.parse(localStorage.getItem('pms_users')) || [
            { id: 1, username: 'admin', password: 'gftx35060', role: 'Administrator' }
        ],
        roomTypes: JSON.parse(localStorage.getItem('pms_room_types')) || [
            { id: 'double', name: 'Classic Double Room', rooms: ['Room 1', 'Room 2', 'Room 3', 'Room 4', 'Room 5', 'Room 6'] },
            { id: 'family', name: 'Classic Family Room', rooms: ['Room 7', 'Room 8', 'Room 9', 'Room 10'] },
            { id: 'twin', name: 'Classic Twin Room', rooms: ['Room 11', 'Room 12', 'Room 13'] }
        ],
        ratePlans: [
            { id: 'bb', name: 'Bed and Breakfast' },
            { id: 'room-only', name: 'Room only' },
            { id: 'summer', name: 'Summer Special' },
            { id: 'weekend', name: 'Weekend Getaway' }
        ],
        // Per-day rates: { [roomId]: { [ratePlanId]: dailyRate } }
        roomRates: JSON.parse(localStorage.getItem('pms_room_rates')) || {
            'double': { 'bb': 2800, 'room-only': 2200, 'summer': 2500, 'weekend': 3000 },
            'family': { 'bb': 3800, 'room-only': 3200, 'summer': 3500, 'weekend': 4200 },
            'twin': { 'bb': 2400, 'room-only': 1800, 'summer': 2100, 'weekend': 2600 }
        },
        branding: JSON.parse(localStorage.getItem('pms_branding')) || {
            logo: 'HotelPrime',
            property: 'HotelPrime Stay'
        },
        reservations: JSON.parse(localStorage.getItem('pms_reservations')) || (() => {
            const today = new Date();
            const fmt = (d) => d.toISOString().split('T')[0];
            const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
            return [
                { id: 1, userId: 1, guest: 'Santos, Maria', room: 'Room 1', roomType: 'double', ratePlan: 'bb', start: fmt(addDays(today, -3)), end: fmt(addDays(today, 2)), status: 'occupied' },
                { id: 2, userId: 1, guest: 'Cruz, Jose', room: 'Room 3', roomType: 'double', ratePlan: 'room-only', start: fmt(addDays(today, 1)), end: fmt(addDays(today, 5)), status: 'reserved' },
                { id: 3, userId: 1, guest: 'Reyes, Ana', room: 'Room 7', roomType: 'family', ratePlan: 'bb', start: fmt(addDays(today, -1)), end: fmt(addDays(today, 3)), status: 'occupied' },
                { id: 4, userId: 1, guest: 'Bautista, Mark', room: 'Room 11', roomType: 'twin', ratePlan: 'summer', start: fmt(today), end: fmt(addDays(today, 2)), status: 'reserved' }
            ];
        })(),
        selectedDate: new Date().toISOString().split('T')[0],
        theme: localStorage.getItem('pms_theme') || 'dark',
        fbMenu: JSON.parse(localStorage.getItem('pms_fb_menu')) || [
            { id: 1, name: 'Bottled Water', price: 25, category: 'Food & Beverages' },
            { id: 2, name: 'Soda (Coke/Sprite)', price: 45, category: 'Food & Beverages' },
            { id: 3, name: 'Club Sandwich', price: 180, category: 'Food & Beverages' },
            { id: 4, name: 'Breakfast Omelette', price: 220, category: 'Food & Beverages' },
            { id: 5, name: 'Laundry Service', price: 150, category: 'Services' },
            { id: 6, name: 'Airport Shuttle', price: 800, category: 'Services' }
        ],
        collapsedRooms: new Set(),
        calendarFilter: 'All',
        showTodaySummary: false,
        expenses: JSON.parse(localStorage.getItem('pms_expenses')) || [],
        language: localStorage.getItem('pms_language') || 'en',
        isCalendarMaximized: false,
        billingTab: 'bills'
    },

    init() {
        // Enforce latest admin credentials in case of stale localStorage
        const adminIndex = this.state.users.findIndex(u => u.username === 'admin');
        if (adminIndex !== -1) {
            this.state.users[adminIndex].password = 'gftx35060';
        } else {
            this.state.users.push({ id: 1, username: 'admin', password: 'gftx35060', role: 'Administrator' });
        }
        localStorage.setItem('pms_users', JSON.stringify(this.state.users));

        this.cacheDOM();
        this.bindEvents();
        this.checkAuth();
        this.setTheme(this.state.theme); // Apply initial theme
        this.render();
        if (this.state.user) {
            this.checkTodayCheckouts();
        }
    },

    cacheDOM() {
        // Major Containers
        this.appContainer = document.getElementById('app-container');
        this.authPage = document.getElementById('auth-page');
        this.overlay = document.getElementById('modal-overlay');

        // Navigation
        this.navItems = document.querySelectorAll('.nav-item');
        this.viewContainer = document.querySelector('#view-container');

        // Auth Sections
        this.loginSection = document.getElementById('login-section');
        this.signupSection = document.getElementById('signup-section');
        this.forgotSection = document.getElementById('forgot-section');

        // Forms
        this.loginForm = document.getElementById('login-form');
        this.signupForm = document.getElementById('signup-form');
        this.profileModal = document.getElementById('profile-modal');
        this.profileTrigger = document.getElementById('user-profile-trigger');
        this.logoEditable = document.getElementById('logo-editable');
        this.propertyNameEditable = document.getElementById('property-name-editable');
    },

    bindEvents() {
        // Use delegation for top-bar navigation
        const topBarNav = document.querySelector('.top-bar-nav');
        if (topBarNav) {
            topBarNav.addEventListener('click', (e) => {
                const item = e.target.closest('.nav-item');
                if (item) {
                    e.preventDefault();
                    const view = item.getAttribute('data-view');
                    this.switchView(view);
                }
            });
        }

        // Auth Events
        if (this.loginForm) this.loginForm.addEventListener('submit', (e) => this.handleLogin(e));
        if (this.signupForm) this.signupForm.addEventListener('submit', (e) => this.handleSignUp(e));

        if (this.profileTrigger) {
            this.profileTrigger.addEventListener('click', () => this.toggleProfileModal());
        }

        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) logoutBtn.addEventListener('click', () => this.logout());

        const topLogoutBtn = document.getElementById('top-logout-btn');
        if (topLogoutBtn) topLogoutBtn.addEventListener('click', () => this.logout());

        const saveProfileBtn = document.getElementById('save-profile');
        if (saveProfileBtn) saveProfileBtn.addEventListener('click', () => this.saveProfile());

        const deleteUserBtn = document.getElementById('delete-user-btn');
        if (deleteUserBtn) deleteUserBtn.addEventListener('click', () => this.deleteUser());

        // Auth Visibility Toggles
        const showSignup = document.getElementById('show-signup-link');
        if (showSignup) showSignup.addEventListener('click', (e) => {
            e.preventDefault();
            this.showAuthSection('signup');
        });

        const signupBack = document.getElementById('signup-back-to-login');
        if (signupBack) signupBack.addEventListener('click', () => this.showAuthSection('login'));

        const forgotLink = document.getElementById('forgot-password-link');
        if (forgotLink) forgotLink.addEventListener('click', (e) => {
            e.preventDefault();
            this.showAuthSection('forgot');
        });

        const forgotBack = document.getElementById('forgot-back-to-login');
        if (forgotBack) forgotBack.addEventListener('click', () => this.showAuthSection('login'));

        const closeForgot = document.getElementById('close-forgot');
        if (closeForgot) closeForgot.addEventListener('click', () => this.showAuthSection('login'));

        // Event Delegation for Dynamic Content (Calendar/Inventory)
        if (this.viewContainer) {
            this.viewContainer.addEventListener('change', (e) => {
                if (e.target.id === 'calendar-status-filter') {
                    this.state.calendarFilter = e.target.value;
                    this.render();
                }
            });

            this.viewContainer.addEventListener('click', (e) => {
                const roomTypeHeader = e.target.closest('.room-type-header');
                if (roomTypeHeader && e.target.closest('.toggle-collapse')) {
                    const roomTypeId = roomTypeHeader.dataset.rtId;
                    if (this.state.collapsedRooms.has(roomTypeId)) {
                        this.state.collapsedRooms.delete(roomTypeId);
                    } else {
                        this.state.collapsedRooms.add(roomTypeId);
                    }
                    this.render();
                    return;
                }

                const target = e.target.closest('button, .reservation-block, .pager-btn');
                if (!target) return;

                if (target.classList.contains('action') || (target.classList.contains('primary-btn') && target.textContent.includes('Reservation'))) {
                    this.showNewReservationModal();
                } else if (target.classList.contains('pager-btn')) {
                    const dir = target.dataset.dir;
                    const days = target.dataset.days ? parseInt(target.dataset.days) : 1;
                    const cur = new Date(this.state.selectedDate);
                    cur.setDate(cur.getDate() + (dir === 'next' ? days : -days));
                    this.state.selectedDate = cur.toISOString().split('T')[0];
                    this.render();
                } else if (target.classList.contains('today-btn')) {
                    this.state.showTodaySummary = true;
                    this.render();
                } else if (target.classList.contains('back-to-calendar-btn')) {
                    this.state.showTodaySummary = false;
                    this.render();
                } else if (target.classList.contains('reservation-block')) {
                    const resId = parseInt(target.dataset.resId);
                    this.showReservationDetailModal(resId);
                } else if (target.classList.contains('expand-all-btn')) {
                    this.toggleCalendarZoom();
                }
            });
        }
    },

    switchView(view) {
        if (this.state.currentView === view) return;
        this.state.currentView = view;

        // Update active nav state
        this.navItems.forEach(item => {
            if (item.getAttribute('data-view') === view) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });

        this.render();
    },


    render() {
        // Apply Branding - only update text spans, not icons
        if (this.propertyNameEditable) this.propertyNameEditable.textContent = this.state.branding.property;
        document.title = `${this.state.branding.property} | Private Management System`;

        const views = {
            'dashboard': this.renderDashboardView.bind(this),
            'calendar': this.renderCalendarView.bind(this),
            'reservations': this.renderReservationsView.bind(this),
            'rooms-rates': this.renderRoomsRatesView.bind(this),
            'fb-menu': this.renderFBMenuView.bind(this),
            'reports': this.renderReportsView.bind(this),
            'billing': this.renderBillingView.bind(this),
            'settings': this.renderSettingsView.bind(this),
            'guests': this.renderGuests.bind(this),
        };

        const renderFn = views[this.state.currentView] || (() => `<div class="p-4">Coming Soon: ${this.state.currentView}</div>`);
        this.viewContainer.innerHTML = renderFn();

        if (window.lucide) {
            window.lucide.createIcons();
        }
    },

    getNights(start, end) {
        const s = new Date(start + 'T00:00:00');
        const e = new Date(end + 'T00:00:00');
        const diff = Math.round((e - s) / (1000 * 60 * 60 * 24));
        return Math.max(1, diff);
    },

    renderDashboardView() {
        const today = new Date().toISOString().split('T')[0];

        // Calculate total rooms
        let totalRoomsCount = 0;
        this.state.roomTypes.forEach(rt => totalRoomsCount += rt.rooms.length);

        // Occupancy calculation for today
        const occupiedRoomsToday = this.state.reservations.filter(r =>
            r.status === 'occupied' && today >= r.start && today <= r.end
        ).length;
        const occupancyPercent = totalRoomsCount > 0 ? Math.round((occupiedRoomsToday / totalRoomsCount) * 100) : 0;
        const vacancyPercent = 100 - occupancyPercent;

        // Revenue calculation for today (Room Rate + F&B + Extra Bed)
        // Include all active reservations today OR those that finalized checkout today
        const dailyRevenue = this.state.reservations.filter(r => {
            const isActiveToday = today >= r.start && today <= r.end;
            const checkedOutToday = r.status === 'checked-out' && r.end === today;
            return (isActiveToday && r.status !== 'reserved') || checkedOutToday;
        }).reduce((sum, r) => {
            const nights = this.getNights(r.start, r.end) || 1;
            const rate = r.customRate || (this.state.roomRates[r.roomType] && this.state.roomRates[r.roomType][r.ratePlan]) || 2200;
            const dailyRate = rate + (r.extraBed || 0);
            const fbToday = (today === r.start || (r.status === 'checked-out' && r.end === today)) ? (r.foodPrice || 0) : 0;
            return sum + dailyRate + fbToday;
        }, 0);

        // Active Guests — mirrors Reservations tab "Bookings / Checked-in" filter
        const now2 = new Date();
        const y2 = now2.getFullYear(), mo2 = String(now2.getMonth() + 1).padStart(2, '0'), d2 = String(now2.getDate()).padStart(2, '0');
        const todayLocal = `${y2}-${mo2}-${d2}`;

        const activeGuests = this.state.reservations.filter(r =>
            (r.status === 'occupied' || r.status === 'checked-in' || r.status === 'paid') &&
            r.end > todayLocal && r.status !== 'checkout-pending'
        );

        // Reserved Guests — mirrors Reservations tab "Reservations List" filter
        const reservedGuests = this.state.reservations.filter(r =>
            r.status === 'reserved' || r.status === 'confirmed'
        );

        const fmtDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-PH', { day: 'numeric', month: 'short', year: 'numeric' });

        return `
            <div class="dashboard-view">
                <div class="metrics-grid">
                    <div class="metric-card animate-fade-in">
                        <div class="metric-header">
                            <div class="metric-icon blue"><i data-lucide="door-open"></i></div>
                            <span class="metric-trend ${occupancyPercent >= 70 ? 'up' : 'down'}">
                                <i data-lucide="${occupancyPercent >= 70 ? 'trending-up' : 'trending-down'}"></i>
                                ${occupancyPercent}%
                            </span>
                        </div>
                        <div class="metric-value">${occupancyPercent}% <small>/ ${vacancyPercent}%</small></div>
                        <div class="metric-label">Occupancy vs Vacancy</div>
                    </div>
                    <div class="metric-card animate-fade-in" style="animation-delay: 0.1s;">
                        <div class="metric-header">
                            <div class="metric-icon green"><i data-lucide="dollar-sign"></i></div>
                            <span class="metric-trend up"><i data-lucide="trending-up"></i> +12%</span>
                        </div>
                        <div class="metric-value">₱${dailyRevenue.toLocaleString()}</div>
                        <div class="metric-label">Total Daily Revenue</div>
                    </div>
                    <div class="metric-card animate-fade-in" style="animation-delay: 0.2s;">
                        <div class="metric-header">
                            <div class="metric-icon orange"><i data-lucide="user-check"></i></div>
                        </div>
                        <div class="metric-value">${activeGuests.length}</div>
                        <div class="metric-label">Active Guests</div>
                    </div>
                    <div class="metric-card animate-fade-in" style="animation-delay: 0.3s;">
                        <div class="metric-header">
                            <div class="metric-icon purple"><i data-lucide="clock"></i></div>
                        </div>
                        <div class="metric-value">${reservedGuests.length}</div>
                        <div class="metric-label">Upcoming Arrivals</div>
                    </div>
                    <div class="metric-card animate-fade-in clickable-card" style="animation-delay: 0.4s;" onclick="App.showVacancies()">
                        <div class="metric-header">
                            <div class="metric-icon blue" style="background: rgba(14, 165, 233, 0.1); color: #0ea5e9;"><i data-lucide="layout-grid"></i></div>
                            <span class="metric-trend up">${vacancyPercent}%</span>
                        </div>
                        <div class="metric-value">${totalRoomsCount - occupiedRoomsToday}</div>
                        <div class="metric-label">Vacancies</div>
                    </div>
                </div>

                <div class="dashboard-sections">
                    <div class="section-box">
                        <h3><i data-lucide="user-check"></i> Active Guests (Checked-in) <span class="badge success" style="font-size:0.85rem; margin-left:0.5rem;">${activeGuests.length}</span></h3>
                        <div class="list-container">
                            ${activeGuests.map(res => {
            const nights = this.getNights(res.start, res.end);
            const rate = res.customRate || (this.state.roomRates[res.roomType] && this.state.roomRates[res.roomType][res.ratePlan]) || 2200;
            const total = (nights * rate) + (nights * (res.extraBed || 0)) + (res.food ? res.food.price : 0);
            return `
                                <div class="list-item dashboard-guest-item">
                                    <div class="item-main">
                                        <div class="item-avatar active-avatar"><i data-lucide="user"></i></div>
                                        <div class="item-info">
                                            <h4>${res.guest}</h4>
                                            <p><strong>${res.room}</strong> &nbsp;·&nbsp; ${(res.roomType || '').replace(/-/g, ' ').toUpperCase()} &nbsp;·&nbsp; ${res.ratePlan || ''}</p>
                                            <p class="item-dates"><i data-lucide="calendar" style="width:12px;height:12px;"></i> ${fmtDate(res.start)} → ${fmtDate(res.end)} &nbsp;(${nights} night${nights !== 1 ? 's' : ''})</p>
                                        </div>
                                    </div>
                                    <div class="item-right">
                                        <div class="item-total">₱${total.toLocaleString()}</div>
                                        <span class="badge ${res.status === 'paid' ? 'paid' : 'success'}">${res.status === 'paid' ? 'Paid' : 'In Room'}</span>
                                        <button class="secondary-btn sm" onclick="App.showBillingReceipt(${res.id})" style="margin-top:0.4rem; font-size:0.75rem;"><i data-lucide="receipt" style="width:12px;height:12px;"></i> Bill</button>
                                    </div>
                                </div>`;
        }).join('') || '<p class="text-muted p-4">No active guests today.</p>'}
                        </div>
                    </div>

                    <div class="section-box">
                        <h3><i data-lucide="calendar"></i> Reserved Guests <span class="badge warning" style="font-size:0.85rem; margin-left:0.5rem;">${reservedGuests.length}</span></h3>
                        <div class="list-container">
                            ${reservedGuests.map(res => {
            const nights = this.getNights(res.start, res.end);
            const rate = res.customRate || (this.state.roomRates[res.roomType] && this.state.roomRates[res.roomType][res.ratePlan]) || 2200;
            const total = (nights * rate) + (nights * (res.extraBed || 0)) + (res.food ? res.food.price : 0);
            return `
                                <div class="list-item dashboard-guest-item">
                                    <div class="item-main">
                                        <div class="item-avatar reserved-avatar"><i data-lucide="clock"></i></div>
                                        <div class="item-info">
                                            <h4>${res.guest}</h4>
                                            <p><strong>${res.room}</strong> &nbsp;·&nbsp; ${(res.roomType || '').replace(/-/g, ' ').toUpperCase()} &nbsp;·&nbsp; ${res.ratePlan || ''}</p>
                                            <p class="item-dates"><i data-lucide="calendar" style="width:12px;height:12px;"></i> Arriving: ${fmtDate(res.start)} → ${fmtDate(res.end)} &nbsp;(${nights} night${nights !== 1 ? 's' : ''})</p>
                                        </div>
                                    </div>
                                    <div class="item-right">
                                        <div class="item-total">₱${total.toLocaleString()}</div>
                                        <span class="badge ${res.status === 'confirmed' ? 'confirmed' : 'reserved'}">${res.status === 'confirmed' ? 'Confirmed' : 'Reserved'}</span>
                                    </div>
                                </div>`;
        }).join('') || '<p class="text-muted p-4">No upcoming reservations.</p>'}
                        </div>
                    </div>

                    <div class="section-box">
                        <h3>Quick Actions</h3>
                        <div class="quick-actions-grid" style="display: grid; gap: 1rem;">
                            <button class="primary-btn full-width" onclick="App.handleQuickNewReservation()">
                                <i data-lucide="plus"></i> + New Reservation
                            </button>
                            <button class="secondary-btn full-width" onclick="App.showDailyReport()">
                                <i data-lucide="bar-chart-2"></i> Daily Report
                            </button>
                            <button class="secondary-btn full-width" onclick="App.switchView('billing')">
                                <i data-lucide="receipt"></i> Billing
                            </button>
                            <button class="secondary-btn full-width" onclick="App.switchView('settings')">
                                <i data-lucide="settings"></i> System Settings
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    toggleCalendarZoom() {
        this.state.isCalendarMaximized = !this.state.isCalendarMaximized;
        this.render();
    },

    renderCalendarView() {
        if (this.state.showTodaySummary) {
            return this.renderTodaySummaryView();
        }

        const dates = this.generateDates(this.state.selectedDate, 14);

        const isRoomMatch = (room) => {
            if (this.state.calendarFilter === 'All') return true;
            const res = this.getReservationForRoomDate(room, this.state.selectedDate);
            if (this.state.calendarFilter === 'vacant') return !res;
            return res && res.status === this.state.calendarFilter;
        };

        return `
            <div class="calendar-view ${this.state.isCalendarMaximized ? 'calendar-maximized' : ''}">
                <div class="calendar-toolbar">
                    <div class="toolbar-left">
                        <select id="calendar-status-filter" class="search-input view-select" style="width: 200px;">
                            <option value="All" ${this.state.calendarFilter === 'All' ? 'selected' : ''}>All Rooms</option>
                            <option value="reserved" ${this.state.calendarFilter === 'reserved' ? 'selected' : ''}>Reserved</option>
                            <option value="confirmed" ${this.state.calendarFilter === 'confirmed' ? 'selected' : ''}>Confirmed</option>
                            <option value="occupied" ${this.state.calendarFilter === 'occupied' ? 'selected' : ''}>Occupied</option>
                            <option value="paid" ${this.state.calendarFilter === 'paid' ? 'selected' : ''}>Paid</option>
                            <option value="checked-out" ${this.state.calendarFilter === 'checked-out' ? 'selected' : ''}>Checked-out</option>
                            <option value="vacant" ${this.state.calendarFilter === 'vacant' ? 'selected' : ''}>Vacant</option>
                            <option value="closure" ${this.state.calendarFilter === 'closure' ? 'selected' : ''}>Room Closure</option>
                        </select>
                    </div>
                    <div class="toolbar-center">
                        <button class="today-btn secondary-btn">View today</button>
                        <div class="date-pager">
                            <button class="pager-btn" data-dir="prev" data-days="1"><i data-lucide="chevron-left"></i></button>
                            <div class="current-date-display">
                                <i data-lucide="calendar"></i>
                                <span>${new Date(this.state.selectedDate + 'T00:00:00').toLocaleDateString('en-PH', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                            </div>
                            <button class="pager-btn" data-dir="next" data-days="1"><i data-lucide="chevron-right"></i></button>
                        </div>
                    </div>
                    <div class="toolbar-right">
                        <button class="primary-btn action">+ Reservation</button>
                    </div>
                </div>

                <div class="calendar-grid-container ${this.state.isCalendarMaximized ? 'zoom-maximized' : ''}">
                    <table class="calendar-grid">
                        <thead>
                            <tr>
                                <th class="sticky-col first-col">
                                    <button class="expand-all-btn" title="${this.state.isCalendarMaximized ? 'Exit Maximize' : 'Maximize Calendar'}">
                                        <i data-lucide="${this.state.isCalendarMaximized ? 'minimize-2' : 'maximize-2'}"></i>
                                    </button>
                                </th>
                                ${dates.map(d => `
                                    <th class="date-col ${d.isToday ? 'today' : ''}">
                                        <div class="day-name">${d.dayName}</div>
                                        <div class="day-num">${d.dayNum}</div>
                                        <div class="month-name">${d.monthName}</div>
                                    </th>
                                `).join('')}
                            </tr>
                        </thead>
                        <tbody>
                            ${this.state.roomTypes.map(rt => {
            const filteredRooms = rt.rooms.filter(isRoomMatch);
            if (this.state.calendarFilter !== 'All' && filteredRooms.length === 0) return '';

            return `
                                <tr class="room-type-header" data-rt-id="${rt.id}">
                                    <td class="sticky-col first-col" style="cursor: pointer;">
                                        <i data-lucide="${this.state.collapsedRooms.has(rt.id) ? 'chevron-right' : 'chevron-down'}" class="toggle-collapse" style="margin-right: 8px;"></i>
                                        ${rt.name}
                                    </td>
                                    <td colspan="14" class="header-fill"></td>
                                </tr>
                                ${!this.state.collapsedRooms.has(rt.id) ? filteredRooms.map(room => `
                                    <tr class="room-row">
                                        <td class="sticky-col first-col">${room}</td>
                                        ${dates.map(d => {
                const res = this.getReservationForRoomDate(room, d.dateStr);
                if (res && res.isStart) {
                    return `<td class="grid-cell reservation-cell" colspan="${res.duration}">
                                                    <div class="reservation-block ${res.status}" data-res-id="${res.id}">
                                                        <i data-lucide="search"></i>
                                                        <span class="guest-name">${res.guest}</span>
                                                    </div>
                                                </td>`;
                } else if (res && !res.isStart) {
                    return '';
                }
                return `<td class="grid-cell empty-cell"><div class="cell-note" contenteditable="true" title="Click to add a note"></div></td>`;
            }).join('')}
                                    </tr>
                                `).join('') : ''}
                            `;
        }).join('')}
                        </tbody>
                    </table>
                </div>
                
                <div class="calendar-legend">
                    <div class="legend-item"><span class="swatch reserved"></span> Reserved</div>
                    <div class="legend-item"><span class="swatch confirmed"></span> Confirmed</div>
                    <div class="legend-item"><span class="swatch occupied"></span> Occupied</div>
                    <div class="legend-item"><span class="swatch paid"></span> Paid</div>
                    <div class="legend-item"><span class="swatch checked-out"></span> Checked-out</div>
                    <div class="legend-item"><span class="swatch vacant"></span> Vacant</div>
                    <div class="legend-item"><span class="swatch closure"></span> Room Closure</div>
                </div>
            </div>
        `;
    },

    renderTodaySummaryView() {
        const todayStr = new Date().toISOString().split('T')[0];
        const grouped = {
            'reserved': [],
            'occupied': [],
            'vacant': [],
            'closure': []
        };

        this.state.roomTypes.forEach(rt => {
            rt.rooms.forEach(room => {
                const res = this.getReservationForRoomDate(room, todayStr);
                if (res) {
                    if (res.status === 'reserved') grouped['reserved'].push({ 'room': room, 'guest': res.guest });
                    else if (res.status === 'occupied') grouped['occupied'].push({ 'room': room, 'guest': res.guest });
                    else if (res.status === 'closure') grouped['closure'].push({ 'room': room, 'guest': 'Closed' });
                    else grouped['occupied'].push({ 'room': room, 'guest': res.guest }); // fallback
                } else {
                    grouped['vacant'].push({ 'room': room, 'guest': null });
                }
            });
        });

        const renderGroup = (title, items, colorClass) => `
            <div class="summary-group section-box" style="margin-bottom: 1.5rem;">
                <h3 style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 1rem;">
                    <span class="swatch ${colorClass}"></span> ${title} (${items.length})
                </h3>
                <div class="summary-items" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 1rem;">
                    ${items.length === 0 ? '<div class="text-muted" style="font-size: 0.9rem;">None</div>' : items.map(i => `
                        <div class="summary-item" style="padding: 1rem; border: 1px solid var(--border-color); border-radius: 8px; background: var(--bg-nav);">
                            <div style="font-weight: 600; color: var(--text-main);">${i.room}</div>
                            <div style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.25rem;">${i.guest || '--'}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;

        return `
            <div class="calendar-view" style="padding: 2rem; overflow-y: auto;">
                <div class="res-header" style="margin-bottom: 2rem; display: flex; justify-content: space-between; align-items: center;">
                    <h2>Today's Summary - ${new Date().toLocaleDateString('en-PH', { dateStyle: 'full' })}</h2>
                    <button class="secondary-btn back-to-calendar-btn"><i data-lucide="arrow-left"></i> Back to Calendar</button>
                </div>
                ${renderGroup('Reserved', grouped['reserved'], 'reserved')}
                ${renderGroup('Occupied', grouped['occupied'], 'occupied')}
                ${renderGroup('Vacant', grouped['vacant'], 'vacant')}
                ${renderGroup('Room Closure', grouped['closure'], 'closure')}
            </div>
        `;
    },

    renderReservationsView() {
        const user = this.state.user || {};
        const reservations = user.username === 'admin'
            ? this.state.reservations
            : this.state.reservations.filter(r => r.userId === user.id);

        const calcNights = (start, end) => {
            const s = new Date(start + 'T00:00:00');
            const e = new Date(end + 'T00:00:00');
            return Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)));
        };

        const getRate = (res) => {
            const rt = res.roomType || 'double';
            const rp = res.ratePlan || 'room-only';
            return (this.state.roomRates[rt] && this.state.roomRates[rt][rp]) || 2200;
        };

        const formatDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-PH', { day: 'numeric', month: 'short', year: 'numeric' });
        const formatPeso = (n) => '\u20b1' + n.toLocaleString('en-PH');

        // Use local date for accurate grouping
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const today = `${year}-${month}-${day}`;

        // Grouping logic (Strictly mutually exclusive tracking)
        // 1. Bookings / Checked-in: Active guests currently in house (status occupied/paid and end > today)
        // EXCLUDE those manually marked for check-out (checkout-pending)
        const checkedIn = reservations.filter(r =>
            (r.status === 'occupied' || r.status === 'checked-in' || r.status === 'paid') && r.end > today && r.status !== 'checkout-pending'
        );
        // 2. For Check Out: Active guests whose stay ends today OR manually marked for checkout
        const forCheckout = reservations.filter(r =>
            ((r.status === 'occupied' || r.status === 'checked-in' || r.status === 'paid') && r.end <= today) ||
            (r.status === 'checkout-pending')
        );
        // 3. Reservations List: Guests who haven't checked in yet (reserved/confirmed)
        const upcomingReservations = reservations.filter(r =>
            (r.status === 'reserved' || r.status === 'confirmed')
        );
        // 4. Past Stays: Guests who have already completed their check-out
        const pastRes = reservations.filter(r => r.status === 'checked-out' || r.status === 'closure');

        const row = (res) => {
            const nights = calcNights(res.start, res.end);
            const rate = res.customRate || getRate(res);
            const total = (nights * rate) + (nights * (res.extraBed || 0)) + (res.food ? res.food.price : 0);
            const statusClass = (res.status === 'occupied' || res.status === 'checked-in') ? 'badge-success' :
                (res.status === 'reserved' || res.status === 'confirmed') ? 'badge-warning' :
                    res.status === 'checked-out' ? 'badge-secondary' : 'badge-danger';

            return `<tr>
                <td>
                    <div class="guest-name-cell">
                        <input type="text" id="guest-name-${res.id}" value="${res.guest}" class="inline-edit-input" placeholder="Guest Name">
                        <button class="primary-btn btn-icon-sm" onclick="App.handleGuestSave(${res.id})" title="Save Changes">
                            <i data-lucide="save"></i>
                        </button>
                    </div>
                </td>
                <td>${res.room}</td>
                <td>${formatDate(res.start)} to <strong>${formatDate(res.end)}</strong></td>
                <td>${nights} night${nights !== 1 ? 's' : ''}</td>
                <td><strong>${formatPeso(total)}</strong></td>
                <td><span class="badge ${res.status}">${res.status.replace('-', ' ')}</span></td>
                <td>
                    <div class="res-actions">
                        ${res.status === 'checkout-pending' ? `
                            <button class="primary-btn sm btn-danger" onclick="App.handleResStatusAction('${res.id}', 'finalize-checkout')" style="width: 100%; white-space: nowrap;">
                                <i data-lucide="check-circle" class="inline-icon"></i> Confirm Check-out
                            </button>
                        ` : `
                            <select id="status-select-${res.id}" class="status-select sm" onchange="App.handleResStatusAction('${res.id}', this.value)">
                                <option value="">Update Status</option>
                                <option value="check-in" ${res.status === 'occupied' || res.status === 'checked-in' ? 'disabled' : ''}>Check-in</option>
                                <option value="check-out" ${res.status === 'checked-out' ? 'disabled' : ''}>Check-out</option>
                                <option value="extend">Extend Stay</option>
                                <option value="reserved" ${res.status === 'reserved' ? 'selected' : ''}>Reserved</option>
                                <option value="confirmed" ${res.status === 'confirmed' ? 'selected' : ''}>Confirmed</option>
                            </select>
                        `}
                    </div>
                </td>
            </tr>`;
        };

        const tableHead = `<thead>
            <tr>
                <th>Guest</th><th>Room</th><th>Stay Period</th>
                <th>Nights</th><th>Total Bill</th><th>Status</th><th>Actions</th>
            </tr></thead>`;

        return `
            <div class="reservations-view">
                <div class="res-header">
                    <h2>Guest Movements</h2>
                    <button class="primary-btn action" onclick="App.showNewReservationModal()">+ New Reservation</button>
                </div>

                <div class="res-section">
                    <h3 class="res-section-title"><i data-lucide="log-in" class="inline-icon text-success"></i> Bookings / Checked-in</h3>
                    ${checkedIn.length ? `
                    <div class="res-table-wrapper">
                        <table class="res-table">
                            ${tableHead}
                            <tbody>${checkedIn.map(row).join('')}</tbody>
                        </table>
                    </div>` : '<p class="res-empty">No guests currently checked in.</p>'}
                </div>

                <div class="res-section">
                    <h3 class="res-section-title"><i data-lucide="log-out" class="inline-icon text-danger"></i> For Check Out</h3>
                    ${forCheckout.length ? `
                    <div class="res-table-wrapper">
                        <table class="res-table">
                            ${tableHead}
                            <tbody>${forCheckout.map(row).join('')}</tbody>
                        </table>
                    </div>` : '<p class="res-empty">No checkouts scheduled for today.</p>'}
                </div>

                <div class="res-section">
                    <h3 class="res-section-title"><i data-lucide="calendar-days" class="inline-icon text-warning"></i> Reservations List</h3>
                    ${upcomingReservations.length ? `
                    <div class="res-table-wrapper">
                        <table class="res-table">
                            ${tableHead}
                            <tbody>${upcomingReservations.map(row).join('')}</tbody>
                        </table>
                    </div>` : '<p class="res-empty">No upcoming reservations.</p>'}
                </div>

                <div class="res-section">
                    <h3 class="res-section-title">Past Stays</h3>
                    ${pastRes.length ? `
                    <div class="res-table-wrapper">
                        <table class="res-table">
                            ${tableHead}
                            <tbody>${pastRes.map(row).join('')}</tbody>
                        </table>
                    </div>` : '<p class="res-empty">No past records.</p>'}
                </div>
            </div>
        `;
    },

    handleResStatusAction(id, action) {
        if (!action) return;
        const res = this.state.reservations.find(r => r.id == id);
        if (!res) return;

        if (action === 'check-in') {
            res.status = 'occupied';
            this.saveState();
            this.render();
            alert(`${res.guest} has been checked in.`);
        } else if (action === 'check-out') {
            res.status = 'checkout-pending';
            this.saveState();
            this.render();
            alert(`${res.guest} has been moved to "For Check Out" list.`);
        } else if (action === 'finalize-checkout') {
            res.status = 'checked-out';
            this.saveState();
            this.render();
        } else if (action === 'extend') {
            this.showExtensionModal(id);
            if (newDate && newDate > res.end) {
                res.end = newDate;
                // If they were reserved, mark as occupied now that they are effectively checked in/extending
                if (res.status === 'reserved' || res.status === 'confirmed') {
                    res.status = 'occupied';
                }
                const s = new Date(res.start + 'T00:00:00');
                const e = new Date(newDate + 'T00:00:00');
                const nights = Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)));
                const rate = res.customRate || (this.state.roomRates[res.roomType] && this.state.roomRates[res.roomType][res.ratePlan]) || 2200;
                res.totalBill = (nights * rate) + (nights * (res.extraBed || 0)) + (res.food ? res.food.price : 0);

                this.saveState();
                this.render();
                alert(`Stay extended to ${newDate}.`);
            } else if (newDate) {
                alert("New date must be after current check-out date.");
            }
        } else if (action === 'reserved' || action === 'confirmed') {
            res.status = action;
            this.saveState();
            this.render();
        }
    },

    showExtensionModal(id) {
        const res = this.state.reservations.find(r => r.id === id);
        if (!res) return;

        const modal = document.getElementById('summary-modal');
        const overlay = document.getElementById('modal-overlay');
        const modalContent = document.getElementById('summary-content');
        const modalTitle = modal.querySelector('h2');

        const content = `
            <div class="extension-modal-content">
                <div style="margin-bottom: 1.5rem;">
                    <p style="margin-bottom: 1rem;">Current Check-out: <strong>${res.end}</strong></p>
                    <label style="display: block; margin-bottom: 0.5rem; font-weight: 600;">Specify New Check-out Date:</label>
                    <input type="date" id="new-checkout-date" class="inline-edit-input" style="width: 100%; border: 1px solid var(--border-color); border-radius: 8px; padding: 0.8rem;" min="${res.end}" value="${res.end}">
                    <p class="text-muted" style="font-size: 0.825rem; margin-top: 0.75rem; line-height: 1.4;">
                        <i data-lucide="info" class="inline-icon"></i> 
                        The guest will be automatically moved to <strong>Bookings / Checked-in</strong> and their bill will be updated based on the new stay duration.
                    </p>
                </div>
                <div style="display: flex; justify-content: flex-end; gap: 12px; margin-top: 2rem; padding-top: 1.5rem; border-top: 1px solid var(--border-color);">
                    <button class="secondary-btn" onclick="App.closeSummaryModal()">Cancel</button>
                    <button class="primary-btn" onclick="App.confirmStayExtension(${id})">Confirm Extension</button>
                </div>
            </div>
        `;

        if (modalContent) {
            if (modalTitle) {
                modalTitle.style.display = 'flex';
                modalTitle.innerHTML = `<i data-lucide="calendar-plus" style="color: #3b82f6;"></i> Extend Stay: ${res.guest}`;
            }
            modalContent.innerHTML = content;
            modal.classList.remove('hidden');
            overlay.classList.remove('hidden');
            if (window.lucide) window.lucide.createIcons();
        }
    },

    confirmStayExtension(id) {
        const dateInput = document.getElementById('new-checkout-date');
        const newDate = dateInput ? dateInput.value : '';
        const res = this.state.reservations.find(r => r.id === id);

        if (!res || !newDate) return;

        if (newDate <= res.end) {
            alert("Please select a date after the current check-out date.");
            return;
        }

        res.end = newDate;
        res.status = 'occupied';

        const s = new Date(res.start + 'T00:00:00');
        const e = new Date(newDate + 'T00:00:00');
        const nights = Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)));
        const rate = res.customRate || (this.state.roomRates[res.roomType] && this.state.roomRates[res.roomType][res.ratePlan]) || 2200;
        res.totalBill = (nights * rate) + (nights * (res.extraBed || 0)) + (res.food ? res.food.price : 0);

        this.saveState();
        this.closeSummaryModal();
        this.render();
        alert(`Success! Stay for ${res.guest} has been extended to ${newDate}.`);
    },

    handleGuestSave(id) {
        const nameInput = document.getElementById(`guest-name-${id}`);
        const newName = nameInput ? nameInput.value.trim() : '';
        const res = this.state.reservations.find(r => r.id === id);

        if (!res || !newName) return;

        // Double check
        if (!confirm(`Are you sure you want to save changes for "${res.guest}"?`)) return;

        // Password prompt
        const password = prompt("Please enter your administrator password to confirm these changes:");
        if (password !== (this.state.user ? this.state.user.password : 'gftx35060')) {
            alert("Incorrect password. Changes were not saved.");
            return;
        }

        // Update name
        res.guest = newName;

        // Persist and Refresh
        this.saveState();
        this.render();
        alert(`Changes for ${newName} saved successfully.`);
    },

    generateDates(startDateStr, days) {
        const dates = [];
        let curr = new Date(startDateStr);
        for (let i = 0; i < days; i++) {
            dates.push({
                dateStr: curr.toISOString().split('T')[0],
                dayName: curr.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
                dayNum: String(curr.getDate()).padStart(2, '0'),
                monthName: curr.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
                isToday: curr.toISOString().split('T')[0] === new Date().toISOString().split('T')[0]
            });
            curr.setDate(curr.getDate() + 1);
        }
        return dates;
    },

    getReservationForRoomDate(room, dateStr) {
        // Data Isolation: Filter by current user (unless admin)
        const relevantReservations = this.state.user.username === 'admin'
            ? this.state.reservations
            : this.state.reservations.filter(r => r.userId === this.state.user.id);

        const res = relevantReservations.find(r => r.room === room && dateStr >= r.start && dateStr < r.end);
        if (res) {
            const start = new Date(res.start);
            const end = new Date(res.end);
            const duration = Math.round((end - start) / (1000 * 60 * 60 * 24));
            return {
                ...res,
                isStart: res.start === dateStr,
                duration: duration
            };
        }
        return null;
    },

    renderRoomsRatesView() {
        const roomTypeCards = this.state.roomTypes.map(rt => {
            const rates = (this.state.roomRates && this.state.roomRates[rt.id]) || {};
            const rateRows = this.state.ratePlans.map(rp => `
                <div class="rate-row-inline">
                    <span class="rate-label">${rp.name}</span>
                    <div class="rate-input-wrap">
                        <span class="peso-prefix">&#8369;</span>
                        <input type="number" class="rate-input"
                            value="${rates[rp.id] !== undefined ? rates[rp.id] : 2200}"
                            min="0" step="100"
                            data-rt="${rt.id}" data-rp="${rp.id}"
                            onchange="App.updateRate(this)">
                        <span class="rate-suffix">/ night</span>
                    </div>
                </div>`).join('');

            const roomPills = rt.rooms.map((room, i) => `
                <div class="room-pill">
                    <i data-lucide="bed-single"></i>
                    <span>${room}</span>
                    <button class="pill-del" onclick="App.deleteRoom('${rt.id}', ${i})" title="Remove">&times;</button>
                </div>`).join('');

            return `
            <div class="room-type-card" data-rt-id="${rt.id}">
                <div class="rtc-header">
                    <div class="rtc-title-group">
                        <i data-lucide="building-2"></i>
                        <div>
                            <h3 class="rtc-name">${rt.name}</h3>
                            <span class="rtc-count">${rt.rooms.length} room${rt.rooms.length !== 1 ? 's' : ''}</span>
                        </div>
                    </div>
                    <button class="icon-action-btn danger" onclick="App.deleteRoomType('${rt.id}')" title="Delete room type">
                        <i data-lucide="trash-2"></i>
                    </button>
                </div>
                <div class="rtc-section">
                    <h4 class="rtc-section-label"><i data-lucide="door-open"></i> Rooms</h4>
                    <div class="room-pills-grid">${roomPills || '<span class="no-rooms">No rooms added yet.</span>'}</div>
                    <div class="add-room-inline">
                        <input type="text" id="new-room-${rt.id}" placeholder="e.g. Room 14" class="inline-input">
                        <button class="secondary-btn sm" onclick="App.addRoom('${rt.id}')">
                            <i data-lucide="plus"></i> Add Room
                        </button>
                    </div>
                </div>
                <div class="rtc-section">
                    <h4 class="rtc-section-label"><i data-lucide="tag"></i> Pricing per Night</h4>
                    <div class="rates-grid">${rateRows}</div>
                </div>
            </div>`;
        }).join('');

        return `
            <div class="rooms-rates-view">
                <div class="rrv-header">
                    <div>
                        <h2>Rooms &amp; Rates</h2>
                        <p>Manage room types, individual rooms, and nightly pricing.</p>
                    </div>
                    <button class="primary-btn" onclick="App.showAddRoomTypeModal()">
                        <i data-lucide="plus"></i> Add Room Type
                    </button>
                </div>
                <div class="room-type-grid">
                    ${roomTypeCards || '<div class="no-data-msg">No room types yet. Click <strong>+ Add Room Type</strong> to get started.</div>'}
                </div>
            </div>
        `;
    },

    updateRate(input) {
        const rt = input.dataset.rt;
        const rp = input.dataset.rp;
        const val = parseInt(input.value) || 0;
        if (!this.state.roomRates[rt]) this.state.roomRates[rt] = {};
        this.state.roomRates[rt][rp] = val;
        localStorage.setItem('pms_room_rates', JSON.stringify(this.state.roomRates));
    },

    addRoom(rtId) {
        const input = document.getElementById('new-room-' + rtId);
        const roomName = (input && input.value.trim());
        if (!roomName) { alert('Please enter a room name.'); return; }
        const rt = this.state.roomTypes.find(r => r.id === rtId);
        if (!rt) return;
        if (rt.rooms.includes(roomName)) { alert('That room already exists in this type.'); return; }
        rt.rooms.push(roomName);
        this.saveState();
        this.render();
    },

    deleteRoom(rtId, index) {
        const rt = this.state.roomTypes.find(r => r.id === rtId);
        if (!rt) return;
        if (!confirm('Remove "' + rt.rooms[index] + '" from ' + rt.name + '?')) return;
        rt.rooms.splice(index, 1);
        this.saveState();
        this.render();
    },

    showAddRoomTypeModal() {
        const modal = document.getElementById('add-rt-modal');
        const overlay = document.getElementById('modal-overlay');
        if (modal) { modal.classList.remove('hidden'); overlay.classList.remove('hidden'); }
    },

    closeAddRoomTypeModal() {
        const modal = document.getElementById('add-rt-modal');
        const overlay = document.getElementById('modal-overlay');
        if (modal) {
            modal.classList.add('hidden');
            overlay.classList.add('hidden');
            // Clear inputs
            const nameInput = document.getElementById('new-rt-name');
            const idInput = document.getElementById('new-rt-id');
            if (nameInput) nameInput.value = '';
            if (idInput) idInput.value = '';
        }
    },

    addRoomType() {
        const name = document.getElementById('new-rt-name').value.trim();
        const id = document.getElementById('new-rt-id').value.trim().toLowerCase().replace(/\s+/g, '-');
        if (!name || !id) { alert('Please fill in both fields.'); return; }
        if (this.state.roomTypes.find(r => r.id === id)) { alert('A room type with that ID already exists.'); return; }
        this.state.roomTypes.push({ id, name, rooms: [] });
        if (!this.state.roomRates[id]) {
            this.state.roomRates[id] = { 'bb': 2800, 'room-only': 2200, 'summer': 2500, 'weekend': 3000 };
        }
        this.saveState();
        this.closeAddRoomTypeModal();
        this.render();
    },

    deleteRoomType(rtId) {
        const rt = this.state.roomTypes.find(r => r.id === rtId);
        if (!rt) return;
        if (!confirm('Delete room type "' + rt.name + '" and all its rooms?')) return;
        this.state.roomTypes = this.state.roomTypes.filter(r => r.id !== rtId);
        delete this.state.roomRates[rtId];
        this.saveState();
        this.render();
    },
    showNewReservationModal() {
        const modal = document.getElementById('reservation-modal');
        const overlay = document.getElementById('modal-overlay');
        const typeSelect = document.getElementById('res-room-type');

        // Populate room types
        typeSelect.innerHTML = '<option value="">Select Type</option>' +
            this.state.roomTypes.map(rt => `<option value="${rt.id}">${rt.name}</option>`).join('');

        if (modal) {
            modal.classList.remove('hidden');
            overlay.classList.remove('hidden');
            // Set default dates
            document.getElementById('res-checkin').value = this.state.selectedDate;
            const checkout = new Date(this.state.selectedDate + 'T00:00:00');
            checkout.setDate(checkout.getDate() + 1);
            document.getElementById('res-checkout').value = checkout.toISOString().split('T')[0];
            this.calculateResTotal();
        }
    },

    closeReservationModal() {
        const modal = document.getElementById('reservation-modal');
        const overlay = document.getElementById('modal-overlay');
        if (modal) {
            modal.classList.add('hidden');
            overlay.classList.add('hidden');
        }
    },

    handleResRoomTypeChange() {
        const rtId = document.getElementById('res-room-type').value;
        const roomSelect = document.getElementById('res-room');
        const rateInput = document.getElementById('res-rate');

        if (!rtId) {
            roomSelect.innerHTML = '<option value="">Select Room</option>';
            rateInput.value = 0;
            return;
        }

        const rt = this.state.roomTypes.find(r => r.id === rtId);
        if (rt) {
            roomSelect.innerHTML = rt.rooms.map(r => `<option value="${r}">${r}</option>`).join('');
            // Default rate (using 'room-only' or 'bb' as fallback)
            const rate = (this.state.roomRates[rtId] && (this.state.roomRates[rtId]['room-only'] || this.state.roomRates[rtId]['bb'])) || 2200;
            rateInput.value = rate;
        }
        this.calculateResTotal();
    },

    calculateResTotal() {
        const checkin = document.getElementById('res-checkin').value;
        const checkout = document.getElementById('res-checkout').value;
        const rate = parseFloat(document.getElementById('res-rate').value) || 0;
        const extra = parseFloat(document.getElementById('res-extra-bed').value) || 0;
        const food = parseFloat(document.getElementById('res-food-price').value) || 0;

        if (checkin && checkout) {
            const s = new Date(checkin + 'T00:00:00');
            const e = new Date(checkout + 'T00:00:00');
            const preview = document.getElementById('res-nights-count');
            const totalDisplay = document.getElementById('res-total-bill');

            if (e <= s) {
                if (preview) preview.textContent = "Check-out must be after check-in";
                if (totalDisplay) totalDisplay.textContent = "₱0";
                return;
            }
            const nights = Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)));
            const days = nights + 1;

            if (preview) preview.textContent = `${nights} night${nights > 1 ? 's' : ''}, ${days} day${days > 1 ? 's' : ''}`;

            const total = (nights * rate) + (nights * extra) + food;
            if (totalDisplay) totalDisplay.textContent = '₱' + total.toLocaleString();
        }
    },

    saveReservation() {
        const guest = document.getElementById('res-guest-name').value.trim();
        const rtId = document.getElementById('res-room-type').value;
        const room = document.getElementById('res-room').value;
        const start = document.getElementById('res-checkin').value;
        const end = document.getElementById('res-checkout').value;
        const status = document.getElementById('res-status').value;
        const rate = parseFloat(document.getElementById('res-rate').value) || 0;
        const extra = parseFloat(document.getElementById('res-extra-bed').value) || 0;
        const foodItem = document.getElementById('res-food-item').value.trim();
        const foodPrice = parseFloat(document.getElementById('res-food-price').value) || 0;

        if (!guest || !rtId || !room || !start || !end) {
            alert('Please fill in all required fields.');
            return;
        }

        const s = new Date(start + 'T00:00:00');
        const e = new Date(end + 'T00:00:00');
        if (e <= s) {
            alert('Check-out date must be after Check-in date.');
            return;
        }

        const nights = Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)));
        const total = (nights * rate) + (nights * extra) + foodPrice;

        const newRes = {
            id: Date.now(),
            userId: (this.state.user && this.state.user.id) ? this.state.user.id : 1, // Fallback to system admin if no user logged in
            guest,
            roomType: rtId,
            room,
            start,
            end,
            status,
            ratePlan: 'custom',
            customRate: rate,
            extraBed: extra,
            food: { item: foodItem, price: foodPrice },
            totalBill: total
        };

        this.state.reservations.push(newRes);
        this.saveState();
        this.closeReservationModal();
        this.render();
        this.showSummaryModal(newRes);
    },

    showSummaryModal(res) {
        const modal = document.getElementById('summary-modal');
        const overlay = document.getElementById('modal-overlay');
        const modalTitle = modal.querySelector('h2');
        if (modalTitle) {
            modalTitle.style.display = 'flex';
            modalTitle.innerHTML = `<i data-lucide="check-circle" style="color: #16a34a;"></i> Reservation Summary`;
        }
        const content = document.getElementById('summary-content');
        const rt = this.state.roomTypes.find(r => r.id === res.roomType);
        const nights = Math.max(1, Math.round((new Date(res.end + 'T00:00:00') - new Date(res.start + 'T00:00:00')) / (1000 * 60 * 60 * 24)));

        if (content) {
            content.innerHTML = `
                <div class="summary-details">
                    <div class="summary-row"><span class="summary-label">Guest Name</span><span class="summary-value">${res.guest}</span></div>
                    <div class="summary-row"><span class="summary-label">Room Type</span><span class="summary-value">${rt ? rt.name : res.roomType}</span></div>
                    <div class="summary-row"><span class="summary-label">Room</span><span class="summary-value">${res.room}</span></div>
                    <div class="summary-row"><span class="summary-label">Stay</span><span class="summary-value">${res.start} to ${res.end} (${nights} nights)</span></div>
                    <div class="summary-row"><span class="summary-label">Status</span><span class="summary-value" style="text-transform: capitalize;">${res.status}</span></div>
                    <div class="summary-row"><span class="summary-label">Room Charge</span><span class="summary-value">₱${(nights * (res.customRate || 0)).toLocaleString()}</span></div>
                    ${res.extraBed > 0 ? `<div class="summary-row"><span class="summary-label">Extra Bed</span><span class="summary-value">₱${(nights * res.extraBed).toLocaleString()}</span></div>` : ''}
                    ${res.food && res.food.price > 0 ? `<div class="summary-row"><span class="summary-label">Food (${res.food.item})</span><span class="summary-value">₱${res.food.price.toLocaleString()}</span></div>` : ''}
                    <div class="summary-row" style="margin-top: 1rem; padding-top: 1rem; border-top: 2px solid #f1f5f9;">
                        <span class="summary-label" style="font-size: 1.1rem; color: #0f172a; font-weight: 700;">Total Bill</span>
                        <span class="summary-value" style="font-size: 1.1rem; color: #2563eb; font-weight: 700;">₱${(res.totalBill || 0).toLocaleString()}</span>
                    </div>
                </div>
                <p style="font-size: 0.75rem; color: #64748b; margin-top: 1.5rem; text-align: center;">
                    Saved by ${this.state.user.username} on ${new Date().toLocaleString()}
                </p>
            `;
        }

        if (modal) {
            modal.classList.remove('hidden');
            overlay.classList.remove('hidden');
        }
    },

    closeSummaryModal() {
        const modal = document.getElementById('summary-modal');
        const overlay = document.getElementById('modal-overlay');
        if (modal) modal.classList.add('hidden');
        if (overlay) overlay.classList.add('hidden');
    },

    showReservationDetailModal(resId) {
        const res = this.state.reservations.find(r => r.id === resId);
        if (!res) return;

        const modal = document.getElementById('res-detail-modal');
        const overlay = document.getElementById('modal-overlay');
        const content = document.getElementById('res-detail-content');
        const rt = this.state.roomTypes.find(r => r.id === res.roomType);
        const nights = Math.max(1, Math.round((new Date(res.end + 'T00:00:00') - new Date(res.start + 'T00:00:00')) / (1000 * 60 * 60 * 24)));

        // Fallback for missing data in older reservations
        const rate = res.customRate || (this.state.roomRates[res.roomType] && (this.state.roomRates[res.roomType]['room-only'] || this.state.roomRates[res.roomType]['bb'])) || 2200;
        const extraBed = res.extraBed || 0;
        const foodPrice = (res.food && res.food.price) || 0;
        const foodItem = (res.food && res.food.item) || 'None';
        const total = res.totalBill || ((nights * rate) + (nights * extraBed) + foodPrice);

        if (content) {
            content.innerHTML = `
                <div class="detail-summary">
                    <div class="summary-group">
                        <label>Guest Information</label>
                        <div class="summary-row"><span class="label">Name</span><span class="value">${res.guest}</span></div>
                        <div class="summary-row"><span class="label">Status</span><span class="badge ${res.status}">${(res.status || 'reserved').replace('-', ' ')}</span></div>
                    </div>
                    
                    <div class="summary-group">
                        <label>Stay Details</label>
                        <div class="summary-row"><span class="label">Room</span><span class="value">${res.room} (${rt ? rt.name : res.roomType})</span></div>
                        <div class="summary-row"><span class="label">Check-in</span><span class="value">${res.start}</span></div>
                        <div class="summary-row"><span class="label">Check-out</span><span class="value">${res.end}</span></div>
                        <div class="summary-row"><span class="label">Duration</span><span class="value">${nights} night${nights > 1 ? 's' : ''}</span></div>
                    </div>

                    <div class="summary-group">
                        <label>Charges & Billing</label>
                        <div class="summary-row"><span class="label">Room Rate</span><span class="value">₱${rate.toLocaleString()} / night</span></div>
                        ${extraBed > 0 ? `<div class="summary-row"><span class="label">Extra Bed</span><span class="value">₱${extraBed.toLocaleString()} / night</span></div>` : ''}
                        ${foodPrice > 0 ? `<div class="summary-row"><span class="label">Food & Beverage</span><span class="value">₱${foodPrice.toLocaleString()} (${foodItem})</span></div>` : ''}
                        <div class="total-row">
                            <span class="label">Total Bill</span>
                            <span class="value">₱${total.toLocaleString()}</span>
                        </div>
                    </div>
                </div>
            `;
        }

        if (modal) {
            modal.classList.remove('hidden');
            overlay.classList.remove('hidden');
            if (window.lucide) window.lucide.createIcons();
        }
    },

    closeResDetailModal() {
        const modal = document.getElementById('res-detail-modal');
        const overlay = document.getElementById('modal-overlay');
        if (modal) {
            modal.classList.add('hidden');
            overlay.classList.add('hidden');
        }
    },

    renderFBMenuView() {
        const categories = ['Food & Beverages', 'Services'];

        const categorySections = categories.map(cat => {
            const items = this.state.fbMenu.filter(i => (i.category || 'Food & Beverages') === cat).map(item => `
                <tr>
                    <td>${item.name}</td>
                    <td>₱${item.price.toLocaleString()}</td>
                    <td>
                        <div style="display: flex; gap: 0.5rem;">
                            <button class="icon-action-btn" onclick="App.showEditFBItemModal(${item.id})" title="Edit">
                                <i data-lucide="edit-3" style="width: 16px; height: 16px;"></i>
                            </button>
                            <button class="icon-action-btn danger" onclick="App.deleteFBItem(${item.id})" title="Delete">
                                <i data-lucide="trash-2" style="width: 16px; height: 16px;"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `).join('');

            return `
                <div class="res-section" style="margin-bottom: 2rem;">
                    <div class="res-section-title" style="display: flex; justify-content: space-between; align-items: center;">
                        <span><i data-lucide="${cat === 'Services' ? 'concierge-bell' : 'coffee'}"></i> ${cat}</span>
                    </div>
                    <div class="res-table-wrapper">
                        <table class="res-table">
                            <thead>
                                <tr>
                                    <th>Item/Service Name</th>
                                    <th>Price</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${items || '<tr><td colspan="3" class="res-empty">No offerings yet in this category.</td></tr>'}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        }).join('');

        return `
            <div class="fb-menu-view">
                <div class="rrv-header">
                    <div>
                        <h2><i data-lucide="coffee"></i> Amenities & Services</h2>
                        <p>Manage food, beverages, and guest services.</p>
                    </div>
                    <button class="primary-btn" onclick="App.showAddFBItemModal()">
                        <i data-lucide="plus"></i> Add New Offering
                    </button>
                </div>
                
                <div class="list-container">
                    ${categorySections}
                </div>
            </div>
        `;
    },

    showAddFBItemModal() {
        const modal = document.getElementById('fb-item-modal');
        const overlay = document.getElementById('modal-overlay');
        document.getElementById('fb-modal-title').textContent = 'Add New Offering';
        document.getElementById('fb-item-id').value = '';
        document.getElementById('fb-item-name').value = '';
        document.getElementById('fb-item-category').value = 'Food & Beverages';
        document.getElementById('fb-item-price').value = '';

        if (modal) {
            modal.classList.remove('hidden');
            overlay.classList.remove('hidden');
        }
    },

    showEditFBItemModal(id) {
        const item = this.state.fbMenu.find(i => i.id === id);
        if (!item) return;

        const modal = document.getElementById('fb-item-modal');
        const overlay = document.getElementById('modal-overlay');
        document.getElementById('fb-modal-title').textContent = 'Edit Offering';
        document.getElementById('fb-item-id').value = item.id;
        document.getElementById('fb-item-name').value = item.name;
        document.getElementById('fb-item-category').value = item.category || 'Food & Beverages';
        document.getElementById('fb-item-price').value = item.price;

        if (modal) {
            modal.classList.remove('hidden');
            overlay.classList.remove('hidden');
        }
    },

    closeFBItemModal() {
        const modal = document.getElementById('fb-item-modal');
        const overlay = document.getElementById('modal-overlay');
        if (modal) {
            modal.classList.add('hidden');
            overlay.classList.add('hidden');
        }
    },

    saveFBItem() {
        const id = document.getElementById('fb-item-id').value;
        const name = document.getElementById('fb-item-name').value.trim();
        const category = document.getElementById('fb-item-category').value;
        const price = parseFloat(document.getElementById('fb-item-price').value) || 0;

        if (!name) {
            alert('Please enter a name.');
            return;
        }

        if (id) {
            // Edit
            const index = this.state.fbMenu.findIndex(i => i.id == id);
            if (index !== -1) {
                this.state.fbMenu[index] = { id: parseInt(id), name, category, price };
            }
        } else {
            // New
            this.state.fbMenu.push({
                id: Date.now(),
                name,
                category,
                price
            });
        }

        this.saveState();
        this.closeFBItemModal();
        this.render();
    },

    deleteFBItem(id) {
        const item = this.state.fbMenu.find(i => i.id === id);
        if (!item) return;
        if (!confirm(`Are you sure you want to delete "${item.name}"?`)) return;

        this.state.fbMenu = this.state.fbMenu.filter(i => i.id !== id);
        this.saveState();
        this.render();
    },

    // --- Billing View ---
    renderBillingView() {
        const activeTab = this.state.billingTab || 'bills';

        const calcNights = (start, end) => {
            const s = new Date(start + 'T00:00:00');
            const e = new Date(end + 'T00:00:00');
            return Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)));
        };
        const getRate = (res) => {
            const rt = res.roomType || 'double';
            const rp = res.ratePlan || 'room-only';
            return (this.state.roomRates[rt] && this.state.roomRates[rt][rp]) || 2200;
        };
        const formatDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-PH', { day: 'numeric', month: 'short', year: 'numeric' });
        const peso = (n) => '₱' + Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });

        const calcBill = (res) => {
            const nights = calcNights(res.start, res.end);
            const rate = res.customRate || getRate(res);
            const roomCharge = nights * rate;
            const extraBedCharge = nights * (res.extraBed || 0);
            const fbCharge = res.food ? (res.food.price || 0) : (res.foodPrice || 0);
            const total = roomCharge + extraBedCharge + fbCharge;
            return { nights, rate, roomCharge, extraBedCharge, fbCharge, total };
        };

        // All reservations for Total Bills tab
        const allRes = this.state.reservations;

        // Only paid/checked-out for Receipts tab
        const paidRes = this.state.reservations.filter(r =>
            r.status === 'paid' || r.status === 'checked-out'
        );

        const statusBadge = (s) => {
            const map = {
                'occupied': 'success', 'checked-in': 'success', 'paid': 'paid',
                'reserved': 'reserved', 'confirmed': 'confirmed',
                'checked-out': 'secondary', 'checkout-pending': 'warning', 'closure': 'danger'
            };
            return `<span class="badge ${map[s] || 'secondary'}">${s.replace(/-/g, ' ')}</span>`;
        };

        const billsTab = `
            <div class="billing-table-wrap">
                <table class="res-table billing-table">
                    <thead>
                        <tr>
                            <th>Guest</th>
                            <th>Room</th>
                            <th>Dates</th>
                            <th>Nights</th>
                            <th>Rate/Night</th>
                            <th>Extra Bed</th>
                            <th>F&amp;B</th>
                            <th class="bill-total-col">Grand Total</th>
                            <th>Status</th>
                            <th>Receipt</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${allRes.length === 0 ? `<tr><td colspan="10" class="res-empty">No reservations found.</td></tr>` :
                allRes.map(res => {
                    const b = calcBill(res);
                    return `<tr>
                                    <td><strong>${res.guest}</strong></td>
                                    <td>${res.room}</td>
                                    <td style="white-space:nowrap;">${formatDate(res.start)}<br><small>to ${formatDate(res.end)}</small></td>
                                    <td class="text-center">${b.nights}</td>
                                    <td>${peso(b.rate)}</td>
                                    <td>${b.extraBedCharge > 0 ? peso(b.extraBedCharge) : '<span class="text-muted">—</span>'}</td>
                                    <td>${b.fbCharge > 0 ? peso(b.fbCharge) : '<span class="text-muted">—</span>'}</td>
                                    <td class="bill-total-col"><strong>${peso(b.total)}</strong></td>
                                    <td>${statusBadge(res.status)}</td>
                                    <td><button class="primary-btn sm" onclick="App.showBillingReceipt(${res.id})"><i data-lucide="printer" style="width:13px;height:13px;"></i> Receipt</button></td>
                                </tr>`;
                }).join('')
            }
                    </tbody>
                </table>
            </div>`;

        const receiptsTab = `
            <div class="billing-table-wrap">
                ${paidRes.length === 0 ? '<p class="res-empty">No paid or checked-out guests yet.</p>' : `
                <table class="res-table billing-table">
                    <thead>
                        <tr>
                            <th>Guest</th>
                            <th>Room</th>
                            <th>Stay Period</th>
                            <th>Nights</th>
                            <th>Grand Total</th>
                            <th>Status</th>
                            <th>Receipt</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${paidRes.map(res => {
            const b = calcBill(res);
            return `<tr>
                                <td><strong>${res.guest}</strong></td>
                                <td>${res.room}</td>
                                <td style="white-space:nowrap;">${formatDate(res.start)} → ${formatDate(res.end)}</td>
                                <td class="text-center">${b.nights}</td>
                                <td><strong class="text-success">${peso(b.total)}</strong></td>
                                <td>${statusBadge(res.status)}</td>
                                <td><button class="primary-btn sm" onclick="App.showBillingReceipt(${res.id})"><i data-lucide="printer" style="width:13px;height:13px;"></i> Print Receipt</button></td>
                            </tr>`;
        }).join('')}
                    </tbody>
                </table>`}
            </div>`;

        return `
            <div class="billing-view">
                <div class="res-header">
                    <h2><i data-lucide="receipt"></i> Billing</h2>
                    <button class="secondary-btn" onclick="App.handleQuickNewReservation()">
                        <i data-lucide="plus"></i> New Reservation
                    </button>
                </div>

                <div class="billing-summary-cards">
                    <div class="billing-stat-card">
                        <div class="bsc-icon" style="background:rgba(59,130,246,0.12);color:#3b82f6;"><i data-lucide="file-text"></i></div>
                        <div class="bsc-body">
                            <div class="bsc-value">${allRes.length}</div>
                            <div class="bsc-label">Total Reservations</div>
                        </div>
                    </div>
                    <div class="billing-stat-card">
                        <div class="bsc-icon" style="background:rgba(22,163,74,0.12);color:#16a34a;"><i data-lucide="banknote"></i></div>
                        <div class="bsc-body">
                            <div class="bsc-value">₱${allRes.reduce((s, r) => s + calcBill(r).total, 0).toLocaleString()}</div>
                            <div class="bsc-label">Total Revenue (All Reservations)</div>
                        </div>
                    </div>
                    <div class="billing-stat-card">
                        <div class="bsc-icon" style="background:rgba(234,179,8,0.12);color:#ca8a04;"><i data-lucide="check-circle"></i></div>
                        <div class="bsc-body">
                            <div class="bsc-value">${paidRes.length}</div>
                            <div class="bsc-label">Paid / Checked-out</div>
                        </div>
                    </div>
                    <div class="billing-stat-card">
                        <div class="bsc-icon" style="background:rgba(139,92,246,0.12);color:#7c3aed;"><i data-lucide="coins"></i></div>
                        <div class="bsc-body">
                            <div class="bsc-value">₱${paidRes.reduce((s, r) => s + calcBill(r).total, 0).toLocaleString()}</div>
                            <div class="bsc-label">Confirmed Received</div>
                        </div>
                    </div>
                </div>

                <div class="billing-tabs">
                    <button class="billing-tab-btn ${activeTab === 'bills' ? 'active' : ''}"
                        onclick="App.state.billingTab='bills'; App.render();">
                        <i data-lucide="list"></i> Total Bills
                    </button>
                    <button class="billing-tab-btn ${activeTab === 'receipts' ? 'active' : ''}"
                        onclick="App.state.billingTab='receipts'; App.render();">
                        <i data-lucide="printer"></i> Payment Receipts
                    </button>
                </div>

                ${activeTab === 'bills' ? billsTab : receiptsTab}
            </div>`;
    },

    showBillingReceipt(resId) {
        const res = this.state.reservations.find(r => r.id == resId);
        if (!res) return;

        const calcNights = (start, end) => {
            const s = new Date(start + 'T00:00:00');
            const e = new Date(end + 'T00:00:00');
            return Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)));
        };
        const nights = calcNights(res.start, res.end);
        const rate = res.customRate || (this.state.roomRates[res.roomType] && this.state.roomRates[res.roomType][res.ratePlan]) || 2200;
        const roomCharge = nights * rate;
        const extraBedCharge = nights * (res.extraBed || 0);
        const fbCharge = res.food ? (res.food.price || 0) : (res.foodPrice || 0);
        const fbLabel = res.food ? res.food.name : (res.foodItem || 'Food & Beverages');
        const grandTotal = roomCharge + extraBedCharge + fbCharge;

        const formatDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-PH', { day: 'numeric', month: 'short', year: 'numeric' });
        const peso = (n) => '₱' + Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });

        const property = this.state.branding.property || 'HotelPrime Stay';
        const printDate = new Date().toLocaleDateString('en-PH', { dateStyle: 'full' });

        const content = `
            <div class="receipt-printout" id="receipt-printout-inner">
                <div class="receipt-header">
                    <div class="receipt-logo"><i data-lucide="building"></i></div>
                    <h2>${property}</h2>
                    <p class="receipt-sub">Official Guest Receipt</p>
                    <p class="receipt-sub" style="font-size:0.8rem; color: var(--text-muted);">Printed: ${printDate}</p>
                </div>
                <div class="receipt-divider"></div>
                <div class="receipt-guest-info">
                    <div class="rgi-row"><span>Guest Name</span><strong>${res.guest}</strong></div>
                    <div class="rgi-row"><span>Room</span><strong>${res.room} (${(res.roomType || '').replace(/-/g, ' ')})</strong></div>
                    <div class="rgi-row"><span>Rate Plan</span><strong>${res.ratePlan || 'room-only'}</strong></div>
                    <div class="rgi-row"><span>Check-in</span><strong>${formatDate(res.start)}</strong></div>
                    <div class="rgi-row"><span>Check-out</span><strong>${formatDate(res.end)}</strong></div>
                    <div class="rgi-row"><span>Duration</span><strong>${nights} night${nights !== 1 ? 's' : ''}</strong></div>
                </div>
                <div class="receipt-divider"></div>
                <div class="receipt-charges">
                    <h4>Charge Breakdown</h4>
                    <div class="rc-row">
                        <span>Room Rate (${peso(rate)} × ${nights} night${nights !== 1 ? 's' : ''})</span>
                        <strong>${peso(roomCharge)}</strong>
                    </div>
                    ${extraBedCharge > 0 ? `
                    <div class="rc-row">
                        <span>Extra Bed (${peso(res.extraBed || 0)} × ${nights} night${nights !== 1 ? 's' : ''})</span>
                        <strong>${peso(extraBedCharge)}</strong>
                    </div>` : ''}
                    ${fbCharge > 0 ? `
                    <div class="rc-row">
                        <span>Food &amp; Beverages${fbLabel ? ' — ' + fbLabel : ''}</span>
                        <strong>${peso(fbCharge)}</strong>
                    </div>` : ''}
                </div>
                <div class="receipt-divider"></div>
                <div class="receipt-total-row">
                    <span>GRAND TOTAL</span>
                    <strong class="receipt-grand-total">${peso(grandTotal)}</strong>
                </div>
                <div class="receipt-divider"></div>
                <div class="receipt-footer">
                    <p>Status: <span class="badge ${res.status === 'paid' || res.status === 'checked-out' ? 'success' : 'warning'}">${res.status.replace(/-/g, ' ')}</span></p>
                    <p style="font-size:0.8rem; color:var(--text-muted); margin-top:1rem;">Thank you for staying with us. We hope to welcome you again soon.</p>
                    <div class="receipt-sig">
                        <div class="sig-line"></div>
                        <p>Authorized Signature</p>
                    </div>
                </div>
            </div>`;

        const modal = document.getElementById('summary-modal');
        const overlay = document.getElementById('modal-overlay');
        const modalContent = document.getElementById('summary-content');
        const modalFooter = modal.querySelector('.modal-footer');
        const modalTitle = modal.querySelector('h2');

        if (modalTitle) {
            modalTitle.innerHTML = `<i data-lucide="receipt" style="color:#3b82f6;"></i> Guest Receipt — ${res.guest}`;
        }
        if (modalContent) {
            modalContent.innerHTML = content;
        }
        if (modalFooter) {
            const isUnpaid = ['occupied', 'checked-in', 'checkout-pending'].includes(res.status);

            modalFooter.innerHTML = `
                <button class="secondary-btn" onclick="App.closeSummaryModal()">Close</button>
                ${isUnpaid ? `<button class="primary-btn" style="background:#16a34a;" onclick="App.processPayment(${res.id})"><i data-lucide="check-circle"></i> Mark as Paid & Checkout</button>` : ''}
                <button class="primary-btn" onclick="window.print()"><i data-lucide="printer"></i> Print Receipt</button>`;
        }
        modal.classList.remove('hidden');
        overlay.classList.remove('hidden');
        if (window.lucide) window.lucide.createIcons();
    },

    processPayment(resId) {
        const resIndex = this.state.reservations.findIndex(r => r.id == resId);
        if (resIndex === -1) return;

        // Update status to checked-out 
        // This automatically moves them to Past Stays and finalizes their Revenue in Reports
        this.state.reservations[resIndex].status = 'checked-out';

        this.saveState();
        this.closeSummaryModal();

        // Re-render the current view to reflect changes
        this.render();
    },

    saveState() {
        localStorage.setItem('pms_reservations', JSON.stringify(this.state.reservations));
        localStorage.setItem('pms_users', JSON.stringify(this.state.users));
        localStorage.setItem('pms_user', JSON.stringify(this.state.user));
        localStorage.setItem('pms_room_types', JSON.stringify(this.state.roomTypes));
        localStorage.setItem('pms_room_rates', JSON.stringify(this.state.roomRates));
        localStorage.setItem('pms_fb_menu', JSON.stringify(this.state.fbMenu));
        localStorage.setItem('pms_theme', this.state.theme);
        localStorage.setItem('pms_expenses', JSON.stringify(this.state.expenses));
        localStorage.setItem('pms_language', this.state.language);
        localStorage.setItem('pms_branding', JSON.stringify(this.state.branding));
    },

    setTheme(theme) {
        this.state.theme = theme;
        // Remove all theme classes and add the new one
        document.body.classList.remove('theme-dark', 'theme-gray', 'theme-colorful', 'theme-white', 'dark-theme');
        document.body.classList.add(`theme-${theme}`);
        this.saveState();

        // Update active state in UI
        const options = document.querySelectorAll('.theme-option');
        options.forEach(opt => {
            if (opt.dataset.theme === theme) {
                opt.classList.add('active');
            } else {
                opt.classList.remove('active');
            }
        });
    },

    checkAuth() {
        if (!this.state.user) {
            this.appContainer.classList.add('hidden');
            this.authPage.classList.remove('hidden');
            this.showAuthSection('login');
        } else {
            this.appContainer.classList.remove('hidden');
            this.authPage.classList.add('hidden');
            const userDisplay = document.querySelector('.user-name');
            if (userDisplay) userDisplay.textContent = this.state.user.username;
        }
    },

    showAuthSection(section) {
        this.loginSection.classList.add('hidden');
        this.signupSection.classList.add('hidden');
        this.forgotSection.classList.add('hidden');

        if (section === 'login') this.loginSection.classList.remove('hidden');
        if (section === 'signup') this.signupSection.classList.remove('hidden');
        if (section === 'forgot') this.forgotSection.classList.remove('hidden');
    },

    toggleProfileModal() {
        if (!this.state.user) return;
        this.overlay.classList.toggle('hidden');
        this.profileModal.classList.toggle('hidden');
        const userInp = document.getElementById('profile-username');
        if (userInp) userInp.value = this.state.user.username;

        // Refresh active theme UI
        this.setTheme(this.state.theme);
    },

    closeModals() {
        this.overlay.classList.add('hidden');
        this.profileModal.classList.add('hidden');
    },

    handleLogin(e) {
        e.preventDefault();
        const user = document.getElementById('login-username').value.trim();
        const pass = document.getElementById('login-password').value;
        const found = this.state.users.find(u => u.username === user && u.password === pass);
        if (found) {
            this.state.user = { id: found.id, username: found.username, role: found.role };
            this.saveState();
            this.checkAuth(); // Show app, hide auth page
            this.render();
        } else {
            alert('Invalid credentials. Please check your username and password.');
        }
    },

    handleSignUp(e) {
        e.preventDefault();
        const user = document.getElementById('signup-username').value.trim();
        const pass = document.getElementById('signup-password').value;

        if (!user || !pass) {
            alert('Please fill in all fields.');
            return;
        }

        if (this.state.users.find(u => u.username === user)) {
            alert('Username already exists');
            return;
        }

        const newUser = {
            id: Date.now(),
            username: user,
            password: pass,
            role: 'User'
        };

        this.state.users.push(newUser);
        this.state.user = { id: newUser.id, username: newUser.username, role: newUser.role };
        this.saveState();
        this.checkAuth(); // Show app, hide auth page
        this.render();
        alert('Account created successfully! Welcome to HotelPrime.');
    },

    logout() {
        this.state.user = null;
        this.saveState();
        location.reload();
    },

    saveProfile() {
        const newPass = document.getElementById('profile-new-password').value;
        if (newPass) {
            const userIdx = this.state.users.findIndex(u => u.id === this.state.user.id);
            if (userIdx !== -1) {
                this.state.users[userIdx].password = newPass;
                this.saveState();
                alert('Password updated');
            }
        }
        // Always close modal and save theme (theme is already saved by setTheme, but saveProfile acts as a "confirm")
        this.closeModals();
    },

    deleteUser() {
        if (confirm('Are you sure you want to delete your account? This will log you out.')) {
            this.state.users = this.state.users.filter(u => u.id !== this.state.user.id);
            this.logout();
        }
    },

    renderGuests() {
        const guestsMap = new Map();

        // Group reservations by guest name (assuming name is unique enough for this demo)
        this.state.reservations.forEach(res => {
            if (!guestsMap.has(res.guest)) {
                guestsMap.set(res.guest, []);
            }
            guestsMap.get(res.guest).push(res);
        });

        const guestList = Array.from(guestsMap.entries()).map(([name, history]) => {
            const lastStay = history.sort((a, b) => new Date(b.start) - new Date(a.start))[0];
            const totalSpent = history.reduce((sum, r) => sum + (r.totalBill || 0), 0);

            return `
                <tr>
                    <td>
                        <div class="item-main">
                            <div class="item-avatar"><i data-lucide="user"></i></div>
                            <div class="item-info">
                                <strong>${name}</strong>
                                <p>${history.length} booking${history.length > 1 ? 's' : ''}</p>
                            </div>
                        </div>
                    </td>
                    <td>${lastStay.start}</td>
                    <td>₱${totalSpent.toLocaleString()}</td>
                    <td>
                        <button class="secondary-btn btn-sm" onclick="App.showGuestHistory('${name.replace(/'/g, "\\'")}')">
                            <i data-lucide="history"></i> History
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

        return `
            <div class="guests-view p-8">
                <div class="view-header" style="margin-bottom: 2rem;">
                    <h1><i data-lucide="users"></i> Guest Manager</h1>
                    <p class="text-muted">Review guest loyalty, stay history, and total spending.</p>
                </div>

                <div class="res-section">
                    <div class="res-table-wrapper">
                        <table class="res-table">
                            <thead>
                                <tr>
                                    <th>Guest Details</th>
                                    <th>Last Stay</th>
                                    <th>Total Revenue</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${guestList || '<tr><td colspan="4" class="res-empty">No guest records found.</td></tr>'}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    },

    showGuestHistory(guestName) {
        const history = this.state.reservations
            .filter(r => r.guest === guestName)
            .sort((a, b) => new Date(b.start) - new Date(a.start));

        const content = `
            <div class="guest-history-modal">
                <div style="margin-bottom: 1.5rem; padding-bottom: 1rem; border-bottom: 1px solid #eee;">
                    <h3 style="margin: 0;">${guestName}</h3>
                    <p class="text-muted" style="margin: 0.25rem 0 0 0;">Complete stay history</p>
                </div>
                <div class="history-timeline">
                    ${history.map(res => `
                        <div class="history-item" style="padding: 1rem; border-left: 3px solid #2563eb; background: #f8fafc; margin-bottom: 1rem; border-radius: 0 8px 8px 0;">
                            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                                <div>
                                    <strong style="display: block;">${res.room}</strong>
                                    <span style="font-size: 0.85rem; color: #64748b;">${res.start} to ${res.end}</span>
                                </div>
                                <span class="badge ${res.status}">${res.status}</span>
                            </div>
                            <div style="margin-top: 0.5rem; font-weight: 600; color: #0f172a;">
                                ₱${(res.totalBill || 0).toLocaleString()}
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;

        // We can reuse the summary modal for this for now, or use a generic one if exists
        const modal = document.getElementById('summary-modal');
        const overlay = document.getElementById('modal-overlay');
        const modalContent = document.getElementById('summary-content');
        const modalTitle = modal.querySelector('h2');

        if (modalContent) {
            modalTitle.innerHTML = `<i data-lucide="history"></i> Guest History`;
            modalContent.innerHTML = content;
            modal.classList.remove('hidden');
            overlay.classList.remove('hidden');
            if (window.lucide) window.lucide.createIcons();
        }
    },

    // --- Reports View ---
    renderReportsView() {
        const today = new Date().toISOString().split('T')[0];

        // Calculate total cumulative revenue from all meaningful statuses
        const validRevenueStatuses = ['occupied', 'checked-in', 'paid', 'checked-out', 'checkout-pending'];
        const totalRevenue = this.state.reservations
            .filter(r => validRevenueStatuses.includes(r.status))
            .reduce((sum, r) => {
                const nights = this.getNights(r.start, r.end) || 1;
                const rate = r.customRate || (this.state.roomRates[r.roomType] && this.state.roomRates[r.roomType][r.ratePlan]) || 2200;
                const total = (nights * rate) + (nights * (r.extraBed || 0)) + (r.foodPrice || 0);
                return sum + total;
            }, 0);

        const totalExpenses = this.state.expenses.reduce((sum, e) => sum + (parseFloat(e.total) || 0), 0);
        const profitLoss = totalRevenue - totalExpenses;

        // Room Occupancy Statistics
        const occupiedToday = this.state.reservations.filter(r => today >= r.start && today <= r.end && r.status === 'occupied');
        const occupancyStats = this.state.roomTypes.map(rt => {
            const rtOccupied = occupiedToday.filter(r => r.roomType === rt.id).length;
            const rtTotal = rt.rooms.length;
            const percent = rtTotal > 0 ? Math.round((rtOccupied / rtTotal) * 100) : 0;
            return { name: rt.name, occupied: rtOccupied, total: rtTotal, percent };
        });

        return `
            <div class="reports-view p-8">
                <div class="view-header" style="margin-bottom: 2rem;">
                    <h1><i data-lucide="bar-chart-2"></i> Financial Reports</h1>
                    <p class="text-muted">Overview of revenue, expenses, and occupancy performance.</p>
                </div>

                <div class="metrics-grid" style="margin-bottom: 2rem;">
                    <div class="metric-card">
                        <div class="metric-label">Total Cumulative Revenue</div>
                        <div class="metric-value">₱${totalRevenue.toLocaleString()}</div>
                    </div>
                    <div class="metric-card">
                        <div class="metric-label">Total Cumulative Expenses</div>
                        <div class="metric-value">₱${totalExpenses.toLocaleString()}</div>
                    </div>
                    <div class="metric-card">
                        <div class="metric-label">Net Income (Profit/Loss)</div>
                        <div class="metric-value ${profitLoss >= 0 ? 'text-success' : 'text-danger'}">₱${profitLoss.toLocaleString()}</div>
                    </div>
                </div>

                <div class="dashboard-sections" style="margin-bottom: 2rem;">
                    <div class="section-box" style="flex: 1;">
                        <h3><i data-lucide="pie-chart"></i> Room Occupancy (Today)</h3>
                        <div style="margin-top: 1.5rem; display: flex; flex-direction: column; gap: 1.25rem;">
                            ${occupancyStats.map(stat => `
                                <div>
                                    <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem; font-size: 0.9rem;">
                                        <span><strong>${stat.name}</strong> (${stat.occupied}/${stat.total})</span>
                                        <span>${stat.percent}%</span>
                                    </div>
                                    <div style="height: 8px; background: #f1f5f9; border-radius: 4px; overflow: hidden;">
                                        <div style="width: ${stat.percent}%; height: 100%; background: #2563eb; border-radius: 4px;"></div>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                    <div class="section-box" style="flex: 1;">
                        <h3>Revenue Breakdown</h3>
                        <div class="list-container" style="margin-top: 1rem;">
                        <div class="list-item">
                            <span>Room Payments</span>
                            <strong>₱${this.state.reservations.filter(r => validRevenueStatuses.includes(r.status)).reduce((s, r) => s + ((r.customRate || (this.state.roomRates[r.roomType] && this.state.roomRates[r.roomType][r.ratePlan]) || 2200) * this.getNights(r.start, r.end)), 0).toLocaleString()}</strong>
                        </div>
                        <div class="list-item">
                            <span>Extra Bed Payments</span>
                            <strong>₱${this.state.reservations.filter(r => validRevenueStatuses.includes(r.status)).reduce((s, r) => s + ((r.extraBed || 0) * this.getNights(r.start, r.end)), 0).toLocaleString()}</strong>
                        </div>
                        <div class="list-item">
                            <span>Food & Beverages</span>
                            <strong>₱${this.state.reservations.filter(r => validRevenueStatuses.includes(r.status)).reduce((s, r) => s + (r.foodPrice || 0), 0).toLocaleString()}</strong>
                        </div>
                        </div>
                    </div>
                </div>

                <div class="dashboard-sections">
                    <!-- Daily Expenses Section -->
                    <div class="section-box" style="width: 100%;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
                            <h3>Daily Expenses</h3>
                            <button class="primary-btn btn-sm" onclick="App.showAddExpenseModal()">+ Add Expense</button>
                        </div>
                        <div class="res-table-wrapper">
                            <table class="res-table">
                                <thead>
                                    <tr>
                                        <th>Date</th>
                                        <th>Item</th>
                                        <th>Qty</th>
                                        <th>Total (₱)</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${this.state.expenses.map(exp => `
                                        <tr>
                                            <td>${exp.date || today}</td>
                                            <td><strong>${exp.name}</strong><br><small class="text-muted">${exp.desc || ''}</small></td>
                                            <td>${exp.qty}</td>
                                            <td>₱${parseFloat(exp.total).toLocaleString()}</td>
                                            <td>
                                                <button class="icon-btn sm" onclick="App.deleteExpense('${exp.id}')"><i data-lucide="trash-2"></i></button>
                                            </td>
                                        </tr>
                                    `).join('') || '<tr><td colspan="5" class="text-center p-4">No expenses recorded.</td></tr>'}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    // --- Settings View ---
    renderSettingsView() {
        const lang = this.state.language === 'fil' ? 'Filipino' : 'English';
        return `
            <div class="settings-view p-8">
                <div class="view-header" style="margin-bottom: 2rem;">
                    <h1><i data-lucide="settings"></i> System Settings</h1>
                    <p class="text-muted">Manage system preferences, languages, and branding.</p>
                </div>

                <div class="dashboard-sections">
                    <div class="section-box">
                        <h3><i data-lucide="building"></i> Property Settings</h3>
                        <div style="margin-top: 1.5rem;">
                            <div class="form-group">
                                <label>Property Name</label>
                                <div style="display: flex; gap: 1rem; margin-top: 0.5rem;">
                                    <input type="text" id="settings-p-name" value="${this.state.branding.property}" class="full-width-input" style="flex: 2;">
                                    <button class="primary-btn" onclick="App.updatePropertyName(document.getElementById('settings-p-name').value)" style="flex: 1;">Update Name</button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="section-box">
                        <h3><i data-lucide="languages"></i> Language Settings</h3>
                        <div style="margin-top: 1.5rem; display: flex; gap: 1rem;">
                            <button class="secondary-btn ${this.state.language === 'en' ? 'active' : ''}" onclick="App.setLanguage('en')">English</button>
                            <button class="secondary-btn ${this.state.language === 'fil' ? 'active' : ''}" onclick="App.setLanguage('fil')">Filipino</button>
                        </div>
                        <p class="text-muted" style="margin-top: 1rem;">Current language: <strong>${lang}</strong></p>
                    </div>

                    <div class="section-box">
                        <h3><i data-lucide="database"></i> Data Management</h3>
                        <p class="text-muted" style="margin-bottom: 1.5rem;">Export your data for backup or import an existing backup file.</p>
                        <div style="display: flex; gap: 1rem;">
                            <button class="primary-btn" onclick="App.exportData()"><i data-lucide="download"></i> Export Backup</button>
                            <button class="secondary-btn" onclick="document.getElementById('import-file').click()"><i data-lucide="upload"></i> Import Data</button>
                            <input type="file" id="import-file" style="display: none;" onchange="App.handleImport(this)">
                        </div>
                    </div>

                    <div class="section-box">
                        <h3><i data-lucide="palette"></i> Themes</h3>
                        <div class="theme-grid" style="margin-top: 1rem;">
                            <div class="theme-option ${this.state.theme === 'dark' ? 'active' : ''}" onclick="App.setTheme('dark')">
                                <div class="theme-swatch dark"></div><span>Dark</span>
                            </div>
                            <div class="theme-option ${this.state.theme === 'gray' ? 'active' : ''}" onclick="App.setTheme('gray')">
                                <div class="theme-swatch gray"></div><span>Gray</span>
                            </div>
                            <div class="theme-option ${this.state.theme === 'colorful' ? 'active' : ''}" onclick="App.setTheme('colorful')">
                                <div class="theme-swatch colorful"></div><span>Colorful</span>
                            </div>
                            <div class="theme-option ${this.state.theme === 'white' ? 'active' : ''}" onclick="App.setTheme('white')">
                                <div class="theme-swatch white"></div><span>White</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div >
    `;
    },

    // --- Helper & Utility Methods ---
    getNights(start, end) {
        const s = new Date(start);
        const e = new Date(end);
        const diff = e - s;
        return Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
    },

    handleQuickNewReservation() {
        this.switchView('reservations');
        setTimeout(() => this.showReservationModal(), 100);
    },

    setLanguage(lang) {
        this.state.language = lang;
        this.saveState();
        this.render();
        alert(`Language changed to ${lang === 'fil' ? 'Filipino' : 'English'} `);
    },

    updatePropertyName(name) {
        if (!name || name.trim() === '') {
            alert('Please enter a valid property name.');
            return;
        }
        this.state.branding.property = name.trim();
        this.saveState();

        // Update Document Title
        document.title = `${this.state.branding.property} | Private Management System`;

        // Update Auth Branding if visible
        const authName = document.getElementById('auth-property-name');
        if (authName) authName.textContent = this.state.branding.property;

        this.render();
        alert('Property name updated successfully!');
    },

    // Expense Methods
    showAddExpenseModal() {
        document.getElementById('expense-modal-title').textContent = 'Add Expense';
        document.getElementById('expense-id').value = '';
        document.getElementById('expense-name').value = '';
        document.getElementById('expense-desc').value = '';
        document.getElementById('expense-qty').value = 1;
        document.getElementById('expense-total').value = '';

        document.getElementById('expense-modal').classList.remove('hidden');
        document.getElementById('modal-overlay').classList.remove('hidden');
    },

    closeExpenseModal() {
        document.getElementById('expense-modal').classList.add('hidden');
        document.getElementById('modal-overlay').classList.add('hidden');
    },

    saveExpense() {
        const name = document.getElementById('expense-name').value.trim();
        const desc = document.getElementById('expense-desc').value.trim();
        const qty = parseInt(document.getElementById('expense-qty').value) || 1;
        const total = parseFloat(document.getElementById('expense-total').value) || 0;
        const today = new Date().toISOString().split('T')[0];

        if (!name || total <= 0) {
            alert('Please enters name and valid total price.');
            return;
        }

        const newExp = {
            id: 'exp_' + Date.now(),
            date: today,
            name,
            desc,
            qty,
            total
        };

        this.state.expenses.push(newExp);
        this.saveState();
        this.closeExpenseModal();
        this.render();
    },

    deleteExpense(id) {
        if (!confirm('Are you sure you want to delete this expense?')) return;
        this.state.expenses = this.state.expenses.filter(e => e.id !== id);
        this.saveState();
        this.render();
    },

    // Daily Report Modal
    showDailyReport() {
        const today = new Date().toISOString().split('T')[0];

        // Filter reservations: active today (excluding purely reserved) OR checked out today
        const validReservationsToday = this.state.reservations.filter(r => {
            const isActiveToday = today >= r.start && today <= r.end;
            const checkedOutToday = r.status === 'checked-out' && r.end === today;
            return (isActiveToday && r.status !== 'reserved') || checkedOutToday;
        });

        // Calculate Revenue Components
        const roomRev = validReservationsToday.reduce((s, r) => {
            const nights = this.getNights(r.start, r.end) || 1;
            const rate = r.customRate || (this.state.roomRates[r.roomType] && this.state.roomRates[r.roomType][r.ratePlan]) || 2200;
            return s + (nights * rate);
        }, 0);

        const extraRev = validReservationsToday.reduce((s, r) => {
            const nights = this.getNights(r.start, r.end) || 1;
            return s + (nights * (r.extraBed || 0));
        }, 0);

        const fbRev = validReservationsToday.reduce((s, r) => {
            // Count F&B on the day of check-in, or if checking out today
            const countFB = (today === r.start || (r.status === 'checked-out' && r.end === today));
            return s + (countFB ? (r.foodPrice || 0) : 0);
        }, 0);

        const totalRev = roomRev + extraRev + fbRev;

        const expensesToday = this.state.expenses.filter(e => e.date === today);
        const totalExp = expensesToday.reduce((s, e) => s + (parseFloat(e.total) || 0), 0);

        const content = document.getElementById('daily-report-content');
        content.innerHTML = `
            <div class="report-print-area">
                <div style="text-align: center; margin-bottom: 2rem;">
                    <div style="display: flex; align-items: center; justify-content: center; gap: 0.5rem;">
                        <h2 id="report-property-name">${this.state.branding.property}</h2>
                        <button class="icon-btn sm" onclick="const newName = prompt('Enter new property name:', '${this.state.branding.property}'); if(newName) App.updatePropertyName(newName);" title="Rename Property">
                            <i data-lucide="pencil" style="width: 16px; height: 16px;"></i>
                        </button>
                    </div>
                    <p>Daily Performance Report - ${today}</p>
                </div>

                <div class="metrics-grid">
                    <div class="section-box">
                        <h4>Revenue Summary</h4>
                        <div style="margin-top: 1rem;">
                            <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                                <span>Rooms:</span> <strong>₱${roomRev.toLocaleString()}</strong>
                            </div>
                            <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                                <span>Extra Beds:</span> <strong>₱${extraRev.toLocaleString()}</strong>
                            </div>
                            <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                                <span>F&B:</span> <strong>₱${fbRev.toLocaleString()}</strong>
                            </div>
                            <hr style="margin: 1rem 0; border: none; border-top: 1px solid #ddd;">
                            <div style="display: flex; justify-content: space-between;">
                                <span>Total Revenue:</span> <strong>₱${totalRev.toLocaleString()}</strong>
                            </div>
                        </div>
                    </div>
                    <div class="section-box">
                        <h4>Expenses Summary</h4>
                        <div style="margin-top: 1rem;">
                            <div style="display: flex; justify-content: space-between;">
                                <span>Total Daily Expenses:</span> <strong>₱${totalExp.toLocaleString()}</strong>
                            </div>
                            <hr style="margin: 1rem 0; border: none; border-top: 1px solid #ddd;">
                            <div style="display: flex; justify-content: space-between;">
                                <span>Net Performance:</span> <strong class="${totalRev - totalExp >= 0 ? 'text-success' : 'text-danger'}">₱${(totalRev - totalExp).toLocaleString()}</strong>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="section-box" style="margin-top: 2rem;">
                    <h4>Revenue Breakdown (Bar Chart)</h4>
                    <div style="margin-top: 2rem; display: flex; flex-direction: column; gap: 1.5rem;">
                        <div>
                            <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                                <span>Room Revenue</span>
                                <span>₱${roomRev.toLocaleString()}</span>
                            </div>
                            <div style="height: 12px; background: #eee; border-radius: 6px; overflow: hidden;">
                                <div style="width: ${totalRev > 0 ? (roomRev / totalRev * 100) : 0}%; height: 100%; background: var(--primary-color);"></div>
                            </div>
                        </div>
                        <div>
                            <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                                <span>Extra Bed Revenue</span>
                                <span>₱${extraRev.toLocaleString()}</span>
                            </div>
                            <div style="height: 12px; background: #eee; border-radius: 6px; overflow: hidden;">
                                <div style="width: ${totalRev > 0 ? (extraRev / totalRev * 100) : 0}%; height: 100%; background: #f59e0b;"></div>
                            </div>
                        </div>
                        <div>
                            <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                                <span>F&B Revenue</span>
                                <span>₱${fbRev.toLocaleString()}</span>
                            </div>
                            <div style="height: 12px; background: #eee; border-radius: 6px; overflow: hidden;">
                                <div style="width: ${totalRev > 0 ? (fbRev / totalRev * 100) : 0}%; height: 100%; background: #10b981;"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
    `;

        document.getElementById('daily-report-modal').classList.remove('hidden');
        document.getElementById('modal-overlay').classList.remove('hidden');
        if (window.lucide) window.lucide.createIcons();
    },

    closeDailyReportModal() {
        document.getElementById('daily-report-modal').classList.add('hidden');
        document.getElementById('modal-overlay').classList.add('hidden');
    },

    // Export/Import
    exportData() {
        const data = JSON.stringify(this.state);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pms_backup_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
    },

    handleImport(input) {
        const file = input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const importedState = JSON.parse(e.target.result);
                // Basic validation
                if (importedState.reservations && importedState.roomTypes) {
                    this.state = { ...this.state, ...importedState };
                    this.saveState();
                    alert('Data imported successfully!');
                    location.reload();
                } else {
                    alert('Invalid backup file.');
                }
            } catch (err) {
                alert('Error parsing backup file.');
            }
        };
        reader.readAsText(file);
    },

    showVacancies() {
        const today = new Date().toISOString().split('T')[0];
        const occupiedRooms = this.state.reservations
            .filter(r => r.status === 'occupied' && today >= r.start && today <= r.end)
            .map(r => r.room);

        let vacantDetails = [];
        this.state.roomTypes.forEach(rt => {
            rt.rooms.forEach(room => {
                if (!occupiedRooms.includes(room)) {
                    vacantDetails.push({ room, type: rt.name });
                }
            });
        });

        const content = `
            <div class="vacancies-modal">
                <div style="margin-bottom: 1.5rem; padding-bottom: 1rem; border-bottom: 1px solid #eee;">
                    <h3 style="margin: 0;">Current Vacancies</h3>
                    <p class="text-muted" style="margin: 0.25rem 0 0 0;">${vacantDetails.length} rooms available today</p>
                </div>
                <div class="vacant-list" style="max-height: 400px; overflow-y: auto;">
                    ${vacantDetails.map(v => `
                        <div class="vacant-item" style="padding: 0.75rem; border-bottom: 1px solid #f1f5f9; display: flex; justify-content: space-between; align-items: center;">
                            <div>
                                <strong style="display: block;">${v.room}</strong>
                                <span style="font-size: 0.85rem; color: #64748b;">${v.type}</span>
                            </div>
                            <span class="badge success">Available</span>
                        </div>
                    `).join('') || '<p class="text-center p-4">No vacancies available.</p>'}
                </div>
            </div>
        `;

        const modal = document.getElementById('summary-modal');
        const overlay = document.getElementById('modal-overlay');
        const modalContent = document.getElementById('summary-content');
        const modalTitle = modal.querySelector('h2');

        if (modalContent) {
            if (modalTitle) {
                modalTitle.style.display = 'flex';
                modalTitle.innerHTML = `<i data-lucide="layout-grid"></i> Vacancy Details`;
            }
            modalContent.innerHTML = content;
            modal.classList.remove('hidden');
            overlay.classList.remove('hidden');
            if (window.lucide) window.lucide.createIcons();
        }
    },

    checkTodayCheckouts() {
        const today = new Date().toISOString().split('T')[0];
        const checkouts = this.state.reservations.filter(r =>
            r.end === today &&
            r.status !== 'checked-out' &&
            r.status !== 'closure'
        );

        if (checkouts.length === 0) return;

        const content = `
            <div class="checkout-alerts-modal">
                <div style="margin-bottom: 1.5rem; padding-bottom: 1rem; border-bottom: 1px solid #eee;">
                    <h3 style="margin: 0; color: #e11d48;"><i data-lucide="bell-ring" style="display: inline-block; vertical-align: middle; margin-right: 8px;"></i> Checkout Reminder</h3>
                    <p class="text-muted" style="margin: 0.25rem 0 0 0;">The following ${checkouts.length} guest${checkouts.length > 1 ? 's are' : ' is'} scheduled to check out today (${today}).</p>
                </div>
                <div class="checkout-list" style="max-height: 400px; overflow-y: auto;">
                    ${checkouts.map(c => `
                        <div class="checkout-item" style="padding: 1rem; border-bottom: 1px solid #f1f5f9; display: flex; justify-content: space-between; align-items: center;">
                            <div>
                                <strong style="display: block; font-size: 1.05rem;">${c.guest}</strong>
                                <span style="font-size: 0.85rem; color: #64748b;">${c.room} • Total: ₱${(c.totalBill || 0).toLocaleString()}</span>
                            </div>
                            <button class="primary-btn sm" onclick="App.showReservationDetailModal(${c.id})" style="padding: 4px 12px; font-size: 0.8rem;">
                                View Details
                            </button>
                        </div>
                    `).join('')}
                </div>
                <div style="margin-top: 1.5rem; text-align: right;">
                    <button class="secondary-btn" onclick="App.closeSummaryModal()">Acknowledge</button>
                </div>
            </div>
        `;

        const modal = document.getElementById('summary-modal');
        const overlay = document.getElementById('modal-overlay');
        const modalContent = document.getElementById('summary-content');

        if (modalContent) {
            const modalTitle = modal.querySelector('h2');
            if (modalTitle) modalTitle.style.display = 'none'; // Hide default heading for custom layout

            modalContent.innerHTML = content;
            modal.classList.remove('hidden');
            overlay.classList.remove('hidden');
            if (window.lucide) window.lucide.createIcons();
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    App.init();
});
