const express = require("express");
const router = express.Router();
const visitController = require("../controller/visitController");

// Public, unauthenticated — fired once per browser session from the client.
router.post("/", visitController.recordVisit);

module.exports = router;
