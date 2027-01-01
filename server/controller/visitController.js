const Visit = require("../model/visitModel");

// Public: records a single site visit. The client sends an anonymous visitorId
// it keeps in localStorage, and only calls this once per browser session, so one
// document == one session. No personal data is stored.
exports.recordVisit = async (req, res) => {
  try {
    const visitorId = String(req.body.visitorId || "").trim().slice(0, 100);
    if (!visitorId) {
      return res
        .status(400)
        .json({ status: "Error", message: "visitorId is required" });
    }
    await Visit.create({ visitorId });
    return res.status(201).json({ status: "Success" });
  } catch (error) {
    console.error("Record visit error:", error);
    return res.status(500).json({ status: "Error", message: error.message });
  }
};
