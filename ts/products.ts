import { getFromStorage, saveToStorage, getCategories } from "./initData.js";
import { products as seedProducts, type Product } from "../data/products.js";
import type { User, CartItem } from "../data/users";

interface Filters {
  inStockOnly?: boolean;
  saleOnly?: boolean; // badge "מבצע"
  minPrice?: number;
  maxPrice?: number;
  search: string;
  categories?: string[]; // normalized product category names
}

function renderPagination(total: number, totalPages: number): void {
  const grid = document.getElementById("products-grid");
  if (!grid) return;
  let pager = document.getElementById("products-pager");
  if (!pager) {
    pager = document.createElement("nav");
    pager.id = "products-pager";
    pager.setAttribute("role", "navigation");
    pager.setAttribute("aria-label", "דפדוף מוצרים");
    grid.parentElement?.appendChild(pager);
  }
  const makeBtn = (label: string, page: number, disabled = false, current = false) => `
    <button class="page-btn${current?" current":""}" data-page="${page}" ${disabled?"disabled aria-disabled=\"true\"":""} ${current?"aria-current=\"page\"":""}>${label}</button>`;
  const prev = makeBtn("‹ הקודם", Math.max(1, currentPage-1), currentPage===1);
  const next = makeBtn("הבא ›", Math.min(totalPages, currentPage+1), currentPage===totalPages);
  // מספרי עמודים: עד 5 כפתורים סביב העמוד הנוכחי
  const range: number[] = [];
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, start + 4);
  for (let p = Math.max(1, end - 4); p <= end; p++) range.push(p);
  const nums = range.map(p => makeBtn(String(p), p, false, p===currentPage)).join("");
  const info = `<span class="page-info">מציג ${(currentPage-1)*PAGE_SIZE+1}–${Math.min(currentPage*PAGE_SIZE,total)} מתוך ${total}</span>`;
  pager.innerHTML = `<div class="pagination">${prev}<div class="pages">${nums}</div>${next}${info}</div>`;
  pager.querySelectorAll<HTMLButtonElement>("button.page-btn").forEach(btn => {
    btn.onclick = () => {
      const p = parseInt(btn.getAttribute("data-page") || "1", 10);
      if (!isNaN(p) && p !== currentPage) {
        currentPage = p; writePageToUrl(currentPage); renderProducts();
      }
    };
  });
}

type SortOption = "price-asc" | "price-desc" | "name-asc" | "name-desc";

// שימוש בטיפוס CartItem המשותף מה-Users

const STORAGE_KEYS = {
  USERS: "users",
  CURRENT_USER: "currentUser",
  GUEST_CART: "cart",
};

let allProducts: Product[] = [];
let filters: Filters = { inStockOnly: false, saleOnly: false, search: "" };
let sortOption: SortOption = "price-asc"; // ברירת מחדל: מחיר
let searchDebounceId: number | undefined;
let promoIntervalId: number | undefined;
let currentPage = 1;
const PAGE_SIZE = 20;
let urlCat: string | null = null; // normalized product category name

function normalizeCategoryParam(raw: string | null): string | null {
  if (!raw) return null;
  const r = decodeURIComponent(raw).trim();
  const aliases: Record<string, string> = {
    "מאפי בסיס": "מאפי בסיס",
    "רטבים ומילויים": "רטבים ומילויים",
    "קישוטים": "צבעי מאכל וקישוטים",
    "צבעי מאכל וקישוטים": "צבעי מאכל וקישוטים",
    "מרכיבים": "חומרי גלם מיוחדים",
    "חומרי גלם": "חומרי גלם מיוחדים",
    "חומרי גלם מיוחדים": "חומרי גלם מיוחדים",
    "כלים לאפיה": "כלים לאפיה",
    "כלים לאפייה": "כלים לאפיה",
    "חד פעמי": "חד פעמי",
  };
  return aliases[r] || r;
}

function catIdToCategoryName(id: string | null): string | null {
  if (!id) return null;
  const map: Record<string, string> = {
    base: "מאפי בסיס",
    fillings: "רטבים ומילויים",
    decor: "צבעי מאכל וקישוטים",
    ingredients: "חומרי גלם מיוחדים",
    tools: "כלים לאפיה",
    disposables: "חד פעמי",
  };
  return map[id] || null;
}

function readPageFromUrl(): number {
  try {
    const u = new URL(window.location.href);
    const p = parseInt(u.searchParams.get("page") || "1", 10);
    return isNaN(p) || p < 1 ? 1 : p;
  } catch { return 1; }
}

