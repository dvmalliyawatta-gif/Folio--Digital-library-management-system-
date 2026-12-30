const express = require("express");
const User = require("../models/User");
const SystemSettings = require("../models/SystemSettings");
const { startTestDb } = require("./testDb");

process.env.JWT_SECRET = "test-only-secret";
process.env.JWT_EXPIRES_IN = "1h";

const app = express();
app.use(express.json());
app.use("/api/auth", require("../routers/authRoutes"));
app.use("/api/users", require("../routers/userRoutes"));
app.use("/api/settings", require("../routers/settingsRoutes"));

const newReader = {
  fullName: "Test Reader",
  email: "reader@example.com",
  password: "Sample123",
  phone: "0771234567",
  address: "12 Main Street",
};

let db;
let server;

const send = async (method, path, body, token) => {
  const response = await fetch(`http://localhost:${server.address().port}/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
};

/** Registers a verified account with the given role and logs it in. */
const signIn = async (role = "reader") => {
  await send("POST", "/auth/register", newReader);
  await User.updateOne({ email: newReader.email }, { emailVerified: true, role });
  const { data } = await send("POST", "/auth/login", {
    email: newReader.email,
    password: newReader.password,
  });
  return data.token;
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
});

describe("login and registration", () => {
  test("a query object is not accepted as the email", async () => {
    await signIn();
    const { status, data } = await send("POST", "/auth/login", {
      email: { $ne: null },
      password: newReader.password,
    });

    expect(status).toBe(400);
    expect(data.token).toBeUndefined();
  });

  test("a missing password gives 400 without internal details", async () => {
    const { status, data } = await send("POST", "/auth/login", { email: newReader.email });

    expect(status).toBe(400);
    expect(data.error).toBeUndefined();
  });

  test.each([
    ["a weak password", { password: "1" }],
    ["a password over 72 bytes", { password: `Aa1${"x".repeat(70)}` }],
    ["a chosen role", { role: "admin" }],
    ["a missing phone number", { phone: undefined }],
    ["an invalid email", { email: "not-an-email" }],
  ])("registration rejects %s", async (_name, change) => {
    const { status } = await send("POST", "/auth/register", { ...newReader, ...change });

    expect(status).toBe(400);
    expect(await User.countDocuments()).toBe(0);
  });

  test("a valid user can register and log in, whatever the email's case", async () => {
    await signIn();
    const { status } = await send("POST", "/auth/login", {
      email: "  Reader@Example.com ",
      password: newReader.password,
    });

    expect(status).toBe(200);
  });
});

describe("accounts and settings", () => {
  test("a profile update cannot change the role", async () => {
    const token = await signIn();
    const { status } = await send("PUT", "/users/profile", { role: "admin" }, token);

    expect(status).toBe(400);
    expect((await User.findOne()).role).toBe("reader");
  });

  test("a weak new password is rejected", async () => {
    const token = await signIn();
    const { status } = await send(
      "PATCH",
      "/users/change-password",
      { currentPassword: newReader.password, newPassword: "abc" },
      token
    );

    expect(status).toBe(400);
  });

  test("a bad user ID gives 400", async () => {
    const token = await signIn("admin");
    const { status } = await send("GET", "/users/123", undefined, token);

    expect(status).toBe(400);
  });

  test("a negative penalty rate is rejected", async () => {
    const token = await signIn("admin");
    const { status } = await send("PUT", "/settings", { penaltyRatePerDay: -20 }, token);

    expect(status).toBe(400);
    expect(await SystemSettings.countDocuments()).toBe(0);
  });

  test("a valid setting is saved", async () => {
    const token = await signIn("admin");
    const { status } = await send("PUT", "/settings", { penaltyRatePerDay: 25 }, token);

    expect(status).toBe(200);
    expect((await SystemSettings.findOne()).penaltyRatePerDay).toBe(25);
  });

  test("a reader still cannot change settings", async () => {
    const token = await signIn();
    const { status } = await send("PUT", "/settings", { penaltyRatePerDay: 25 }, token);

    expect(status).toBe(403);
  });
});