import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDatabase } from "./client.js";
const connection = createDatabase();
await migrate(connection.db, { migrationsFolder: new URL("../drizzle", import.meta.url).pathname });
await connection.close();
