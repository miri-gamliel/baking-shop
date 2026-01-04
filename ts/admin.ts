import { getUsers, saveUsers, getProducts, saveProducts, getCategories, getOrders, saveOrders, getCurrentUser, makeOrderId, type Order, type OrderStatus } from "./initData.js";
import type { User } from "../data/users";
import type { Product } from "../data/products";

// אתחול לוח הניהול: בדיקת הרשאות + הפעלת טאבים + רינדור תצוגות
function init(): void {
  const session = getCurrentUser();
  const panels = document.querySelector(".tab-panels");
  if (!panels) return;

  // הגנה בסיסית: רק מנהל רשאי לגשת
  if (!session || !session.isAdmin) {
    panels.innerHTML = '<div class="empty-state">אין לך הרשאה לצפות בעמוד זה.</div>';
    return;
  }

  setupTabs();
  renderUsersPanel();
}

// הפעלת טאבים (ARIA): עדכון aria-selected + hidden
function setupTabs(): void {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(".admin-tabs .tab-btn"));
  const panels = new Map<string, HTMLElement>();
  ["users", "products", "orders", "stats"].forEach(id => {
    const el = document.getElementById(`tab-${id}`) as HTMLElement | null;
    if (el) panels.set(id, el);
  });

  function activate(id: string): void {
    for (const btn of buttons) {
      const on = btn.dataset.tab === id;
      btn.setAttribute("aria-selected", on ? "true" : "false");
    }
    panels.forEach((panel, key) => {
      if (key === id) panel.removeAttribute("hidden"); else panel.setAttribute("hidden", "");
    });
    // רינדור Lazy של הטאב המבוקש
    if (id === "users") renderUsersPanel();
    if (id === "products") renderProductsPanel();
    if (id === "orders") renderOrdersPanel();
    if (id === "stats") renderStatsPanel();
  }

  buttons.forEach(btn => {
    btn.onclick = () => activate(btn.dataset.tab || "users");
  });
}

// =====================
// טאב משתמשים
// =====================
function renderUsersPanel(): void {
  const root = document.getElementById("tab-users");
  if (!root) return;
  const data = getUsers();
  root.innerHTML = `
    <table class="admin-table" aria-label="ניהול משתמשים">
      <thead>
        <tr>
          <th>אימייל</th>
          <th>מנהל?</th>
          <th>פעולות</th>
        </tr>
      </thead>
      <tbody>
        ${data.map(u => `
          <tr data-id="${u.id}">
            <td>${u.email}</td>
            <td>${u.isAdmin ? "כן" : "לא"}</td>
            <td class="admin-actions">
              <button class="btn-outline" data-act="${u.isAdmin ? "revoke" : "grant"}">${u.isAdmin ? "בטל ניהול" : "הפוך למנהל"}</button>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;

  root.querySelectorAll<HTMLButtonElement>('button[data-act]').forEach(btn => {
    btn.onclick = () => {
      const tr = btn.closest("tr");
      if (!tr) return;
      const id = tr.getAttribute("data-id")!;
      const users = getUsers();
      const idx = users.findIndex(u => u.id === id);
      if (idx === -1) return;
      const act = btn.getAttribute("data-act");
      users[idx].isAdmin = act === "grant";
      saveUsers(users);
      renderUsersPanel();
    };
  });
}

// =====================
// טאב מוצרים
// =====================
// Products toolbar state (kept simple in memory)
let prodSearch = "";
let prodCat = "";

