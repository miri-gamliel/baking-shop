import { categories, type Category } from "../data/categories.js";
import { products, type Product } from "../data/products.js";
import { users, type User, seedOrders, type SeedOrder } from "../data/users.js";

/** אתחול הנתונים – טעינה ל-localStorage אם טרם קיימים */
export function initLocalStorage(): void {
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
    const normalized = (seedOrders as SeedOrder[]).map(o => ({
      id: o.id,
      userId: o.userId,
      userEmail: o.userEmail,
      items: o.items,
      total: o.total,
      createdAt: o.createdAt,
      status: o.status as OrderStatus,
    })) as Order[];
    localStorage.setItem("orders", JSON.stringify(normalized));
  }
}

/** שליפת קטגוריות */
export function getCategories(): Category[] {
  return JSON.parse(localStorage.getItem("categories") || "[]") as Category[];
}

/** שליפת מוצרים */
export function getProducts(): Product[] {
  return JSON.parse(localStorage.getItem("products") || "[]") as Product[];
}

/** שמירת רשימת מוצרים מעודכנת */
export function saveProducts(next: Product[]): void {
  localStorage.setItem("products", JSON.stringify(next));
}

/** שליפת משתמשים */
export function getUsers(): User[] {
  return JSON.parse(localStorage.getItem("users") || "[]") as User[];
}

/** שמירת משתמשים מעודכנים */
export function saveUsers(usersArr: User[]): void {
  localStorage.setItem("users", JSON.stringify(usersArr));
}

/** החזרת המשתמש הנוכחי (אם קיים) */
export type SessionUser = Pick<User, "id" | "email" | "isAdmin">;
export function getCurrentUser(): SessionUser | null {
  const user = localStorage.getItem("currentUser");
  return user ? (JSON.parse(user) as SessionUser) : null;
}

/** שמירת המשתמש הנוכחי */
export function setCurrentUser(user: SessionUser): void {
  localStorage.setItem("currentUser", JSON.stringify(user));
}

/** ניקוי המשתמש הנוכחי (למשל בהתנתקות) */
export function clearCurrentUser() {
  localStorage.removeItem("currentUser");
}

/** שמירת נתונים לאחסון */
export function saveToStorage<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

/** שליפת נתונים מהאחסון */
export function getFromStorage<T>(key: string): T | null {
  const raw = localStorage.getItem(key);
  return raw ? (JSON.parse(raw) as T) : null;
}

/* =============================
   הזמנות — Single Source of Truth
   נשמר רק תחת המפתח "orders" כ-array.
   כל המסכים קוראים ממנו ומסננים לפי משתמש/סטטוס.
   כך נמנעת כפילות בין משתמשים להזמנות.
============================= */

// סטטוסים מורחבים להזמנה לניהול אדמין
export type OrderStatus = "paid" | "shipping" | "delivered" | "cancelled";

export interface OrderItem {
  id: string;      // productId
  name: string;    // שם המוצר לצורך הצגה בהיסטוריה
  qty: number;     // כמות
  price: number;   // מחיר יחידה בעת הרכישה
}

export interface Order {
  id: string;            // מזהה הזמנה ייחודי
  userId: string;        // מזהה המשתמש שהזמין
  userEmail: string;     // אימייל המשתמש — מסייע לסינון/ניהול
  items: OrderItem[];    // פריטי ההזמנה
  total: number;         // סה"כ להזמנה
  createdAt: number;     // חותמת זמן
  status: OrderStatus;   // סטטוס בסיסי
  note?: string;         // אופציונלי
  paymentMethod?: string;// אופציונלי
}

/** מחזיר את כל ההזמנות במערכת */
export function getOrders(): Order[] {
  return JSON.parse(localStorage.getItem("orders") || "[]") as Order[];
}

/** שומר מערך הזמנות כיחידה אחת */
export function saveOrders(ordersArr: Order[]): void {
  localStorage.setItem("orders", JSON.stringify(ordersArr));
}

/** יוצר מזהה הזמנה פשוט וקריא */
export function makeOrderId(): string {
  const t = Date.now();
  const r = Math.floor(Math.random() * 1e6).toString().padStart(6, "0");
  return `ORD-${t}-${r}`;
}
