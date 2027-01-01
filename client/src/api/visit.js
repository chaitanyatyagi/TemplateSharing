import apiClient from "../utils/apiClient";

const VISITOR_KEY = "st_visitor_id";
const SESSION_KEY = "st_visit_recorded";

// Stable anonymous id for this browser (created once, kept in localStorage).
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

// Records one visit per browser session. Fire-and-forget: never blocks or
// surfaces errors to the user.
export const recordVisit = async () => {
  try {
    if (sessionStorage.getItem(SESSION_KEY)) return;
    sessionStorage.setItem(SESSION_KEY, "1");
    await apiClient.post("/visit", { visitorId: getVisitorId() });
  } catch {
    // Ignore — visit tracking must never disrupt the app.
  }
};
