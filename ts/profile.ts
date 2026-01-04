import { getFromStorage, saveToStorage } from "./initData.js";
import type { User } from "../data/users";

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("profile-form") as HTMLFormElement | null;
  const msg = document.getElementById("profile-msg") as HTMLDivElement | null;
  const raw = localStorage.getItem("currentUser");
  const session = raw ? (JSON.parse(raw) as Pick<User, "id"|"email">) : null;
  if (!form || !session) return;

  // Prefill
  const users = (getFromStorage<User[]>("users") || []);
  const u = users.find(x => x.id === session.id || x.email === session.email);
  if (u) {
    (document.getElementById("firstName") as HTMLInputElement | null)!.value = u.firstName || "";
    (document.getElementById("lastName") as HTMLInputElement | null)!.value = u.lastName || "";
    (document.getElementById("phone") as HTMLInputElement | null)!.value = u.phone || "";
    const a = u.address || {};
    (document.getElementById("street") as HTMLInputElement | null)!.value = a.street || "";
    (document.getElementById("houseNumber") as HTMLInputElement | null)!.value = a.houseNumber || "";
    (document.getElementById("city") as HTMLInputElement | null)!.value = a.city || "";
    (document.getElementById("zip") as HTMLInputElement | null)!.value = a.zip || "";
  }

  form.onsubmit = (e: SubmitEvent) => {
    e.preventDefault();
    const errBox = document.getElementById("profile-errors") as HTMLDivElement | null;
    if (errBox) { errBox.textContent = ""; errBox.classList.remove("show"); }
    const firstName = (document.getElementById("firstName") as HTMLInputElement | null)?.value.trim() || "";
    const lastName = (document.getElementById("lastName") as HTMLInputElement | null)?.value.trim() || "";
    const phoneEl = document.getElementById("phone") as HTMLInputElement | null;
    const phone = phoneEl?.value.trim() || "";
    const street = (document.getElementById("street") as HTMLInputElement | null)?.value.trim() || "";
    const houseNumber = (document.getElementById("houseNumber") as HTMLInputElement | null)?.value.trim() || "";
    const city = (document.getElementById("city") as HTMLInputElement | null)?.value.trim() || "";
    const zip = (document.getElementById("zip") as HTMLInputElement | null)?.value.trim() || "";

    phoneEl?.classList.remove("invalid");
    if (phone) {
      const phoneOk = /^0\d([ -]?\d){8,9}$/.test(phone);
      if (!phoneOk) {
        phoneEl?.classList.add("invalid");
        if (errBox) { errBox.textContent = "מספר טלפון לא תקין. יש להזין בפורמט 05x-xxxxxxx/05xxxxxxxx"; errBox.classList.add("show"); }
        return;
      }
    }

    const list = (getFromStorage<User[]>("users") || []);
    const idx = list.findIndex(x => x.id === session.id || x.email === session.email);
    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        firstName, lastName, phone,
        address: { street, houseNumber, city, zip }
      } as User;
      saveToStorage("users", list);
      if (msg) { msg.textContent = "הפרטים נשמרו"; msg.classList.add("show"); }
      if (errBox) { errBox.textContent = ""; errBox.classList.remove("show"); }
      // טוסט קצר + חזרה דחויה לעמוד הקודם
      const toast = document.createElement('div');
      toast.className = 'toast show';
      toast.textContent = 'הפרטים נשמרו';
      document.body.appendChild(toast);
      setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(()=>toast.remove(), 200);
        const ref = document.referrer || "";
        if (ref) {
          location.href = ref;
        } else {
          history.back();
        }
      }, 1200);
    }
  };
});
