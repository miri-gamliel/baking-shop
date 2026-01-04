export interface CartItem {
    productId: string;
    qty: number;
}

export interface User {
    id: string;
    email: string;
    password: string;
    isAdmin: boolean;
    cart: CartItem[];
    // פרטי פרופיל (לא חובה)
    firstName?: string;
    lastName?: string;
    phone?: string;
    // כתובת מגורים (לא חובה בעריכה, חובה לפני תשלום)
    address?: {
        street?: string;
        houseNumber?: string;
        city?: string;
        zip?: string;
    };
}

export const users: User[] = [
    { id: "u1", email: "admin@bakery.com", password: "admin123", isAdmin: true, cart: [] },
    { id: "u2", email: "user1@mail.com", password: "user123", isAdmin: false, cart: [] },
    { id: "u3", email: "demo1@mail.com", password: "demo123", isAdmin: false, cart: [] },
    { id: "u4", email: "demo2@mail.com", password: "demo123", isAdmin: false, cart: [] },
];

// הזמנות דמו סטטיות לזריעה ראשונית ב-localStorage (נטענות מ-initLocalStorage)
export interface SeedOrderItem { id: string; name: string; qty: number; price: number; }
export interface SeedOrder {
  id: string;
  userId: string;
  userEmail: string;
  items: SeedOrderItem[];
  total: number;
  createdAt: number;
  status: "paid" | "shipping" | "delivered" | "cancelled";
}

const now = Date.now();
export const seedOrders: SeedOrder[] = [
  {
    id: "ORD-SEED-1",
    userId: "u2",
    userEmail: "user1@mail.com",
    items: [
      { id: "base-01", name: "בצק פריך לפאי", qty: 2, price: 12.9 },
      { id: "tools-01", name: "תבנית קאפקייקס סיליקון", qty: 1, price: 25.0 },
    ],
    total: 50.8,
    createdAt: now - 1*24*60*60*1000,
    status: "paid",
  },
  {
    id: "ORD-SEED-2",
    userId: "u3",
    userEmail: "demo1@mail.com",
    items: [
      { id: "sauces-01", name: "קרם וניל איכותי", qty: 1, price: 22.5 },
      { id: "decor-03", name: "פניני קראנץ'", qty: 3, price: 16.0 },
    ],
    total: 70.5,
    createdAt: now - 3*24*60*60*1000,
    status: "shipping",
  },
  {
    id: "ORD-SEED-3",
    userId: "u4",
    userEmail: "demo2@mail.com",
    items: [
      { id: "ingredients-06", name: "מטבעות שוקולד מריר לאפייה", qty: 2, price: 24.0 },
      { id: "disposable-01", name: "שקיות זילוף", qty: 1, price: 8.0 },
    ],
    total: 56.0,
    createdAt: now - 7*24*60*60*1000,
    status: "delivered",
  },
  {
    id: "ORD-SEED-4",
    userId: "u2",
    userEmail: "user1@mail.com",
    items: [
      { id: "decor-05", name: "מזרה סוכריות שחורות", qty: 1, price: 12.0 },
    ],
    total: 12.0,
    createdAt: now - 10*24*60*60*1000,
    status: "cancelled",
  },
];