function writePageToUrl(page: number): void {
  try {
    const u = new URL(window.location.href);
    u.searchParams.set("page", String(page));
    history.replaceState(null, "", u.toString());
  } catch {}
}

// Init
document.addEventListener("DOMContentLoaded", () => {
  const live = getFromStorage<Product[]>("products") || seedProducts;
  allProducts = live.slice();
  currentPage = readPageFromUrl();
  try {
    const u = new URL(window.location.href);
    const cid = u.searchParams.get("catId");
    const byId = catIdToCategoryName(cid);
    if (byId) {
      urlCat = byId;
    } else {
      const c = u.searchParams.get("cat");
      urlCat = normalizeCategoryParam(c);
    }
  } catch { urlCat = null; }
  // אם יש קטגוריה ב-URL נאתחל את הצ'קבוקס המתאים כברירת מחדל
  if (urlCat) {
    filters.categories = [urlCat];
  }
  // אתחול גבולות טווח מחיר לפי המוצרים בפועל
  const prices = allProducts.map(p => p.price);
  const minP = Math.floor(Math.min(...prices));
  const maxP = Math.ceil(Math.max(...prices));
  const minRange = document.getElementById("min-range") as HTMLInputElement | null;
  const maxRange = document.getElementById("max-range") as HTMLInputElement | null;
  if (minRange && maxRange) {
    minRange.min = String(minP);
    minRange.max = String(maxP);
    maxRange.min = String(minP);
    maxRange.max = String(maxP);
    minRange.value = String(minP);
    maxRange.value = String(maxP);
  }
  initToolbar();
  initSidebar();
  renderProducts();
  startPromoBanner();
});

window.addEventListener("beforeunload", () => {
  if (promoIntervalId) window.clearInterval(promoIntervalId);
  if (searchDebounceId) window.clearTimeout(searchDebounceId);
});

function initToolbar(): void {
  const searchInput = document.getElementById("products-search") as HTMLInputElement | null;
  const sortSelect = document.getElementById("sort-select") as HTMLSelectElement | null;
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      if (searchDebounceId) window.clearTimeout(searchDebounceId);
      searchDebounceId = window.setTimeout(() => {
        filters.search = searchInput.value.trim();
        currentPage = 1;
        writePageToUrl(currentPage);
        renderProducts();
      }, 250);
    });
  }
  if (sortSelect) {
    sortSelect.value = sortOption;
    sortSelect.addEventListener("change", () => {
      sortOption = sortSelect.value as SortOption;
      currentPage = 1;
      writePageToUrl(currentPage);
      renderProducts();
    });
  }
}

