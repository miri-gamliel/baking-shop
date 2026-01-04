import { categories } from "../data/categories.js";
import { products } from "../data/products.js";
import { users, seedOrders } from "../data/users.js";
/** אתחול הנתונים – טעינה ל-localStorage אם טרם קיימים */
export function initLocalStorage() {
    if (!localStorage.getItem("categories")) {
        localStorage.setItem("categories", JSON.stringify(categories));
    }
    if (!localStorage.getItem("products")) {
        localStorage.setItem("products", JSON.stringify(products));
    }
    if (!localStorage.getItem("users")) {
        localStorage.setItem("users", JSON.stringify(users));
    }
    // יאתחל גם מערך הזמנות אם אין - טוען הזמנות דמו סטטיות מתוך data/users
    if (!localStorage.getItem("orders")) {
        const normalized = seedOrders.map(o => ({
            id: o.id,
            userId: o.userId,
            userEmail: o.userEmail,
            items: o.items,
            total: o.total,
            createdAt: o.createdAt,
            status: o.status,
        }));
        localStorage.setItem("orders", JSON.stringify(normalized));
    }
}
/** שליפת קטגוריות */
export function getCategories() {
    return JSON.parse(localStorage.getItem("categories") || "[]");
}
/** שליפת מוצרים */
export function getProducts() {
    return JSON.parse(localStorage.getItem("products") || "[]");
}
/** שמירת רשימת מוצרים מעודכנת */
export function saveProducts(next) {
    localStorage.setItem("products", JSON.stringify(next));
}
/** שליפת משתמשים */
export function getUsers() {
    return JSON.parse(localStorage.getItem("users") || "[]");
}
/** שמירת משתמשים מעודכנים */
export function saveUsers(usersArr) {
    localStorage.setItem("users", JSON.stringify(usersArr));
}
export function getCurrentUser() {
    const user = localStorage.getItem("currentUser");
    return user ? JSON.parse(user) : null;
}
/** שמירת המשתמש הנוכחי */
export function setCurrentUser(user) {
    localStorage.setItem("currentUser", JSON.stringify(user));
}
/** ניקוי המשתמש הנוכחי (למשל בהתנתקות) */
export function clearCurrentUser() {
    localStorage.removeItem("currentUser");
}
/** שמירת נתונים לאחסון */
export function saveToStorage(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}
/** שליפת נתונים מהאחסון */
export function getFromStorage(key) {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
}
/** מחזיר את כל ההזמנות במערכת */
export function getOrders() {
    return JSON.parse(localStorage.getItem("orders") || "[]");
}
/** שומר מערך הזמנות כיחידה אחת */
export function saveOrders(ordersArr) {
    localStorage.setItem("orders", JSON.stringify(ordersArr));
}
/** יוצר מזהה הזמנה פשוט וקריא */
export function makeOrderId() {
    const t = Date.now();
    const r = Math.floor(Math.random() * 1e6).toString().padStart(6, "0");
    return `ORD-${t}-${r}`;
}
//# sourceMappingURL=initData.js.map