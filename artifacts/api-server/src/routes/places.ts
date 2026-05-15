import { Router, type IRouter } from "express";
import {
  ResolveLocationQueryParams,
  SearchVenuesQueryParams,
  ResolveLocationResponse,
  SearchVenuesResponse,
} from "@workspace/api-zod";

import {
  GeoapifyConfigError,
  resolveLocation,
  searchVenues,
} from "../lib/geoapify";

const router: IRouter = Router();

router.get("/places/resolve", async (req, res, next) => {
  try {
    const parsed = ResolveLocationQueryParams.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid query" });
      return;
    }
    const result = await resolveLocation(parsed.data.query);
    if (!result) {
      res.status(404).json({ error: "no location matched" });
      return;
    }
    res.json(ResolveLocationResponse.parse(result));
  } catch (err) {
    if (err instanceof GeoapifyConfigError) {
      req.log.error({ err }, "resolveLocation failed: missing key");
      res.status(500).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "resolveLocation failed");
    next(err);
  }
});

router.get("/places/venues", async (req, res, next) => {
  try {
    const parsed = SearchVenuesQueryParams.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid query" });
      return;
    }
    const { lat, lng, timeSegment } = parsed.data;
    const result = await searchVenues(lat, lng, req.log);
    // Honor the timeSegment contract by filtering out venues that aren't open
    // during the requested window. The Geoapify mapper defaults missing hours
    // data to "open" in all three buckets, so this only drops venues whose
    // hours are explicitly known to fall outside the requested segment.
    const segmentKey =
      timeSegment === "Morning"
        ? "morning"
        : timeSegment === "Afternoon"
          ? "afternoon"
          : "evening";
    const filtered = {
      attractions: result.attractions.filter((v) => v.openingHours[segmentKey]),
      foods: result.foods.filter((v) => v.openingHours[segmentKey]),
    };
    res.json(SearchVenuesResponse.parse(filtered));
  } catch (err) {
    if (err instanceof GeoapifyConfigError) {
      req.log.error({ err }, "searchVenues failed: missing key");
      res.status(500).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "searchVenues failed");
    next(err);
  }
});

export default router;