function renderProductsPanel(): void {
  const root = document.getElementById("tab-products");
  if (!root) return;
  const items = getProducts();
  const cats = getCategories();
  // Toolbar with search and filter
  const toolbar = `
    <div class="admin-toolbar" role="region" aria-label="סרגל מוצרים">
      <input type="search" id="prod-search" placeholder="חיפוש שם מוצר" value="${escapeHtml(prodSearch)}" aria-label="חפש מוצר" />
      <select id="prod-cat" aria-label="סינון לפי קטגוריה">
        <option value="">כל הקטגוריות</option>
        ${cats.map(c => `<option value="${c.name}" ${prodCat===c.name?"selected":""}>${c.name}</option>`).join("")}
      </select>
      <span class="spacer"></span>
      <button class="btn-primary" id="prod-add">הוסף מוצר</button>
    </div>`;

  // Filtered list
  const filtered = items.filter(p => {
    const byName = p.name.toLowerCase().includes(prodSearch.toLowerCase());
    const byCat = !prodCat || p.category === prodCat;
    return byName && byCat;
  });

  const table = `
    <table class="admin-table" aria-label="ניהול מוצרים">
      <thead>
        <tr>
          <th>שם</th><th>מחיר</th><th>קטגוריה</th><th>תמונה</th><th>תגיות</th><th>מלאי</th><th>פעולות</th>
        </tr>
      </thead>
      <tbody>
        ${filtered.map(p => `
          <tr data-id="${p.id}">
            <td>${p.name}</td>
            <td>₪${p.price.toFixed(2)}</td>
            <td>${p.category}</td>
            <td><img src="${p.imageUrl}" alt="${p.name}" class="img-preview" onerror="this.style.display='none'"/></td>
            <td>${(p.badges||[]).map(b=>`<span class=\"badge\" data-type=\"${b}\">${b}</span>`).join(' ')}</td>
            <td>${typeof p.stock === 'number' ? p.stock : ''}</td>
            <td class="admin-actions">
              <button class="btn-outline" data-edit>עריכה</button>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>`;
  root.innerHTML = toolbar + table;

  // חיבור אירועי עריכה מטבלת המוצרים
  root.querySelectorAll<HTMLButtonElement>('button[data-edit]').forEach(btn => {
    btn.onclick = () => {
      const tr = btn.closest("tr");
      const id = tr?.getAttribute("data-id") || undefined;
      if (!id) return;
      openProductModal(id);
    };
  });

  // Toolbar events
  const s = root.querySelector<HTMLInputElement>("#prod-search");
  const c = root.querySelector<HTMLSelectElement>("#prod-cat");
  s && (s.oninput = () => { prodSearch = s.value; renderProductsPanel(); });
  c && (c.onchange = () => { prodCat = c.value; renderProductsPanel(); });
  const addBtn = root.querySelector<HTMLButtonElement>("#prod-add");
  addBtn && (addBtn.onclick = () => openProductModal());
}

// =====================
// טאב הזמנות
// =====================
function renderOrdersPanel(): void {
  const root = document.getElementById("tab-orders");
  if (!root) return;
  const orders = getOrders();
  if (!orders.length) {
    root.innerHTML = '<div class="empty-state">אין הזמנות להצגה.</div>';
    return;
  }
  // Toolbar filters
  const toolbar = `
    <div class="admin-toolbar" role="region" aria-label="סינון הזמנות">
      <label>סטטוס
        <select id="ord-status">
          <option value="">הכל</option>
          <option value="paid">שולם</option>
          <option value="shipping">במשלוח</option>
          <option value="delivered">נמסר</option>
          <option value="cancelled">בוטל</option>
        </select>
      </label>
      <label>מתאריך <input type="date" id="from-date"></label>
      <label>עד <input type="date" id="to-date"></label>
      <span class="spacer"></span>
    </div>`;

  root.innerHTML = toolbar + `<div id="orders-table"></div>`;

  const renderTable = () => {
    const statusSel = root.querySelector<HTMLSelectElement>("#ord-status");
    const from = root.querySelector<HTMLInputElement>("#from-date");
    const to = root.querySelector<HTMLInputElement>("#to-date");
    const status = statusSel?.value || "";
    const fromTs = from?.value ? Date.parse(from.value) : NaN;
    const toTs = to?.value ? Date.parse(to.value) + 24*60*60*1000 - 1 : NaN;
    const filtered = orders.filter(o => {
      const okStatus = !status || o.status === status;
      const okFrom = isNaN(fromTs) || o.createdAt >= fromTs;
      const okTo = isNaN(toTs) || o.createdAt <= toTs;
      return okStatus && okFrom && okTo;
    }).slice().sort((a,b)=>b.createdAt-a.createdAt);

    const rows = filtered.map(o => `
      <tr data-id="${o.id}">
        <td>${o.id}</td>
        <td>${new Date(o.createdAt).toLocaleString('he-IL')}</td>
        <td>${o.userEmail}</td>
        <td>
          <select class="ord-status" aria-label="שינוי סטטוס">
            ${["paid","shipping","delivered","cancelled"].map(s=>`<option value="${s}" ${o.status===s?"selected":""}>${labelStatus(s as OrderStatus)}</option>`).join("")}
          </select>
        </td>
        <td>₪${o.total.toFixed(2)}</td>
        <td class="admin-actions"><a class="btn-outline" href="/pages/confirm.html?id=${encodeURIComponent(o.id)}">פרטים</a></td>
      </tr>`).join("");

    const tableHtml = `
      <table class="admin-table" aria-label="ניהול הזמנות">
        <thead>
          <tr><th>#</th><th>תאריך</th><th>אימייל</th><th>סטטוס</th><th>סה"כ</th><th>פעולות</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;
    const container = root.querySelector("#orders-table")!;
    container.innerHTML = tableHtml;

    // bind status changes
    container.querySelectorAll<HTMLSelectElement>("select.ord-status").forEach(sel => {
      sel.onchange = () => {
        const tr = sel.closest("tr");
        const id = tr?.getAttribute("data-id");
        if (!id) return;
        const list = getOrders();
        const idx = list.findIndex(o=>o.id===id);
        if (idx>=0) {
          list[idx].status = sel.value as OrderStatus;
          saveOrders(list);
        }
      };
    });
  };

  root.querySelector<HTMLSelectElement>("#ord-status")!.onchange = renderTable;
  root.querySelector<HTMLInputElement>("#from-date")!.onchange = renderTable;
  root.querySelector<HTMLInputElement>("#to-date")!.onchange = renderTable;
  renderTable();
}

