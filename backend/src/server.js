import { app } from "./app.js";
import { connectDB } from "./config/db.js";

const port = Number(process.env.PORT || 5000);

async function startServer() {
  await connectDB();

  app.listen(port, () => {
    console.log(`ClearDesk API listening on port ${port}`);
  });
}

startServer().catch((error) => {
  console.error("Unable to start ClearDesk:", error.message);
  process.exit(1);
});
