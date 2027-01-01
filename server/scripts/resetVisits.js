/**
 * Clears the visits collection so the Admin dashboard's Website Visits /
 * Unique Visitors counters start from zero. Use after changing how visits are
 * counted, or to remove test/smoke-test rows.
 *
 * Run from the server directory (production DB):
 *   NODE_ENV=production node scripts/resetVisits.js
 */
const path = require("path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");

const NODE_ENV = process.env.NODE_ENV || "development";
dotenv.config({
  path: path.join(
    __dirname,
    NODE_ENV === "production" ? "../.env.production" : "../.env.development"
  ),
});

const Visit = require("../model/visitModel");

(async () => {
  try {
    await mongoose.connect(process.env.DATABASE);
    const before = await Visit.countDocuments();
    const res = await Visit.deleteMany({});
    console.log(`Cleared ${res.deletedCount} visit record(s) (was ${before}).`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error("Reset visits failed:", err.message);
    process.exit(1);
  }
})();