// Utility קטן: הימנעות מהזרקת HTML
function escapeHtml(s: string): string {
  return s.replace(/[&<>"]+/g, (c) => ({"&":"&amp;","<":"&lt;",
    ">":"&gt;","\"":"&quot;"}[c] as string));
}

document.addEventListener("DOMContentLoaded", init);

// =====================
// Modal utilities
// =====================
function openModal(html: string): void {
  const modal = document.getElementById("admin-modal");
  const body = document.getElementById("admin-modal-body");
  if (!modal || !body) return;
  body.innerHTML = html;
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  modal.querySelectorAll<HTMLElement>("[data-close]").forEach(el => el.onclick = closeModal);
}

function closeModal(): void {
  const modal = document.getElementById("admin-modal");
  const body = document.getElementById("admin-modal-body");
  if (!modal || !body) return;
  body.innerHTML = "";
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

// =====================
// Product modal with validation
// =====================
function openProductModal(editId?: string): void {
  const cats = getCategories();
  const list = getProducts();
  const editing = editId ? list.find(p=>p.id===editId) || null : null;

  const form = `
    <h3 id="admin-modal-title">${editing?"עריכת מוצר":"מוצר חדש"}</h3>
    <form class="admin-form" id="product-form" aria-label="טופס מוצר">
      <div class="row"><label for="p-name">שם</label><input id="p-name" required value="${editing?escapeHtml(editing.name):""}" minlength="2"></div>
      <div class="row"><label for="p-price">מחיר</label><input id="p-price" type="number" min="0.01" step="0.01" required value="${editing?editing.price:""}"></div>
      <div class="row"><label for="p-stock">מלאי</label><input id="p-stock" type="number" min="0" step="1" required value="${editing!=null?editing.stock:0}"></div>
      <div class="row"><label for="p-cat">קטגוריה</label>
        <select id="p-cat" required>
          ${cats.map(c => `<option value="${c.name}" ${editing && editing.category === c.name ? "selected" : ""}>${c.name}</option>`).join("")}
        </select>
      </div>
      <div class="row"><label for="p-imgurl">תמונת מוצר (URL או נתיב יחסי)</label><input id="p-imgurl" type="text" required placeholder="/images/xxx.jpg או images/xxx.jpg" value="${editing?escapeHtml(editing.imageUrl):""}"></div>
      <div class="row"><label>תצוגה</label><img id="p-preview" class="img-preview" src="${editing?escapeHtml(editing.imageUrl):""}" onerror="this.style.display='none'" alt="תצוגת תמונה"/></div>
      <div class="row"><label for="p-desc">תיאור</label><textarea id="p-desc" rows="3" required minlength="10">${editing?escapeHtml(editing.description):""}</textarea></div>
      <div class="row"><label for="p-sub">תת כותרת</label><input id="p-sub" type="text" value="${editing && editing.subtitle ? escapeHtml(editing.subtitle) : ""}"></div>
      <div class="row"><label>תגיות</label>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          ${(["מבצע","חדש","פופולרי"] as const).map(b=>{
            const checked = editing && editing.badges?.includes(b) ? 'checked' : '';
            const id = `badge-${b}`;
            return `<label style=\"display:inline-flex;align-items:center;gap:6px;\"><input type=\"checkbox\" id=\"${id}\" value=\"${b}\" ${checked}/> <span class=\"badge\" data-type=\"${b}\">${b}</span></label>`;
          }).join('')}
        </div>
      </div>
      <div style="display:flex; gap:8px;">
        <button class="btn-primary" type="submit">${editing?"שמירה":"הוספה"}</button>
        <button class="btn-outline" type="button" data-close>ביטול</button>
      </div>
    </form>`;

  openModal(form);

  // live preview
  const imgInput = document.getElementById("p-imgurl") as HTMLInputElement | null;
  const preview = document.getElementById("p-preview") as HTMLImageElement | null;
  if (imgInput && preview) {
    imgInput.oninput = () => { preview.src = imgInput.value; preview.style.display = imgInput.value ? "block" : "none"; };
  }

  // submit
  const formEl = document.getElementById("product-form") as HTMLFormElement | null;
  if (formEl) {
    formEl.onsubmit = (e: SubmitEvent) => {
      e.preventDefault();
      const name = (document.getElementById("p-name") as HTMLInputElement).value.trim();
      const price = Number((document.getElementById("p-price") as HTMLInputElement).value);
      const category = (document.getElementById("p-cat") as HTMLSelectElement).value;
      const stock = Math.max(0, Number((document.getElementById("p-stock") as HTMLInputElement).value));
      const imageUrl = (document.getElementById("p-imgurl") as HTMLInputElement).value.trim();
      const description = (document.getElementById("p-desc") as HTMLTextAreaElement).value.trim();
      const subtitle = (document.getElementById("p-sub") as HTMLInputElement).value.trim();
      const badges = Array.from(document.querySelectorAll<HTMLInputElement>('input[id^="badge-"]:checked')).map(x=>x.value as ("מבצע"|"חדש"|"פופולרי"));

      // Validations
      if (name.length < 2) { alert("שם מוצר חייב להיות באורך 2+ תווים"); return; }
      if (!(price > 0)) { alert("המחיר חייב להיות גדול מ-0"); return; }
      if (!(stock >= 0)) { alert("המלאי חייב להיות 0 או יותר"); return; }
      if (description.length < 10) { alert("תיאור חייב להיות באורך 10+ תווים"); return; }
      const isUrlOk = /(^\/?images\/.*\.(png|jpg|jpeg|webp|svg)$)|(^https?:\/\/)/i.test(imageUrl);
      if (!isUrlOk) { alert("קישור תמונה אינו תקין"); return; }

      const list = getProducts();
      if (editing) {
        const idx = list.findIndex(p => p.id === editing.id);
        if (idx >= 0) list[idx] = { ...list[idx], name, price, category, imageUrl, subtitle, description, badges, stock } as Product;
      } else {
        const id = `P-${Date.now()}`;
        const product: Product = { id, name, price, category, imageUrl, subtitle, description, badges, stock } as Product;
        list.push(product);
      }
      saveProducts(list);
      closeModal();
      renderProductsPanel();
    };
  }
}

// =====================
// Stats tab (simple charts)
function renderStatsPanel(): void {
  const root = document.getElementById("tab-stats");
  if (!root) return;
  const orders = getOrders();

  // שלד ותמיד כפתור דמו
  root.innerHTML = `
    <div class="admin-toolbar">
      <strong>סקירת ביצועים</strong>
      <span class="spacer"></span>
      <button class="btn-outline" id="gen-demo">ייצור נתוני דמו</button>
      <button class="btn-outline" id="clear-demo">ניקוי נתוני דמו</button>
    </div>
    <div id="stats-content"></div>`;

  const contentEl = root.querySelector('#stats-content') as HTMLElement;
  const setEmpty = (msg: string) => { contentEl.innerHTML = `<div class="empty-state">${msg}</div>`; };

  if (!orders.length) {
    setEmpty('אין נתוני הזמנות להצגה. ניתן ליצור דמו.');
  } else {
    try {
      const byStatus = orders.reduce<Record<string, number>>((acc, o) => {
        acc[o.status] = (acc[o.status] || 0) + o.total;
        return acc;
      }, {});
      const byDay = orders.reduce<Record<string, number>>((acc, o) => {
        const d = new Date(o.createdAt).toLocaleDateString('he-IL');
        acc[d] = (acc[d] || 0) + o.total;
        return acc;
      }, {});

      // נוסיף גם ספירת הזמנות לפי סטטוס ותצוגת קו למחזור יומי
      const byStatusCount = orders.reduce<Record<string, number>>((acc, o) => {
        acc[o.status] = (acc[o.status]||0) + 1;
        return acc;
      }, {});
      const days = Object.keys(byDay).sort((a,b)=> new Date(a).getTime()-new Date(b).getTime());

      contentEl.innerHTML = `
        <div class="charts">
          <div class="chart-card"><h4 class="chart-title">מחזור לפי סטטוס</h4><canvas id="chart-status" width="480" height="260" aria-label="מחזור לפי סטטוס"></canvas></div>
          <div class="chart-card"><h4 class="chart-title">כמות הזמנות לפי סטטוס</h4><canvas id="chart-status-count" width="480" height="260" aria-label="כמות לפי סטטוס"></canvas></div>
          <div class="chart-card" style="grid-column: 1/-1;"><h4 class="chart-title">מחזור יומי</h4><canvas id="chart-daily" width="980" height="300" aria-label="מחזור יומי"></canvas></div>
        </div>`;

      const statusLabels = Object.keys(byStatus);
      const statusColors = statusLabels.map(lbl => colorForStatus(lbl as OrderStatus));
      if (getChart()) {
        renderChartJsBar(document.getElementById('chart-status') as HTMLCanvasElement, 'מחזור לפי סטטוס', statusLabels, Object.values(byStatus), statusColors);
        renderChartJsBar(document.getElementById('chart-status-count') as HTMLCanvasElement, 'כמות הזמנות לפי סטטוס', Object.keys(byStatusCount), Object.values(byStatusCount), statusColors);
        renderChartJsLine(document.getElementById('chart-daily') as HTMLCanvasElement, 'מחזור יומי', days, days.map(d=>byDay[d]));
      } else {
        drawBarChart(document.getElementById('chart-status') as HTMLCanvasElement, statusLabels, Object.values(byStatus), { colors: statusColors });
        drawBarChart(document.getElementById('chart-status-count') as HTMLCanvasElement, Object.keys(byStatusCount), Object.values(byStatusCount), { colors: statusColors });
        drawLineChart(document.getElementById('chart-daily') as HTMLCanvasElement, days, days.map(d=>byDay[d]));
      }
    } catch {
      setEmpty('שגיאה בעת יצירת התרשימים');
    }
  }

  // יצירת נתוני דמו
  const demoBtn = root.querySelector<HTMLButtonElement>('#gen-demo');
  if (demoBtn) demoBtn.onclick = () => {
    const now = Date.now();
    const session = getCurrentUser();
    const baseEmail = session?.email || 'demo@example.com';
    const baseUid = session?.id || 'DEMO-USER';
    const statuses: OrderStatus[] = ['paid','shipping','delivered','cancelled'];
    const list = getOrders();
    for (let i=0;i<8;i++) {
      list.push({
        id: makeOrderId(),
        userId: baseUid,
        userEmail: baseEmail,
        items: [{ id: 'demo', name: 'דמו', qty: 1 + (i%3), price: 10 + i }],
        total: 30 + i * 12,
        createdAt: now - i * 24*60*60*1000,
        status: statuses[i%statuses.length],
      } as Order);
    }
    saveOrders(list);
    renderStatsPanel();
  };
  const clearBtn = root.querySelector<HTMLButtonElement>('#clear-demo');
  if (clearBtn) clearBtn.onclick = () => {
    const list = getOrders().filter(o => !(o.userId === 'DEMO-USER' || o.userEmail === 'demo@example.com'));
    saveOrders(list);
    renderStatsPanel();
  };
}

type BarOpts = { colors?: string[] };
function drawBarChart(canvas: HTMLCanvasElement, labels: string[], values: number[], opts: BarOpts = {}): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0,0,w,h);
  if (!values.length) {
    ctx.fillStyle = '#999';
    ctx.font = '14px Heebo';
    ctx.fillText('אין נתונים', 10, 20);
    return;
  }
  const max = Math.max(1, ...values);
  const pad = 32; const gap = 18;
  const bw = (w - pad*2 - gap*(values.length-1)) / Math.max(1, values.length);
  // צירים פשוטים
  ctx.strokeStyle = '#eaeafd';
  ctx.beginPath();
  ctx.moveTo(pad, pad);
  ctx.lineTo(pad, h-pad);
  ctx.lineTo(w-pad, h-pad);
  ctx.stroke();
  // קווי רשת אופקיים
  ctx.strokeStyle = '#f3f4ff';
  ctx.lineWidth = 1;
  for (let i=1;i<=4;i++) {
    const y = pad + (i*(h-2*pad)/5);
    ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w-pad, y); ctx.stroke();
  }
  ctx.font = '12px Heebo'; ctx.fillStyle = '#555';
  values.forEach((v, i) => {
    const x = pad + i*(bw+gap);
    const bh = (h - pad*2) * (v/max);
    const y = h - pad - bh;
    // bar
    const color = opts.colors?.[i] || '#6c63ff';
    const grad = ctx.createLinearGradient(0, y, 0, y+bh);
    grad.addColorStop(0, shade(color, -10));
    grad.addColorStop(1, shade(color, 30));
    ctx.fillStyle = grad;
    roundRect(ctx, x, y, bw, bh, 8);
    // label
    ctx.fillStyle = '#444';
    ctx.fillText(labels[i], x, h - 8);
    ctx.fillText(String(v.toFixed(0)), x, y - 6);
  });
}

function drawLineChart(canvas: HTMLCanvasElement, labels: string[], values: number[]): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0,0,w,h);
  if (!values.length) return;
  const pad = 40;
  const max = Math.max(1, ...values);
  // grid
  ctx.strokeStyle = '#f3f4ff';
  for (let i=0;i<=5;i++) {
    const y = pad + (i*(h-2*pad)/5);
    ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w-pad, y); ctx.stroke();
  }
  // axis
  ctx.strokeStyle = '#eaeafd';
  ctx.beginPath(); ctx.moveTo(pad, pad); ctx.lineTo(pad, h-pad); ctx.lineTo(w-pad, h-pad); ctx.stroke();
  const stepX = (w - 2*pad) / Math.max(1, values.length-1);
  // line
  ctx.strokeStyle = '#6c63ff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  values.forEach((v,i)=>{
    const x = pad + i*stepX;
    const y = h - pad - (v/max)*(h-2*pad);
    if (i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  });
  ctx.stroke();
  // points
  ctx.fillStyle = '#6c63ff';
  values.forEach((v,i)=>{
    const x = pad + i*stepX;
    const y = h - pad - (v/max)*(h-2*pad);
    ctx.beginPath(); ctx.arc(x,y,3,0,Math.PI*2); ctx.fill();
  });
  // labels
  ctx.fillStyle = '#555'; ctx.font = '12px Heebo';
  labels.forEach((lb,i)=>{
    const x = pad + i*stepX;
    ctx.fillText(lb, x-10, h - pad + 14);
  });
}

// helpers for visuals
function shade(hex: string, percent: number): string {
  // supports #rrggbb
  const num = parseInt(hex.replace('#',''), 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + Math.round(255*percent/100)));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + Math.round(255*percent/100)));
  const b = Math.min(255, Math.max(0, (num & 0xff) + Math.round(255*percent/100)));
  return `#${((1<<24) + (r<<16) + (g<<8) + b).toString(16).slice(1)}`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w/2, h/2);
  ctx.beginPath();
  ctx.moveTo(x+radius, y);
  ctx.lineTo(x+w-radius, y);
  ctx.quadraticCurveTo(x+w, y, x+w, y+radius);
  ctx.lineTo(x+w, y+h-radius);
  ctx.quadraticCurveTo(x+w, y+h, x+w-radius, y+h);
  ctx.lineTo(x+radius, y+h);
  ctx.quadraticCurveTo(x, y+h, x, y+h-radius);
  ctx.lineTo(x, y+radius);
  ctx.quadraticCurveTo(x, y, x+radius, y);
  ctx.closePath();
  ctx.fill();
}

