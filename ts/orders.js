import { getCurrentUser, getOrders } from "./initData.js";
function price(n) { return `₪${n.toFixed(2)}`; }
function render() {
    const wrap = document.getElementById("orders-wrap");
    if (!wrap)
        return;
    // דרוש משתמש מחובר כדי לראות היסטוריה
    const session = getCurrentUser();
    if (!session) {
        wrap.innerHTML = '<div class="empty-state">יש להתחבר כדי לראות הזמנות.</div>';
        return;
    }
    const all = getOrders();
    const mine = all.filter(o => o.userId === session.id || o.userEmail === session.email);
    if (mine.length === 0) {
        wrap.innerHTML = '<div class="empty-state">אין הזמנות להצגה.</div>';
        return;
    }
    const list = document.createElement("ul");
    list.style.listStyle = "none";
    list.style.padding = "0";
    list.style.margin = "0";
    list.style.display = "grid";
    list.style.gap = "10px";
    for (const o of mine.sort((a, b) => b.createdAt - a.createdAt)) {
        const date = new Date(o.createdAt).toLocaleString("he-IL");
        const li = document.createElement("li");
        li.className = "card";
        li.style.padding = "12px";
        li.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
        <div style="display:grid; gap:4px;">
          <strong>הזמנה #${o.id}</strong>
          <small>${date}</small>
        </div>
        <div style="display:flex; align-items:center; gap:12px;">
          <span class="badge" data-type="${o.status === 'paid' ? 'חדש' : 'מבצע'}">${o.status === 'paid' ? 'שולם' : 'בוטל'}</span>
          <strong>${price(o.total)}</strong>
          <a class="btn-outline" href="/pages/confirm.html?id=${encodeURIComponent(o.id)}">פרטים</a>
        </div>
      </div>
    `;
        list.appendChild(li);
    }
    wrap.innerHTML = "";
    wrap.appendChild(list);
}
document.addEventListener("DOMContentLoaded", render);
//# sourceMappingURL=orders.js.map