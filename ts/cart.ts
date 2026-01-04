import { getFromStorage, saveToStorage, type SessionUser, getCurrentUser, getOrders, saveOrders, makeOrderId, type Order, type OrderItem, getProducts, saveProducts } from "./initData.js";
import { products as allProducts, type Product } from "../data/products.js";
import type { User, CartItem } from "../data/users";

const STORAGE_KEYS = {
  USERS: "users",
  CURRENT_USER: "currentUser",
  GUEST_CART: "cart",
} as const;

type RenderCartItem = CartItem & { product: Product };

// =============================
// שמירת בחירת פריטים בין רענונים
// =============================
// היכן נשמור? ב-localStorage (שורד גם פתיחה מחדש של הטאב)
// נשמור מערך מחרוזות של productId-ים תחת מפתח קבוע
const SELECTED_KEY = "cartSelectedIds" as const;
// Shipping policy
const FREE_SHIPPING_THRESHOLD = 150; // ₪
const SHIPPING_COST = 20; // ₪ when under threshold

// קריאה מהאחסון: אם קיים מפתח, נמפה למבנה Set לצורך עבודה מהירה (contains O(1))
function loadSelectedIds(): Set<string> {
  const raw = localStorage.getItem(SELECTED_KEY);
  try {
    const arr = raw ? (JSON.parse(raw) as string[]) : [];
    return new Set(arr);
  } catch {
    return new Set();
  }
}

// כתיבה לאחסון: ממירים את ה-Set למערך עבור JSON
function saveSelectedIds(set: Set<string>): void {
  const arr = Array.from(set);
  localStorage.setItem(SELECTED_KEY, JSON.stringify(arr));
}

let selectedIds: Set<string> = loadSelectedIds();

function getSession(): SessionUser | null {
  const raw = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
  return raw ? (JSON.parse(raw) as SessionUser) : null;
}

function loadCart(): CartItem[] {
  const session = getSession();
  if (!session) {
    return getFromStorage<CartItem[]>(STORAGE_KEYS.GUEST_CART) || [];
  }
  const users = getFromStorage<User[]>(STORAGE_KEYS.USERS) || [];
  const user = users.find(u => u.id === session.id || u.email === session.email);
  return user && Array.isArray(user.cart) ? user.cart : [];
}

function saveCart(cart: CartItem[]): void {
  const session = getSession();
  if (!session) {
    saveToStorage(STORAGE_KEYS.GUEST_CART, cart);
    return;
  }
  const users = getFromStorage<User[]>(STORAGE_KEYS.USERS) || [];
  const user = users.find(u => u.id === session.id || u.email === session.email);
  if (!user) return;
  user.cart = cart;
  saveToStorage(STORAGE_KEYS.USERS, users);
}

function mapCart(cart: CartItem[]): RenderCartItem[] {
  const live = getFromStorage<Product[]>("products") || allProducts;
  return cart
    .map(ci => {
      const p = live.find(pp => pp.id === ci.productId);
      return p ? ({ ...ci, product: p }) : null;
    })
    .filter((x): x is RenderCartItem => Boolean(x));
}

function priceToText(n: number): string {
  return `₪${n.toFixed(2)}`;
}

