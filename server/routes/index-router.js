const express = require("express");
const router = express.Router();

const {
  apiRegions,
  apiStops,
  apiNearestStop,
  apiBuses,
  apiArrivals
} = require("../controllers/index-controller");

router.get("/api/regions", apiRegions);
router.post("/api/stops", apiStops);
router.get("/api/nearest-stop", apiNearestStop);
router.post("/api/buses", apiBuses);
router.post("/api/arrivals", apiArrivals);

module.exports = router;