function initSidebar(): void {
  // מסנני מצב: במלאי בלבד + מבצע בלבד
  const list = document.getElementById("filter-categories");
  if (list) {
    const cats = getCategories();
    // מסנני מצב (במלאי/מבצע) — תמיד מוצגים
    const stateFilters = `
      <li>
        <label>
          <input type="checkbox" id="f-instock" ${filters.inStockOnly?"checked":""}/> זמין במלאי בלבד
        </label>
      </li>
      <li>
        <label>
          <input type="checkbox" id="f-sale" ${filters.saleOnly?"checked":""}/> מבצע בלבד
        </label>
      </li>`;

    if (urlCat) {
      // נכנסו מקטגוריה: מציגים רק מסנני מצב
      list.innerHTML = stateFilters;
    } else {
      // אין קטגוריה ב-URL: מציגים גם צ'קבוקסי קטגוריות
      const catChecks = cats
        .map(c => {
          const norm = normalizeCategoryParam(c.name) || c.name;
          const checked = (filters.categories || []).includes(norm) ? "checked" : "";
          return `
            <li>
              <label>
                <input type=\"checkbox\" class=\"f-cat\" value=\"${norm}\" ${checked}/> ${c.name}
              </label>
            </li>`;
        }).join("");
      list.innerHTML = catChecks + stateFilters;

      // אירועי צ'קבוקסים לקטגוריות
      const getSelectedCats = (): string[] => Array.from(list.querySelectorAll<HTMLInputElement>(".f-cat")).filter(cb=>cb.checked).map(cb=>cb.value);
      list.querySelectorAll<HTMLInputElement>(".f-cat").forEach(cb => {
        cb.addEventListener("change", () => {
          filters.categories = getSelectedCats();
          // ברגע שמשתמש בוחר בקטגוריות ידניות — מתעלמים מה-URL
          urlCat = null;
          currentPage = 1;
          writePageToUrl(currentPage);
          renderProducts();
        });
      });
    }

    // אירועי מסנני מצב
    const inStock = list.querySelector<HTMLInputElement>("#f-instock");
    const sale = list.querySelector<HTMLInputElement>("#f-sale");
    inStock?.addEventListener("change", () => { filters.inStockOnly = !!inStock.checked; currentPage = 1; writePageToUrl(currentPage); renderProducts(); });
    sale?.addEventListener("change", () => { filters.saleOnly = !!sale.checked; currentPage = 1; writePageToUrl(currentPage); renderProducts(); });
  }

  const minIpt = document.getElementById("min-price") as HTMLInputElement | null;
  const maxIpt = document.getElementById("max-price") as HTMLInputElement | null;
  const minRange = document.getElementById("min-range") as HTMLInputElement | null;
  const maxRange = document.getElementById("max-range") as HTMLInputElement | null;
  minIpt?.addEventListener("change", () => {
    const v = parseFloat(minIpt.value);
    filters.minPrice = isNaN(v) ? undefined : v;
    if (minRange) {
      const val = isNaN(v) ? minRange.min : String(Math.max(parseFloat(minRange.min), Math.min(v, parseFloat(minRange.max))));
      minRange.value = val;
      if (maxRange && parseFloat(minRange.value) > parseFloat(maxRange.value)) {
        maxRange.value = minRange.value;
      }
    }
    currentPage = 1; writePageToUrl(currentPage); renderProducts();
  });
  maxIpt?.addEventListener("change", () => {
    const v = parseFloat(maxIpt.value);
    filters.maxPrice = isNaN(v) ? undefined : v;
    if (maxRange) {
      const val = isNaN(v) ? maxRange.max : String(Math.max(parseFloat(maxRange.min), Math.min(v, parseFloat(maxRange.max))));
      maxRange.value = val;
      if (minRange && parseFloat(minRange.value) > parseFloat(maxRange.value)) {
        minRange.value = maxRange.value;
      }
    }
    renderProducts();
  });

  // סנכרון מה-slider לשדות ולפילטרים
  minRange?.addEventListener("input", () => {
    if (minIpt) minIpt.value = minRange.value;
    if (maxRange && parseFloat(minRange.value) > parseFloat(maxRange.value)) {
      maxRange.value = minRange.value;
      if (maxIpt) maxIpt.value = maxRange.value;
    }
    filters.minPrice = parseFloat(minRange.value);
    currentPage = 1; writePageToUrl(currentPage); renderProducts();
  });
  maxRange?.addEventListener("input", () => {
    if (maxIpt) maxIpt.value = maxRange.value;
    if (minRange && parseFloat(minRange.value) > parseFloat(maxRange.value)) {
      minRange.value = maxRange.value;
      if (minIpt) minIpt.value = minRange.value;
    }
    filters.maxPrice = parseFloat(maxRange.value);
    currentPage = 1;
    writePageToUrl(currentPage);
    renderProducts();
  });

  const resetBtn = document.getElementById("reset-filters");
  resetBtn?.addEventListener("click", () => {
    filters = { inStockOnly: false, saleOnly: false, search: "", categories: [] };
    const searchEl = document.getElementById("products-search") as HTMLInputElement | null;
    if (searchEl) searchEl.value = "";
    const sortEl = document.getElementById("sort-select") as HTMLSelectElement | null;
    if (sortEl) sortEl.value = sortOption;
    document.querySelectorAll<HTMLInputElement>("#filter-categories input[type=checkbox]").forEach(cb => { cb.checked = false; });
    const minEl = document.getElementById("min-price") as HTMLInputElement | null;
    if (minEl) minEl.value = "";
    const maxEl = document.getElementById("max-price") as HTMLInputElement | null;
    if (maxEl) maxEl.value = "";
    const minR = document.getElementById("min-range") as HTMLInputElement | null;
    const maxR = document.getElementById("max-range") as HTMLInputElement | null;
    if (minR && maxR) {
      minR.value = minR.min;
      maxR.value = maxR.max;
    }
    currentPage = 1; writePageToUrl(currentPage); renderProducts();
  });
}

function countByCategory(arr: Product[]): Record<string, number> {
  return arr.reduce<Record<string, number>>((acc, p) => {
    acc[p.category] = (acc[p.category] || 0) + 1;
    return acc;
  }, {});
}