function render(): void {
  const list = document.querySelector<HTMLUListElement>("#cart-list");
  const empty = document.querySelector<HTMLDivElement>("#cart-empty");
  const totalEl = document.querySelector<HTMLSpanElement>("#total-sum");
  const selectedCount = document.querySelector<HTMLDivElement>("#selected-count");
  const checkAll = document.querySelector<HTMLInputElement>("#check-all");
  if (!list || !empty || !totalEl || !selectedCount || !checkAll) return;

  const cart = loadCart();
  const items = mapCart(cart);

  if (!items.length) {
    list.innerHTML = "";
    empty.hidden = false;
    totalEl.textContent = priceToText(0);
    selectedCount.textContent = "";
    checkAll.checked = false;
    // אם העגלה ריקה ננקה גם את הבחירות השמורות
    selectedIds.clear();
    saveSelectedIds(selectedIds);
    return;
  }

  empty.hidden = true;
  // אם טרם בחרנו – בחר הכל כברירת מחדל
  if (selectedIds.size === 0) {
    items.forEach(i => selectedIds.add(i.productId));
    checkAll.checked = true;
    // נשמור כברירת מחדל "בחור הכל"
    saveSelectedIds(selectedIds);
  }

  list.innerHTML = items.map(item => itemHTML(item, selectedIds.has(item.productId))).join("");

  // אירועים: צ'קבוקסים, כמות, מחיקה
  list.querySelectorAll<HTMLInputElement>('input[type="checkbox"][data-id]').forEach(cb => {
    cb.onclick = (e: MouseEvent) => {
      const el = e.currentTarget as HTMLInputElement;
      const id = el.dataset.id!;
      if (el.checked) selectedIds.add(id); else selectedIds.delete(id);
      updateTotal();
      syncCheckAll();
      // נשמור את מצב הסימון בכל שינוי
      saveSelectedIds(selectedIds);
    };
  });

  list.querySelectorAll<HTMLButtonElement>("button[data-act]").forEach(btn => {
    btn.onclick = (e: MouseEvent) => {
      const el = e.currentTarget as HTMLButtonElement;
      const id = el.dataset.id!;
      const act = el.dataset.act!; // plus | minus | remove
      changeQty(id, act);
    };
  });

  // טקסט מצב
  selectedCount.textContent = `נבחרו ${selectedIds.size} פריטים`;
  updateTotal();
  syncCheckAll();
}

function syncCheckAll(): void {
  const checkAll = document.querySelector<HTMLInputElement>("#check-all");
  const cart = loadCart();
  if (!checkAll) return;
  checkAll.checked = selectedIds.size > 0 && selectedIds.size === cart.length;
}

function itemHTML(i: RenderCartItem, checked: boolean): string {
  return `
    <li class="cart-item" data-id="${i.productId}">
      <label class="sel">
        <input type="checkbox" data-id="${i.productId}" ${checked ? "checked" : ""} aria-label="בחר מוצר" />
      </label>
      <div class="thumb" style="background-image:url('${i.product.imageUrl}')" aria-hidden="true"></div>
      <div class="info">
        <div class="title">${i.product.name}</div>
        <div class="price">${priceToText(i.product.price)}</div>
        ${i.product.stock>0 && i.product.stock<=5 ? `<div class="stock-note warn">נותרו ${i.product.stock} יח׳ במלאי</div>` : (i.product.stock<=0 ? `<div class="stock-note out">אזל מהמלאי</div>` : "")}
      </div>
      <div class="qty">
        <button class="btn-qty" data-id="${i.productId}" data-act="minus" aria-label="הפחת כמות">−</button>
        <span class="val" aria-live="polite">${i.qty}</span>
        <button class="btn-qty" data-id="${i.productId}" data-act="plus" aria-label="הוסף כמות">+</button>
      </div>
      <div class="line-total">${priceToText(i.product.price * i.qty)}</div>
      <button class="btn-remove" data-id="${i.productId}" data-act="remove" aria-label="הסר">×</button>
    </li>
  `;
}

function changeQty(productId: string, act: string): void {
  const cart = loadCart();
  const idx = cart.findIndex(c => c.productId === productId);
  if (idx < 0) return;
  // מקסימום לפי מלאי נוכחי
  const live = getFromStorage<Product[]>("products") || allProducts;
  const prod = live.find(p => p.id === productId);
  const maxQty = Math.max(0, prod?.stock ?? Number.MAX_SAFE_INTEGER);
  if (act === "plus") cart[idx].qty = Math.min(maxQty, cart[idx].qty + 1);
  else if (act === "minus") cart[idx].qty = Math.max(1, Math.min(maxQty, cart[idx].qty - 1));
  else if (act === "remove") {
    cart.splice(idx, 1);
    selectedIds.delete(productId);
  }
  saveCart(cart);
  saveSelectedIds(selectedIds);
  render();
}