function colorForStatus(s: OrderStatus): string {
  return s==='paid' ? '#22c55e' : s==='shipping' ? '#0ea5e9' : s==='delivered' ? '#8b5cf6' : '#9ca3af';
}

function labelStatus(s: OrderStatus): string {
  return s === 'paid' ? 'שולם' : s === 'shipping' ? 'במשלוח' : s === 'delivered' ? 'נמסר' : 'בוטל';
}

// =====================
// Chart.js helpers (when CDN is available)
// =====================
type ChartCtor = new (ctx: CanvasRenderingContext2D, config: object) => unknown;
function getChart(): ChartCtor | null {
  const w = window as unknown as { Chart?: unknown };
  const C = w.Chart ?? null;
  return typeof C === 'function' ? (C as ChartCtor) : null;
}

function renderChartJsBar(canvas: HTMLCanvasElement, title: string, labels: string[], values: number[], colors: string[]): void {
  if (!canvas) return;
  const C = getChart(); if (!C) return;
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  new C(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: title,
        data: values,
        backgroundColor: colors.map(c => c + 'cc'),
        borderColor: colors,
        borderWidth: 1,
        borderRadius: 8,
      }]
    },
    options: {
      responsive: false,
      plugins: {
        legend: { display: false },
        tooltip: { enabled: true, callbacks: { label: (ctx: { formattedValue: string }) => ` ${ctx.formattedValue} ₪` } },
        title: { display: false }
      },
      scales: {
        x: { grid: { color: '#f3f4ff' }, ticks: { color: '#555' } },
        y: { beginAtZero: true, grid: { color: '#f3f4ff' }, ticks: { color: '#555' } }
      }
    }
  });
}

function renderChartJsLine(canvas: HTMLCanvasElement, title: string, labels: string[], values: number[]): void {
  if (!canvas) return;
  const C = getChart(); if (!C) return;
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, '#6c63ff55');
  grad.addColorStop(1, '#6c63ff05');
  new C(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: title,
        data: values,
        borderColor: '#6c63ff',
        backgroundColor: grad,
        fill: true,
        tension: 0.35,
        pointRadius: 3,
        pointHoverRadius: 4
      }]
    },
    options: {
      responsive: false,
      plugins: { legend: { display: false }, tooltip: { enabled: true, callbacks: { label: (ctx: { formattedValue: string }) => ` ${ctx.formattedValue} ₪` } } },
      scales: {
        x: { grid: { color: '#f3f4ff' }, ticks: { color: '#555' } },
        y: { beginAtZero: true, grid: { color: '#f3f4ff' }, ticks: { color: '#555' } }
      }
    }
  });
}
