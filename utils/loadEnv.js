const path = require("path");
const dotenv = require("dotenv");

module.exports = function loadEnv() {
  const envPath = path.resolve(__dirname, "../.env");

  const result = dotenv.config({ path: envPath });

  if (result.error) {
    console.error("Could not load backend/.env:", result.error.message);
    return;
  }

  console.log("Loaded environment file:", envPath);
  console.log("Admin email configured:", Boolean(process.env.ADMIN_EMAIL));
  console.log(
    "Admin password configured:",
    Boolean(process.env.ADMIN_PASSWORD),
  );
};