function applyFilters(arr: Product[]): Product[] {
  return arr.filter(p => {
    const hasCatSelection = (filters.categories && filters.categories.length>0);
    if (hasCatSelection) {
      if (!filters.categories!.includes(p.category)) return false;
    } else if (urlCat) {
      if (p.category !== urlCat) return false;
    }
    if (filters.inStockOnly && !(p.stock > 0)) return false;
    if (filters.saleOnly && !(p.badges||[]).includes("מבצע")) return false;
    if (filters.minPrice != null && p.price < filters.minPrice) return false;
    if (filters.maxPrice != null && p.price > filters.maxPrice) return false;
    if (filters.search) {
      const q = filters.search.toLowerCase();
      if (!p.name.toLowerCase().includes(q) && !p.description.toLowerCase().includes(q)) return false;
    }
    return true;
  });
}

function applySort(arr: Product[]): Product[] {
  const copy = arr.slice();
  switch (sortOption) {
    case "price-asc":
      copy.sort((a, b) => a.price - b.price); break;
    case "price-desc":
      copy.sort((a, b) => b.price - a.price); break;
    case "name-asc":
      copy.sort((a, b) => a.name.localeCompare(b.name)); break;
    case "name-desc":
      copy.sort((a, b) => b.name.localeCompare(a.name)); break;
  }
  return copy;
}

function renderProducts(): void {
  const grid = document.getElementById("products-grid");
  if (!grid) return;
  // רענון מלאי חי מכל רכישה קודמת
  const live = getFromStorage<Product[]>("products");
  if (live && live.length) allProducts = live.slice();
  const filtered = applySort(applyFilters(allProducts));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  currentPage = Math.min(Math.max(1, currentPage), totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const end = start + PAGE_SIZE;
  const pageItems = filtered.slice(start, end);
  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state" role="status">לא נמצאו מוצרים תואמים. נסו לשנות את החיפוש או המסננים.</div>`;
    return;
  }
  grid.innerHTML = pageItems.map(cardHTML).join("");

  renderPagination(total, totalPages);

  // חיבור אירועים אחרי רינדור
  grid.querySelectorAll<HTMLElement>(".product-card").forEach(card => {
    card.addEventListener("click", (e) => {
      const target = e.target as HTMLElement;
      const pid = card.getAttribute("data-id")!;
      if (target.closest(".btn-add")) {
        e.preventDefault();
        e.stopPropagation();
        addToCart(pid, 1);
        showToast("המוצר נוסף לעגלה ✓");
        // עדכון ההדר
        window.dispatchEvent(new Event("pageshow"));
        return;
      }
      openModal(pid);
    });
  });
}

function priceToText(n: number): string {
  return `₪${n.toFixed(2)}`;
}

