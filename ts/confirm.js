import { getOrders } from "./initData.js";
function price(n) { return `₪${n.toFixed(2)}`; }
function render() {
    const wrap = document.getElementById("order-summary");
    const totalEl = document.getElementById("order-total");
    if (!wrap || !totalEl)
        return;
    // ננסה תחילה לקרוא מזהה הזמנה מה-URL (SSOT)
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    if (id) {
        const orders = getOrders();
        const found = orders.find(o => o.id === id);
        if (found) {
            renderOrder(found);
            return;
        }
    }
    // נפילה אחורה: תמיכה במבנה זמני ישן אם קיים
    const raw = localStorage.getItem("lastOrder");
    if (raw) {
        try {
            const data = JSON.parse(raw);
            const fake = {
                id: "TEMP",
                userId: "",
                userEmail: "",
                items: data.items,
                total: data.total,
                createdAt: data.ts,
                status: "paid",
            };
            renderOrder(fake);
            return;
        }
        catch (_a) { }
    }
    wrap.innerHTML = '<div class="empty-state">לא נמצאה הזמנה להצגה.</div>';
    totalEl.textContent = price(0);
}
function renderOrder(order) {
    const wrap = document.getElementById("order-summary");
    const totalEl = document.getElementById("order-total");
    const list = document.createElement("ul");
    list.style.listStyle = "none";
    list.style.padding = "0";
    list.style.margin = "0";
    list.style.display = "grid";
    list.style.gap = "8px";
    for (const it of order.items) {
        const li = document.createElement("li");
        li.className = "card";
        li.style.padding = "10px";
        li.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:space-between; gap:12px;">
        <div style="display:grid; gap:2px;">
          <strong>${it.name}</strong>
          <small>כמות: ${it.qty}</small>
        </div>
        <div><strong>${price(it.price * it.qty)}</strong></div>
      </div>
    `;
        list.appendChild(li);
    }
    wrap.innerHTML = "";
    wrap.appendChild(list);
    totalEl.textContent = price(order.total);
}
document.addEventListener("DOMContentLoaded", render);
//# sourceMappingURL=confirm.js.map