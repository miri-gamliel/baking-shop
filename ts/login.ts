import { getFromStorage, saveToStorage, type SessionUser } from "./initData.js";
import type { User, CartItem } from "../data/users";

const STORAGE_KEYS = {
  USERS: "users",
  CURRENT_USER: "currentUser",
};

// אותה פונקציית הצפנה מדומיינת כמו בהרשמה
function hashPassword(password: string): string {
  return btoa(password);
}

document.getElementById("loginForm")?.addEventListener("submit", (e: SubmitEvent) => {
  e.preventDefault();

  const email = (document.getElementById("email") as HTMLInputElement).value.trim();
  const password = (document.getElementById("password") as HTMLInputElement).value.trim();

  const users: User[] = getFromStorage<User[]>(STORAGE_KEYS.USERS) || [];

  const hashed = hashPassword(password);
  const existingUser = users.find(
    (u) => u.email === email && (u.password === hashed || u.password === password)
  );

  if (!existingUser) {
    alert("פרטי ההתחברות שגויים. נסה שוב.");
    return;
  }

  // שמירה של המשתמש הנוכחי (מינימלי, ללא שם)
  const session: SessionUser = {
    id: existingUser.id,
    email: existingUser.email,
    isAdmin: existingUser.isAdmin === true,
  };
  saveToStorage(STORAGE_KEYS.CURRENT_USER, session);

  // מיזוג עגלת אורח לעגלת המשתמש
  const guestCart = getFromStorage<CartItem[]>("cart") || [];
  if (guestCart.length) {
    const users: User[] = getFromStorage<User[]>(STORAGE_KEYS.USERS) || [];
    const u = users.find(u => u.id === existingUser.id || u.email === existingUser.email);
    if (u) {
      const cart: CartItem[] = Array.isArray(u.cart) ? u.cart : [];
      for (const item of guestCart) {
        const idx = cart.findIndex(c => c.productId === item.productId);
        if (idx >= 0) cart[idx].qty += item.qty; else cart.push({ productId: item.productId, qty: item.qty });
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
  } else if (history.length > 1) {
    history.back();
  } else {
    location.href = "/index.html";
  }
});