function updateTotal(): void {
  const totalEl = document.querySelector<HTMLSpanElement>("#total-sum");
  const sumItemsEl = document.querySelector<HTMLSpanElement>("#sum-items");
  const sumShipEl = document.querySelector<HTMLSpanElement>("#sum-shipping");
  const selectedCount = document.querySelector<HTMLDivElement>("#selected-count");
  if (!totalEl || !selectedCount) return;
  const items = mapCart(loadCart());
  const itemsTotal = items.filter(i => selectedIds.has(i.productId))
    .reduce((sum, i) => sum + i.product.price * i.qty, 0);
  const shipping = itemsTotal >= FREE_SHIPPING_THRESHOLD ? 0 : (itemsTotal > 0 ? SHIPPING_COST : 0);
  const total = itemsTotal + shipping;
  if (sumItemsEl) sumItemsEl.textContent = priceToText(itemsTotal);
  if (sumShipEl) sumShipEl.textContent = priceToText(shipping);
  totalEl.textContent = priceToText(total);
  selectedCount.textContent = `נבחרו ${selectedIds.size} פריטים`;

  // אם מודאל פתוח — עדכון גם שם
  const modal = document.getElementById("checkout-modal");
  if (modal && modal.classList.contains("open")) {
    const coSum = document.getElementById("co-sum");
    const coItems = document.getElementById("co-items");
    const coShip = document.getElementById("co-ship");
    const coCount = document.getElementById("co-count");
    const coBadge = document.getElementById("co-badge");
    if (coSum) coSum.textContent = priceToText(total);
    if (coItems) coItems.textContent = priceToText(itemsTotal);
    if (coShip) coShip.textContent = priceToText(shipping);
    if (coCount) coCount.textContent = String(selectedIds.size);
    if (coBadge) {
      if (shipping === 0 && itemsTotal > 0) {
        coBadge.textContent = "משלוח חינם";
        coBadge.classList.add("good");
      } else if (itemsTotal === 0) {
        coBadge.textContent = "";
        coBadge.classList.remove("good");
      } else {
        const diff = Math.max(0, FREE_SHIPPING_THRESHOLD - itemsTotal);
        coBadge.textContent = `משלוח חינם מעל ₪${FREE_SHIPPING_THRESHOLD} (חסר ₪${diff.toFixed(2)})`;
        coBadge.classList.remove("good");
      }
    }
  }
}

