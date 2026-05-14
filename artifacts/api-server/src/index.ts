import app from "./app";
import { logger } from "./lib/logger";

// Validate required third-party secrets at boot. In production-like runs we
// fail loudly so a misconfigured deploy never silently degrades to per-request
// 500s; in dev we warn once and let the server start so contributors can still
// work on unrelated features.
const googleKey = process.env["GOOGLE_PLACES_API_KEY"];
if (!googleKey) {
  if (process.env["NODE_ENV"] === "production") {
    throw new Error(
      "GOOGLE_PLACES_API_KEY environment variable is required in production.",
    );
  }
  logger.warn(
    "GOOGLE_PLACES_API_KEY is not set; /api/places/* endpoints will return 500 until it is configured.",
  );
}

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
});
