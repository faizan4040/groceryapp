// Create an admin account, or promote an existing account to admin.
//
// Usage (from the LazzatBIts_app folder):
//   node --env-file=.env.local scripts/create-admin.mjs <email> [password] [name]
//
// - If the email already exists (e.g. your Google account), it is made admin.
//   A password is optional; if given, it is set so you can also log in with email + password.
// - If the email does not exist, a new admin is created (password required).
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const [, , rawEmail, password, name = "Admin"] = process.argv;
const email = String(rawEmail ?? "").trim().toLowerCase();

if (!email) {
  console.error("Usage: node --env-file=.env.local scripts/create-admin.mjs <email> [password] [name]");
  process.exit(1);
}
if (password && password.length < 6) {
  console.error("Password must be at least 6 characters");
  process.exit(1);
}
if (!process.env.MONGO_URI) {
  console.error("MONGO_URI not found — run with --env-file=.env.local");
  process.exit(1);
}

await mongoose.connect(process.env.MONGO_URI);
const users = mongoose.connection.collection("users");

const existing = await users.findOne({ email: { $in: [email, rawEmail.trim()] } });

if (existing) {
  const update = { role: "admin" };
  if (password) update.password = await bcrypt.hash(password, 10);
  await users.updateOne({ _id: existing._id }, { $set: update });
  console.log(`✔ ${existing.email} is now admin${password ? " (password set)" : ""}`);
} else {
  if (!password) {
    console.error("No user with this email — pass a password to create a new admin");
    await mongoose.disconnect();
    process.exit(1);
  }
  const now = new Date();
  await users.insertOne({
    name,
    email,
    password: await bcrypt.hash(password, 10),
    role: "admin",
    image: "",
    location: { type: "Point", coordinates: [0, 0] },
    socketId: null,
    isOnline: false,
    resetAttempts: 0,
    createdAt: now,
    updatedAt: now,
  });
  console.log(`✔ New admin created: ${email}`);
}

await mongoose.disconnect();
