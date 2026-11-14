const { app, PORT, MONGODB_URI, seedDatabase } = require("./backend/core");

require("./backend/routes/auth")();
require("./backend/routes/resources")();
require("./backend/routes/imports")();
require("./backend/routes/admin")();

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  console.error(err);
  res.status(err.status || 500).json({ detail: err.message || "Internal server error." });
});

async function start() {
  await require("mongoose").connect(MONGODB_URI);
  await seedDatabase();
  app.listen(PORT, () => {
    console.log(`CRMS running on http://127.0.0.1:${PORT}`);
  });
}

start().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
