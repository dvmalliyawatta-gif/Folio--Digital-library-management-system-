const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const Rental = require("../models/Rental");
const AuditLog = require("../models/AuditLog");
const { createUserAdminService } = require("../services/userAdminService");
const { createAuthService } = require("../services/authService");
const { seedAdmin } = require("../seeds/adminSeed");
const { startTestDb } = require("./testDb");

process.env.JWT_SECRET = "test-only-secret";

const app = express();
app.use(express.json());
app.use("/api/users", require("../routers/userRoutes"));

const inbox = [];
const emailProvider = { send: async (message) => inbox.push(message) };
const urls = { apiUrl: "http://api.test", clientUrl: "http://client.test" };
const service = createUserAdminService({ emailProvider, ...urls });
const authService = createAuthService({ emailProvider, ...urls });

const staff = {
  fullName: "New Librarian",
  email: "librarian@example.com",
  phone: "0771234567",
  address: "12 Main Street",
  role: "librarian",
};

let db;
let server;
let admin;

const makeUser = (role, email) =>
  User.create({
    fullName: "Test User",
    email,
    passwordHash: "not-a-real-hash",
    membershipId: email,
    role,
  });

const send = async (method, path, body, actor = admin) => {
  const response = await fetch(`http://localhost:${server.address().port}/api/users${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${jwt.sign({ id: actor.id }, process.env.JWT_SECRET)}`,
    },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
};

beforeAll(async () => {
  db = await startTestDb();
  server = app.listen(0);
});

afterAll(async () => {
  server?.close();
  await db?.stop();
});

beforeEach(async () => {
  await db.clear();
  inbox.length = 0;
  admin = await makeUser("admin", "admin@example.com");
});

describe("creating staff", () => {
  test("the invitation lets the librarian set a password and log in", async () => {
    await service.createStaff(staff, { actor: admin, ipAddress: "test" });
    const token = inbox[0].text.match(/[a-f\d]{64}/)[0];
    await authService.resetPassword(token, "Chosen123", "test");

    const session = await authService.login({ email: staff.email, password: "Chosen123" }, "test");
    expect(session.user.role).toBe("librarian");
    expect(await AuditLog.countDocuments({ action: "STAFF_ACCOUNT_CREATED" })).toBe(1);
  });

  test("the response has no secrets, and the email cannot be reused", async () => {
    const first = await send("POST", "", staff);
    const second = await send("POST", "", staff);

    expect(first.status).toBe(201);
    expect(JSON.stringify(first.data)).not.toMatch(/passwordHash|Token|Expires/);
    expect(second.status).toBe(409);
  });

  test("an admin cannot choose the password", async () => {
    const { status } = await send("POST", "", { ...staff, password: "Chosen123" });

    expect(status).toBe(400);
  });

  test("a librarian cannot create accounts", async () => {
    const librarian = await makeUser("librarian", "other@example.com");

    expect((await send("POST", "", staff, librarian)).status).toBe(403);
  });
});

describe("roles and status", () => {
  test("a new role applies to the user's next request", async () => {
    const librarian = await makeUser("librarian", "other@example.com");
    const other = `/${admin.id}`;
    expect((await send("GET", other, undefined, librarian)).status).toBe(200);

    await send("PATCH", `/${librarian.id}/role`, { role: "reader" });

    expect((await send("GET", other, undefined, librarian)).status).toBe(403);
  });

  test.each([
    ["their own role", "PATCH", "role", { role: "reader" }],
    ["their own status", "PATCH", "status", { status: "suspended" }],
    ["their own account", "DELETE", "", undefined],
  ])("an admin cannot change %s", async (_name, method, action, body) => {
    const { status } = await send(method, `/${admin.id}/${action}`, body);

    expect(status).toBe(400);
    expect(await User.exists({ _id: admin.id, role: "admin", status: "active" })).toBeTruthy();
  });

  test.each([
    ["an unpaid penalty", (reader) => User.updateOne({ _id: reader.id }, { penaltyBalance: 20 })],
    [
      "a loan",
      (reader) =>
        Rental.create({ reader: reader.id, book: new mongoose.Types.ObjectId(), status: "collected" }),
    ],
  ])("a reader with %s keeps the reader role", async (_name, arrange) => {
    const reader = await makeUser("reader", "reader@example.com");
    await arrange(reader);

    const { status } = await send("PATCH", `/${reader.id}/role`, { role: "librarian" });

    expect(status).toBe(409);
    expect((await User.findById(reader.id)).role).toBe("reader");
  });

  test("search text is matched literally", async () => {
    const { status, data } = await send("GET", "?search=.*");

    expect(status).toBe(200);
    expect(data.count).toBe(0);
  });
});

describe("admin seed", () => {
  test("refuses to run without a strong password", async () => {
    await expect(seedAdmin({ ADMIN_EMAIL: "root@example.com" })).rejects.toThrow(/ADMIN_PASSWORD/);
  });

  test("creates the admin once", async () => {
    const env = { ADMIN_EMAIL: "root@example.com", ADMIN_PASSWORD: "Sample123" };

    expect(await seedAdmin(env)).toBe(true);
    expect(await seedAdmin(env)).toBe(false);
  });
});