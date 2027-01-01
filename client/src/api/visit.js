import apiClient from "../utils/apiClient";

const VISITOR_KEY = "st_visitor_id";

// Stable anonymous id for this browser (created once, kept in localStorage).
// Drives the "unique visitors" count — the same browser always reuses this id.
const getVisitorId = () => {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id =
        (crypto.randomUUID && crypto.randomUUID()) ||
        `v-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return `v-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
};

// Records one view per page load. Total views = every load/refresh; unique
// visitors = distinct visitorId. Fire-and-forget: never blocks or surfaces
// errors to the user.
export const recordVisit = async () => {
  try {
    await apiClient.post("/visit", { visitorId: getVisitorId() });
  } catch {
    // Ignore — visit tracking must never disrupt the app.
  }
};