function openCheckout(): void {
  const modal = document.getElementById("checkout-modal")!;
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  // Update summary cards
  try {
    const chosen = mapCart(loadCart()).filter(i => selectedIds.has(i.productId));
    const count = chosen.length;
    const itemsTotal = chosen.reduce((s, i) => s + i.product.price * i.qty, 0);
    const shipping = itemsTotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_COST;
    const total = itemsTotal + shipping;
    const sumEl = document.getElementById("co-sum");
    const cntEl = document.getElementById("co-count");
    const itemsEl = document.getElementById("co-items");
    const shipEl = document.getElementById("co-ship");
    const badge = document.getElementById("co-badge");
    if (sumEl) sumEl.textContent = `₪${total.toFixed(2)}`;
    if (cntEl) cntEl.textContent = String(count);
    if (itemsEl) itemsEl.textContent = `₪${itemsTotal.toFixed(2)}`;
    if (shipEl) shipEl.textContent = `₪${shipping.toFixed(2)}`;
    if (badge) {
      if (shipping === 0) {
        badge.textContent = "משלוח חינם";
        badge.classList.add("good");
      } else {
        const diff = Math.max(0, FREE_SHIPPING_THRESHOLD - itemsTotal);
        badge.textContent = `משלוח חינם מעל ₪${FREE_SHIPPING_THRESHOLD} (חסר ₪${diff.toFixed(2)})`;
        badge.classList.remove("good");
      }
    }
  } catch {}
  // Prefill address from profile
  const session = getSession();
  if (session) {
    try {
      const users = getFromStorage<User[]>(STORAGE_KEYS.USERS) || [];
      const u = users.find(x => x.id === session.id || x.email === session.email) as (User | undefined);
      const addr = u?.address ?? {};
      const phone = u?.phone ?? "";
      const phoneEl = document.getElementById("addr-phone") as HTMLInputElement | null;
      const street = document.getElementById("addr-street") as HTMLInputElement | null;
      const house = document.getElementById("addr-house") as HTMLInputElement | null;
      const city = document.getElementById("addr-city") as HTMLInputElement | null;
      const zip = document.getElementById("addr-zip") as HTMLInputElement | null;
      if (phoneEl) phoneEl.value = phone;
      if (street) street.value = addr.street || "";
      if (house) house.value = addr.houseNumber || "";
      if (city) city.value = addr.city || "";
      if (zip) zip.value = addr.zip || "";
    } catch {}
  }
  // mask phone while typing
  const phoneEl = document.getElementById("addr-phone") as HTMLInputElement | null;
  if (phoneEl) {
    phoneEl.oninput = () => { phoneEl.value = formatILPhone(phoneEl.value); };
  }
}
function closeCheckout(): void {
  const modal = document.getElementById("checkout-modal")!;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

function init(): void {
  const checkAll = document.querySelector<HTMLInputElement>("#check-all");
  if (checkAll) {
    checkAll.onclick = () => {
      const items = loadCart();
      if (checkAll.checked) selectedIds = new Set(items.map(i => i.productId));
      else selectedIds.clear();
      render();
    };
  }

  const checkoutBtn = document.getElementById("checkout-btn") as HTMLButtonElement | null;
  if (checkoutBtn) {
    checkoutBtn.onclick = () => {
      const session = getSession();
      if (!session) {
        // נדרוש התחברות לפני תשלום ונחזיר לעמוד הקודם לאחר מכן
        alert("יש להתחבר לפני ביצוע תשלום.");
        location.href = "/pages/login.html";
        return;
      }
      openCheckout();
    };
  }

  // מודאל תשלום
  const modal = document.getElementById("checkout-modal");
  modal?.querySelectorAll<HTMLElement>("[data-close]").forEach(el => {
    el.onclick = () => closeCheckout();
  });
  const form = document.getElementById("payment-form") as HTMLFormElement | null;
  if (form) {
    form.onsubmit = (e: SubmitEvent) => {
      e.preventDefault();
      const errBox = document.getElementById("pay-errors") as HTMLDivElement | null;
      if (errBox) { errBox.textContent = ""; errBox.classList.remove("show"); }
      const chosen = mapCart(loadCart()).filter(i => selectedIds.has(i.productId));
      if (!chosen.length) {
        if (errBox) { errBox.textContent = "נא לבחור פריטים לתשלום."; errBox.classList.add("show"); }
        return;
      }
      // בשלב זה הייתה מתבצעת בקשת תשלום לשרת. אנו מבצעים סימולציה פשוטה.
      // 1) נוודא שיש משתמש מחובר (דרישת פרויקט להזמנה)
      const session = getCurrentUser();
      if (!session) {
        if (errBox) { errBox.textContent = "יש להתחבר לפני ביצוע תשלום."; errBox.classList.add("show"); }
        return;
      }
      // 1.1) כתובת חובה לפני תשלום
      const phone = (document.getElementById("addr-phone") as HTMLInputElement | null)?.value.trim() || "";
      const street = (document.getElementById("addr-street") as HTMLInputElement | null)?.value.trim() || "";
      const house = (document.getElementById("addr-house") as HTMLInputElement | null)?.value.trim() || "";
      const city = (document.getElementById("addr-city") as HTMLInputElement | null)?.value.trim() || "";
      const zip = (document.getElementById("addr-zip") as HTMLInputElement | null)?.value.trim() || "";
      // ניקוי מצבי שגיאה קודמים
      ["addr-phone","addr-street","addr-house","addr-city","addr-zip"].forEach(id => document.getElementById(id)?.classList.remove("invalid"));
      // בדיקת טלפון ישראלי בסיסי: מתחיל ב-0, 9-10 ספרות, מאפשר רווח/מקף
      const phoneOk = /^0\d([ -]?\d){8,9}$/.test(phone);
      if (!phoneOk) {
        document.getElementById("addr-phone")?.classList.add("invalid");
        if (errBox) { errBox.textContent = "מספר טלפון לא תקין. יש להזין בפורמט 05x-xxxxxxx/05xxxxxxxx"; errBox.classList.add("show"); }
        return;
      }
      if (!street || !house || !city || !zip) {
        if (!street) document.getElementById("addr-street")?.classList.add("invalid");
        if (!house) document.getElementById("addr-house")?.classList.add("invalid");
        if (!city) document.getElementById("addr-city")?.classList.add("invalid");
        if (!zip) document.getElementById("addr-zip")?.classList.add("invalid");
        if (errBox) { errBox.textContent = "נא למלא כתובת מלאה למשלוח: רחוב, מספר בית, עיר ומיקוד."; errBox.classList.add("show"); errBox.scrollIntoView({behavior:'smooth', block:'center'}); }
        return;
      }
      // נשמור את הכתובת בפרופיל המשתמש לפני יצירת הזמנה
      try {
        const users = getFromStorage<User[]>(STORAGE_KEYS.USERS) || [];
        const idx = users.findIndex(u => u.id === session.id || u.email === session.email);
        if (idx >= 0) {
          const prev = users[idx];
          const updated: User = {
            ...prev,
            phone,
            address: { street, houseNumber: house, city, zip }
          };
          users[idx] = updated;
          saveToStorage(STORAGE_KEYS.USERS, users);
        }
      } catch {}
      // 2) נמיר את הפריטים הנבחרים למבנה OrderItem מוקלד
      const orderItems: OrderItem[] = chosen.map(c => ({ id: c.productId, name: c.product.name, qty: c.qty, price: c.product.price }));
      // 2.1) בדיקת מלאי מול ה-SSOT
      const liveProducts = getProducts();
      const insufficient = orderItems.find(it => {
        const p = liveProducts.find(pp => pp.id === it.id);
        return !p || it.qty > (p.stock || 0);
      });
      if (insufficient) {
        if (errBox) {
          const p = liveProducts.find(pp => pp.id === insufficient.id);
          const left = p?.stock ?? 0;
          errBox.textContent = `המלאי למוצר "${insufficient.name}" אינו מספיק. נותרו ${left} יח׳.`;
          errBox.classList.add("show");
          errBox.scrollIntoView({behavior:'smooth', block:'center'});
        }
        return;
      }
      // 3) נחשב סה"כ
      const itemsTotal = orderItems.reduce((s, it) => s + it.price * it.qty, 0);
      const shipping = itemsTotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_COST;
      const total = itemsTotal + shipping;
      // 4) נרכיב הזמנה מוקלדת (SSOT - תתווסף למערך orders בלוקל סטורג׳)
      const order: Order = {
        id: makeOrderId(),
        userId: session.id,
        userEmail: session.email,
        items: orderItems,
        total,
        createdAt: Date.now(),
        status: "paid",
      };
      // 5) הפחתת מלאי בפועל
      const updatedProducts = liveProducts.map(p => {
        const line = orderItems.find(it => it.id === p.id);
        return line ? { ...p, stock: Math.max(0, (p.stock||0) - line.qty) } : p;
      });
      saveProducts(updatedProducts);
      const all = getOrders();
      all.push(order);
      saveOrders(all);
      // 5) ננקה מן העגלה את הפריטים ששולמו ונאפס בחירה
      const rest = loadCart().filter(c => !selectedIds.has(c.productId));
      saveCart(rest);
      selectedIds.clear();
      saveSelectedIds(selectedIds);
      // 6) ניווט לעמוד אישור עם מזהה ההזמנה לשחזור
      window.location.href = `/pages/confirm.html?id=${encodeURIComponent(order.id)}`;
    };
  }

  render();
}

document.addEventListener("DOMContentLoaded", init);

// ============ helpers ============
function formatILPhone(input: string): string {
  const d = input.replace(/\D+/g, "");
  if (!d.startsWith("0")) return d; // require leading zero
  // cellular: 05x-xxxxxxx (10 digits)
  if (d.startsWith("05")) {
    if (d.length <= 3) return d;
    return d.slice(0,3) + "-" + d.slice(3, 10);
  }
  // landline: 02/03/04/08/09 (2-digit area) else 3-digit area
  const twoArea = ["02","03","04","08","09"];
  const areaLen = twoArea.includes(d.slice(0,2)) ? 2 : 3;
  if (d.length <= areaLen) return d;
  return d.slice(0, areaLen) + "-" + d.slice(areaLen, 10);
}

