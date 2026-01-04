import { initLocalStorage, getCategories } from "./initData.js";
document.addEventListener("DOMContentLoaded", () => {
    // אתחול הנתונים
    initLocalStorage();
    // בדיקת משתמש מחובר
    const currentUser = getCurrentUser();
    if (currentUser) {
        console.log("משתמש מחובר.");
        // כאן אפשר לעדכן את התצוגה של האתר למצב משתמש מחובר
    }
    else {
        console.log("לא נמצא משתמש מחובר.");
    }
    // רינדור ראשוני של הדר/פוטר
    renderHeader();
    renderFooter();
    // אנימציות/אינטראקציות עמודים ספציפיים
    initAboutStats();
    initScrollAnimations();
    initHeaderScroll();
});
// רענון הדר/פוטר גם בחזרה מדפים (history/back)
window.addEventListener("pageshow", () => {
    renderHeader();
    renderFooter();
    initAboutStats();
    initScrollAnimations();
    initHeaderScroll();
});
function getCurrentUser() {
    const userJson = localStorage.getItem("currentUser");
    return userJson ? JSON.parse(userJson) : null;
}
// אנימציית סטטיסטיקות בעמוד אודות (עם השהיה מדורגת)
function initAboutStats() {
    try {
        const nums = document.querySelectorAll('.about-stats .num');
        if (!nums.length)
            return;
        const fmt = new Intl.NumberFormat('he-IL');
        const arr = Array.from(nums);
        const animate = (el) => {
            const target = parseFloat(el.getAttribute('data-target') || '0');
            const prefix = el.getAttribute('data-prefix') || '';
            const suffix = el.getAttribute('data-suffix') || '';
            const dur = 1200;
            const start = performance.now();
            const step = (t) => {
                const p = Math.min(1, (t - start) / dur);
                const val = Math.floor(target * (0.2 + 0.8 * p));
                el.textContent = `${prefix}${fmt.format(Math.min(val, target))}${suffix}`;
                if (p < 1)
                    requestAnimationFrame(step);
                else
                    el.textContent = `${prefix}${fmt.format(target)}${suffix}`;
            };
            requestAnimationFrame(step);
        };
        const io = new IntersectionObserver((entries, obs) => {
            entries.forEach(e => {
                if (e.isIntersecting) {
                    const el = e.target;
                    const i = Math.max(0, arr.indexOf(el));
                    const delay = i * 150;
                    setTimeout(() => {
                        animate(el);
                        obs.unobserve(el);
                    }, delay);
                }
            });
        }, { threshold: 0.3 });
        nums.forEach(n => io.observe(n));
    }
    catch (_a) { }
}
// אנימציות גלילה לסקשנים
function initScrollAnimations() {
    try {
        const sections = document.querySelectorAll('.section, .product-card');
        if (!sections.length)
            return;
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                }
            });
        }, {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        });
        sections.forEach(section => observer.observe(section));
    }
    catch (_a) { }
}
// אפקט גלילה להדר
function initHeaderScroll() {
    try {
        const header = document.querySelector('header');
        if (!header)
            return;
        let lastScroll = 0;
        window.addEventListener('scroll', () => {
            const currentScroll = window.pageYOffset;
            if (currentScroll > 100) {
                header.classList.add('scrolled');
            }
            else {
                header.classList.remove('scrolled');
            }
            lastScroll = currentScroll;
        }, { passive: true });
    }
    catch (_a) { }
}
function getCartCount() {
    const currentUser = getCurrentUser();
    if (currentUser) {
        try {
            const users = JSON.parse(localStorage.getItem("users") || "[]");
            const fullUser = users.find(u => u.email === currentUser.email);
            if (fullUser) {
                // הבטחת שדה עגלה גם בנתונים ישנים
                const hasCart = Array.isArray(fullUser.cart);
                const cart = hasCart ? fullUser.cart : [];
                return cart.length;
            }
        }
        catch (_a) { }
    }
    // fallback ללוגיקה ישנה
    const cart = JSON.parse(localStorage.getItem("cart") || "[]");
    return cart.length;
}
function renderHeader() {
    const header = document.getElementById("main-header");
    if (!header)
        return;
    const currentUser = getCurrentUser();
    const cartCount = getCartCount();
    const cats = getCategories();
    const productsDropdown = `
    <div class="nav-dropdown">
      <button class="nav-dd-btn" aria-haspopup="true" aria-expanded="false">המוצרים</button>
      <div class="nav-dropdown-content" role="menu" aria-label="קטגוריות מוצרים">
        ${cats.map(c => `<a role="menuitem" href="/pages/products.html?catId=${encodeURIComponent(c.id)}">${c.name}</a>`).join("")}
      </div>
    </div>`;
    let navLinks = `
    <a href="/index.html">בית</a>
    ${productsDropdown}
    <a href="/pages/about.html">אודות</a>
    <a href="/index.html#contact">צור קשר</a>
  `;
    let rightArea = "";
    if (!currentUser) {
        // אין משתמש מחובר
        rightArea = `
      <div class="user-area">
        <a class="btn-outline" href="/pages/login.html" aria-label="התחברות">התחברות</a>
        <a class="btn-primary" href="/pages/registration.html" aria-label="הרשמה">הרשמה</a>
        <a id="cart" href="/pages/cart.html" aria-label="עגלת קניות">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zm10 0c-1.1 0-1.99.9-1.99 2S15.9 22 17 22s2-.9 2-2-.9-2-2-2zM7.16 14h9.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1 1 0 0 0 21 5H6.21l-.94-2H2v2h2l3.6 7.59-1.35 2.44C5.52 15.37 6.48 17 8 17h12v-2H8l1.16-1z"/></svg>
          <span id="cart-count">${cartCount}</span>
        </a>
      </div>
    `;
    }
    else if (currentUser.isAdmin) {
        // משתמש מנהל
        rightArea = `
      <div class="user-area">
        <a id="cart" href="/pages/cart.html" aria-label="עגלת קניות">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zm10 0c-1.1 0-1.99.9-1.99 2S15.9 22 17 22s2-.9 2-2-.9-2-2-2zM7.16 14h9.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1 1 0 0 0 21 5H6.21l-.94-2H2v2h2l3.6 7.59-1.35 2.44C5.52 15.37 6.48 17 8 17h12v-2H8l1.16-1z"/></svg>
          <span id="cart-count">${cartCount}</span>
        </a>
        <a class="btn-outline" href="/pages/orders.html" aria-label="ההזמנות שלי">ההזמנות שלי</a>
        <div class="user-dropdown">
          <button>האזור שלי</button>
          <div class="user-dropdown-content">
            <a href="/pages/admin.html">ניהול האתר</a>
            <a href="#" id="logout-btn">התנתק</a>
          </div>
        </div>
      </div>
    `;
    }
    else {
        // משתמש רגיל
        rightArea = `
      <div class="user-area">
        <a id="cart" href="/pages/cart.html" aria-label="עגלת קניות">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zm10 0c-1.1 0-1.99.9-1.99 2S15.9 22 17 22s2-.9 2-2-.9-2-2-2zM7.16 14h9.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1 1 0 0 0 21 5H6.21l-.94-2H2v2h2l3.6 7.59-1.35 2.44C5.52 15.37 6.48 17 8 17h12v-2H8l1.16-1z"/></svg>
          <span id="cart-count">${cartCount}</span>
        </a>
        <a class="btn-outline" href="/pages/orders.html" aria-label="ההזמנות שלי">ההזמנות שלי</a>
        <div class="user-dropdown">
          <button>האזור שלי</button>
          <div class="user-dropdown-content">
            <a href="/pages/profile.html">הפרופיל שלי</a>
            <a href="/pages/orders.html">היסטוריית הזמנות</a>
            <a href="#" id="logout-btn">התנתק</a>
          </div>
        </div>
      </div>
    `;
    }
    header.innerHTML = `
    <div id="logo" aria-label="לוגו">BakeShop</div>
    <nav>${navLinks}</nav>
    ${rightArea}
  `;
    // פעולת dropdown משתמש
    const userDropdown = document.querySelector(".user-dropdown button");
    userDropdown === null || userDropdown === void 0 ? void 0 : userDropdown.addEventListener("click", () => {
        var _a;
        (_a = document.querySelector(".user-dropdown")) === null || _a === void 0 ? void 0 : _a.classList.toggle("open");
    });
    // פעולת dropdown מוצרים
    const navDdBtn = document.querySelector(".nav-dd-btn");
    navDdBtn === null || navDdBtn === void 0 ? void 0 : navDdBtn.addEventListener("click", () => {
        const wrap = document.querySelector(".nav-dropdown");
        const btn = wrap === null || wrap === void 0 ? void 0 : wrap.querySelector(".nav-dd-btn");
        wrap === null || wrap === void 0 ? void 0 : wrap.classList.toggle("open");
        if (btn)
            btn.setAttribute("aria-expanded", (wrap === null || wrap === void 0 ? void 0 : wrap.classList.contains("open")) ? "true" : "false");
    });
    // סגירה מידית בעת לחיצה על קישור בתוך התפריט
    document.querySelectorAll('.nav-dropdown-content a').forEach(a => {
        a.addEventListener('click', () => {
            const dd = document.querySelector('.nav-dropdown');
            dd === null || dd === void 0 ? void 0 : dd.classList.remove('open');
            const btn = dd === null || dd === void 0 ? void 0 : dd.querySelector('.nav-dd-btn');
            if (btn)
                btn.setAttribute('aria-expanded', 'false');
        });
    });
    // סגירת התפריט בלחיצה בחוץ/ESC (נקשור פעם אחת בלבד)
    bindGlobalNavDropdownHandlers();
    // פעולה להתנתקות
    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", (e) => {
            e.preventDefault();
            localStorage.removeItem("currentUser");
            location.href = "/index.html";
        });
    }
}
// בעת טעינת הדף (קריאות רינדור ראשוניות)
// renderHeader/renderFooter נקראים גם ב-pageshow, אך נשאיר אותם שם כדי להבטיח עדכון גם מחזרה.
function renderFooter() {
    const footer = document.getElementById("main-footer");
    if (!footer)
        return;
    footer.innerHTML = `
    <div class="footer-inner">
      <div class="footer-col footer-brand-col">
        <div class="footer-brand">BakeShop</div>
        <p class="footer-tagline">כל מה שצריך לאפייה מושלמת</p>
        <div class="social-links">
          <a href="#" aria-label="פייסבוק" class="social-link">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
          </a>
          <a href="#" aria-label="אינסטגרם" class="social-link">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
          </a>
          <a href="#" aria-label="ווטסאפ" class="social-link">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>
          </a>
        </div>
      </div>
      <div class="footer-col">
        <h4>ניווט מהיר</h4>
        <ul class="footer-links">
          <li><a href="/index.html">🏠 עמוד הבית</a></li>
          <li><a href="/pages/products.html">🛍️ המוצרים</a></li>
          <li><a href="/pages/about.html">ℹ️ אודות</a></li>
          <li><a href="/index.html#contact">📞 צור קשר</a></li>
        </ul>
      </div>
      <div class="footer-col">
        <h4>צור קשר</h4>
        <ul class="footer-contacts">
          <li>
            <svg viewBox="0 0 24 24" fill="currentColor" class="icon"><path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/></svg>
            <a href="tel:0558856954">055-885-6954</a>
          </li>
          <li>
            <svg viewBox="0 0 24 24" fill="currentColor" class="icon"><path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/></svg>
            <a href="mailto:bshop@gmail.comx">bshop@gmail.comx</a>
          </li>
          <li>
            <svg viewBox="0 0 24 24" fill="currentColor" class="icon"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
            <span>רח׳ עוגיית חמאה 17, תל אביב</span>
          </li>
        </ul>
      </div>
      <div class="footer-col">
        <h4>שעות פעילות</h4>
        <ul class="footer-hours">
          <li><span>ראשון - חמישי:</span> 9:00 - 18:00</li>
          <li><span>שישי:</span> 9:00 - 14:00</li>
          <li><span>שבת:</span> סגור</li>
        </ul>
      </div>
    </div>
    <div class="footer-bottom">
      <p class="footer-copy">© ${new Date().getFullYear()} BakeShop — כל הזכויות שמורות</p>
      <div class="footer-links-bottom">
        <a href="#">תנאי שימוש</a>
        <span>•</span>
        <a href="#">מדיניות פרטיות</a>
        <span>•</span>
        <a href="#">החזרות ומשלוחים</a>
      </div>
    </div>`;
}
// סגירת דרופדאון הניווט בלחיצה בחוץ / מקש ESC — נקשור פעם אחת
let navDdHandlersBound = false;
function bindGlobalNavDropdownHandlers() {
    if (navDdHandlersBound)
        return;
    navDdHandlersBound = true;
    document.addEventListener("click", (e) => {
        const dd = document.querySelector(".nav-dropdown");
        if (!dd)
            return;
        const target = e.target;
        if (!dd.contains(target)) {
            dd.classList.remove("open");
            const btn = dd.querySelector(".nav-dd-btn");
            if (btn)
                btn.setAttribute("aria-expanded", "false");
        }
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            const dd = document.querySelector(".nav-dropdown");
            if (dd === null || dd === void 0 ? void 0 : dd.classList.contains("open")) {
                dd.classList.remove("open");
                const btn = dd.querySelector(".nav-dd-btn");
                if (btn)
                    btn.setAttribute("aria-expanded", "false");
            }
        }
    });
}
//# sourceMappingURL=main.js.map