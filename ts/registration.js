var _a;
import { getFromStorage, saveToStorage } from "./initData.js";
const STORAGE_KEYS = {
    USERS: "users",
    CURRENT_USER: "currentUser",
};
// פונקציה פשוטה להאשים בסיסמה (לא אמיתי, רק הדמיה)
function hashPassword(password) {
    return btoa(password); // Base64 לצורך הדגמה בלבד
}
(_a = document.getElementById("registrationForm")) === null || _a === void 0 ? void 0 : _a.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value.trim();
    // בדיקות בסיסיות
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        alert("אנא הזן מייל תקין");
        return;
    }
    if (!/^(?=.*[A-Z])(?=.*\d).{6,}$/.test(password)) {
        alert("הסיסמה צריכה לכלול לפחות 6 תווים, אות גדולה ומספר");
        return;
    }
    const users = getFromStorage(STORAGE_KEYS.USERS) || [];
    if (users.some((u) => u.email === email)) {
        alert("מייל זה כבר רשום במערכת");
        return;
    }
    const newUser = {
        id: crypto.randomUUID(),
        email,
        password: hashPassword(password),
        isAdmin: false,
        cart: [],
    };
    users.push(newUser);
    saveToStorage(STORAGE_KEYS.USERS, users);
    saveToStorage(STORAGE_KEYS.CURRENT_USER, { id: newUser.id, email: newUser.email, isAdmin: false });
    // ניתוב: אם הגיעו ממוצרים/עגלה נשארים שם, אחרת לפרופיל
    const ref = document.referrer || "";
    if (ref.includes("/pages/products.html") || ref.includes("/pages/cart.html")) {
        location.href = ref;
    }
    else {
        location.href = "/pages/profile.html";
    }
});
//# sourceMappingURL=registration.js.map