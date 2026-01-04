var _a;
import { getFromStorage, saveToStorage } from "./initData.js";
const STORAGE_KEYS = {
    USERS: "users",
    CURRENT_USER: "currentUser",
};
// אותה פונקציית הצפנה מדומיינת כמו בהרשמה
function hashPassword(password) {
    return btoa(password);
}
(_a = document.getElementById("loginForm")) === null || _a === void 0 ? void 0 : _a.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value.trim();
    const users = getFromStorage(STORAGE_KEYS.USERS) || [];
    const hashed = hashPassword(password);
    const existingUser = users.find((u) => u.email === email && (u.password === hashed || u.password === password));
    if (!existingUser) {
        alert("פרטי ההתחברות שגויים. נסה שוב.");
        return;
    }
    // שמירה של המשתמש הנוכחי (מינימלי, ללא שם)
    const session = {
        id: existingUser.id,
        email: existingUser.email,
        isAdmin: existingUser.isAdmin === true,
    };
    saveToStorage(STORAGE_KEYS.CURRENT_USER, session);
    // מיזוג עגלת אורח לעגלת המשתמש
    const guestCart = getFromStorage("cart") || [];
    if (guestCart.length) {
        const users = getFromStorage(STORAGE_KEYS.USERS) || [];
        const u = users.find(u => u.id === existingUser.id || u.email === existingUser.email);
        if (u) {
            const cart = Array.isArray(u.cart) ? u.cart : [];
            for (const item of guestCart) {
                const idx = cart.findIndex(c => c.productId === item.productId);
                if (idx >= 0)
                    cart[idx].qty += item.qty;
                else
                    cart.push({ productId: item.productId, qty: item.qty });
            }
            u.cart = cart;
            saveToStorage(STORAGE_KEYS.USERS, users);
            // ניקוי עגלת אורח
            saveToStorage("cart", []);
        }
    }
    // ניתוב: תמיד חזרה לעמוד הקודם
    const ref = document.referrer || "";
    if (ref) {
        location.href = ref;
    }
    else if (history.length > 1) {
        history.back();
    }
    else {
        location.href = "/index.html";
    }
});
//# sourceMappingURL=login.js.map