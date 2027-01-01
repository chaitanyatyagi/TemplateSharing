const mongoose = require("mongoose");

// One document per site visit (session). `visitorId` is an anonymous id the
// client keeps in localStorage, so the same browser counts once per session but
// can be de-duplicated into a "unique visitor" count across sessions.
const visitSchema = new mongoose.Schema(
  {
    visitorId: {
      type: String,
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

const Visit = mongoose.model("Visit", visitSchema);
module.exports = Visit;
