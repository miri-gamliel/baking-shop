import { getFromStorage, saveToStorage } from "./initData.js";
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("profile-form");
    const msg = document.getElementById("profile-msg");
    const raw = localStorage.getItem("currentUser");
    const session = raw ? JSON.parse(raw) : null;
    if (!form || !session)
        return;
    // Prefill
    const users = (getFromStorage("users") || []);
    const u = users.find(x => x.id === session.id || x.email === session.email);
    if (u) {
        document.getElementById("firstName").value = u.firstName || "";
        document.getElementById("lastName").value = u.lastName || "";
        document.getElementById("phone").value = u.phone || "";
        const a = u.address || {};
        document.getElementById("street").value = a.street || "";
        document.getElementById("houseNumber").value = a.houseNumber || "";
        document.getElementById("city").value = a.city || "";
        document.getElementById("zip").value = a.zip || "";
    }
    form.onsubmit = (e) => {
        var _a, _b, _c, _d, _e, _f;
        e.preventDefault();
        const errBox = document.getElementById("profile-errors");
        if (errBox) {
            errBox.textContent = "";
            errBox.classList.remove("show");
        }
        const firstName = ((_a = document.getElementById("firstName")) === null || _a === void 0 ? void 0 : _a.value.trim()) || "";
        const lastName = ((_b = document.getElementById("lastName")) === null || _b === void 0 ? void 0 : _b.value.trim()) || "";
        const phoneEl = document.getElementById("phone");
        const phone = (phoneEl === null || phoneEl === void 0 ? void 0 : phoneEl.value.trim()) || "";
        const street = ((_c = document.getElementById("street")) === null || _c === void 0 ? void 0 : _c.value.trim()) || "";
        const houseNumber = ((_d = document.getElementById("houseNumber")) === null || _d === void 0 ? void 0 : _d.value.trim()) || "";
        const city = ((_e = document.getElementById("city")) === null || _e === void 0 ? void 0 : _e.value.trim()) || "";
        const zip = ((_f = document.getElementById("zip")) === null || _f === void 0 ? void 0 : _f.value.trim()) || "";
        phoneEl === null || phoneEl === void 0 ? void 0 : phoneEl.classList.remove("invalid");
        if (phone) {
            const phoneOk = /^0\d([ -]?\d){8,9}$/.test(phone);
            if (!phoneOk) {
                phoneEl === null || phoneEl === void 0 ? void 0 : phoneEl.classList.add("invalid");
                if (errBox) {
                    errBox.textContent = "מספר טלפון לא תקין. יש להזין בפורמט 05x-xxxxxxx/05xxxxxxxx";
                    errBox.classList.add("show");
                }
                return;
            }
        }
        const list = (getFromStorage("users") || []);
        const idx = list.findIndex(x => x.id === session.id || x.email === session.email);
        if (idx >= 0) {
            list[idx] = Object.assign(Object.assign({}, list[idx]), { firstName, lastName, phone, address: { street, houseNumber, city, zip } });
            saveToStorage("users", list);
            if (msg) {
                msg.textContent = "הפרטים נשמרו";
                msg.classList.add("show");
            }
            if (errBox) {
                errBox.textContent = "";
                errBox.classList.remove("show");
            }
            // טוסט קצר + חזרה דחויה לעמוד הקודם
            const toast = document.createElement('div');
            toast.className = 'toast show';
            toast.textContent = 'הפרטים נשמרו';
            document.body.appendChild(toast);
            setTimeout(() => {
                toast.classList.remove('show');
                setTimeout(() => toast.remove(), 200);
                const ref = document.referrer || "";
                if (ref) {
                    location.href = ref;
                }
                else {
                    history.back();
                }
            }, 1200);
        }
    };
});
//# sourceMappingURL=profile.js.map