function cardHTML(p: Product): string {
  return `
    <article class="product-card card" data-id="${p.id}" tabindex="0" aria-label="${p.name}">
      <div class="thumb" style="background-image:url('${p.imageUrl}')">
        ${p.badges && p.badges.length ? `<div class=\"badges\">${p.badges.map(b => `<span class=\"badge\" data-type=\"${b}\">${b}</span>`).join("")}</div>` : ""}
      </div>
      <div class="card-body">
        <h4 class="title">${p.name}</h4>
        ${p.subtitle ? `<div class=\"subtitle\">${p.subtitle}</div>` : ""}
        <div class="price">${priceToText(p.price)}</div>
        ${p.stock>0 && p.stock<=5 ? `<div class=\"stock-note warn\">נותרו ${p.stock} יח׳ במלאי</div>` : (p.stock<=0 ? `<div class=\"stock-note out\">אזל מהמלאי</div>` : "")}
        <div class="actions">
          <button class="btn-primary btn-add" aria-label="הוסף לעגלה" ${p.stock<=0?"disabled": ""}>${p.stock<=0?"אזל במלאי":"להוסיף לעגלה"}</button>
          <button class="btn-outline" aria-label="פרטי המוצר">פרטים</button>
        </div>
      </div>
    </article>
  `;
}

function openModal(productId: string): void {
  const modal = document.getElementById("product-modal")!;
  const body = document.getElementById("modal-body")!;
  const p = allProducts.find(x => x.id === productId)!;
  body.innerHTML = `
    <div class="modal-product">
      <div class="modal-thumb" style="background-image:url('${p.imageUrl}')"></div>
      <div class="modal-info">
        <h3>${p.name}</h3>
        <p>${p.description}</p>
        <div class="price">${priceToText(p.price)}</div>
        <div class="form-hint">${p.stock>0?`נותרו ${p.stock} יח׳ במלאי`:`אזל מהמלאי`}</div>
        <label>כמות: <input id="modal-qty" type="number" min="1" ${p.stock>0?`max="${p.stock}" value="1"`:`value="0" disabled`} /></label>
        <button id="modal-add" class="btn-primary" ${p.stock<=0?"disabled":""}>להוסיף לעגלה</button>
      </div>
    </div>
  `;
  modal.setAttribute("aria-hidden", "false");
  modal.classList.add("open");

  const closeElems = modal.querySelectorAll<HTMLElement>("[data-close], .modal-close");
  closeElems.forEach(el => el.addEventListener("click", () => closeModal()));
  document.addEventListener("keydown", onEscClose);

  const addBtn = document.getElementById("modal-add")!;
  addBtn.addEventListener("click", () => {
    const qtyIpt = document.getElementById("modal-qty") as HTMLInputElement;
    const qty = Math.max(1, parseInt(qtyIpt.value || "1", 10));
    addToCart(productId, qty);
    showToast("המוצר נוסף לעגלה ✓");
    window.dispatchEvent(new Event("pageshow"));
    closeModal();
  });
}

function closeModal(): void {
  const modal = document.getElementById("product-modal")!;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.removeEventListener("keydown", onEscClose);
}

function onEscClose(e: KeyboardEvent): void {
  if (e.key === "Escape") closeModal();
}

function getCurrentUser(): User | null {
  const raw = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
  return raw ? JSON.parse(raw) as User : null;
}

function addToCart(productId: string, qty: number): void {
  const list = (getFromStorage<Product[]>("products") || allProducts);
  const prod = list.find(p => p.id === productId);
  const stock = prod?.stock ?? Number.MAX_SAFE_INTEGER;
  const current = getCurrentUser();
  if (!current) {
    // עגלת אורח
    const guest: CartItem[] = getFromStorage<CartItem[]>(STORAGE_KEYS.GUEST_CART) || [];
    const idx = guest.findIndex(i => i.productId === productId);
    const existing = idx>=0 ? guest[idx].qty : 0;
    const nextQty = Math.min(existing + qty, stock);
    if (idx >= 0) guest[idx].qty = nextQty; else guest.push({ productId, qty: Math.min(qty, stock) });
    if (nextQty < existing + qty) { showToast("כמות הוגבלה לפי מלאי זמין"); }
    saveToStorage(STORAGE_KEYS.GUEST_CART, guest);
    return;
  }
  // משתמש מחובר — עדכון בעותק users
  const users: User[] = getFromStorage<User[]>(STORAGE_KEYS.USERS) || [];
  const u = users.find(u => u.id === current.id || u.email === current.email);
  if (!u) return;
  // תמיכה בנתונים ישנים בהם cart ייתכן ולא קיים
  type MaybeCart = User & { cart?: CartItem[] };
  const uc = u as MaybeCart;
  const cart: CartItem[] = Array.isArray(uc.cart) ? uc.cart! : [];
  const idx = cart.findIndex(i => i.productId === productId);
  const existing = idx>=0 ? cart[idx].qty : 0;
  const nextQty = Math.min(existing + qty, stock);
  if (idx >= 0) cart[idx].qty = nextQty; else cart.push({ productId, qty: Math.min(qty, stock) });
  if (nextQty < existing + qty) { showToast("כמות הוגבלה לפי מלאי זמין"); }
  (u as unknown as { cart: CartItem[] }).cart = cart;
  saveToStorage(STORAGE_KEYS.USERS, users);
}

function showToast(msg: string): void {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  const id = window.setTimeout(() => {
    el.classList.remove("show");
  }, 1800);
  // ניקוי אם מופעל שוב מהר
  el.addEventListener("mouseenter", () => window.clearTimeout(id), { once: true });
}

function startPromoBanner(): void {
  const el = document.getElementById("promo-banner");
  if (!el) return;
  const messages = [
    "משלוח חינם מעל ₪150",
    "10% הנחה על כל התבניות היום",
    "מבצע שבועי: קונים 2 מוצרים מקטגוריית בסיס ומקבלים 5% הנחה",
  ];
  let i = 0;
  const render = () => {
    el.textContent = messages[i % messages.length];
    i++;
  };
  render();
  promoIntervalId = window.setInterval(render, 4000);
}
