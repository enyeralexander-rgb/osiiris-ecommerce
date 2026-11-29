import fs from "fs";
import path from "path";
import { Pool } from "pg";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("Error: DATABASE_URL is not set.");
    process.exit(1);
  }

  const pool = new Pool({
    connectionString,
    // Add Neon specific options if needed, usually pooler strings are fine.
  });

  try {
    const files = ["schema.sql", "seed.sql", "master-user.sql"];

    for (const file of files) {
      const filePath = path.join(process.cwd(), "database", file);
      console.log(`Leyendo y ejecutando: ${file}...`);

      const sql = fs.readFileSync(filePath, "utf8");
      await pool.query(sql);

      console.log(`✅ ${file} ejecutado con éxito.`);
    }

    console.log("🎉 Base de datos inicializada correctamente.");
  } catch (error) {
    console.error("❌ Error ejecutando los scripts SQL:", error);
  } finally {
    await pool.end();
  }
}

main();
