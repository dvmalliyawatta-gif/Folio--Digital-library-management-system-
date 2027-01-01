const express = require("express");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Session = require("../models/Session");
const { createSecureToken } = require("../utils/secureToken");
const { startTestDb } = require("./testDb");

process.env.JWT_SECRET = "test-only-secret";

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/auth", require("../routers/authRoutes"));
app.use("/api/users", require("../routers/userRoutes"));

const PASSWORD = "Sample123";

let db;
let server;
let user;

/** A tiny browser: it keeps cookies and the latest tokens. */
const createDevice = () => {
  const jar = {};
  const device = {
    jar,
    token: null,
    csrf: null,
    async send(method, path, body, headers = {}) {
      const response = await fetch(`http://localhost:${server.address().port}/api${path}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          Cookie: Object.entries(jar).map(([name, value]) => `${name}=${value}`).join("; "),
          ...(device.token && { Authorization: `Bearer ${device.token}` }),
          ...(device.csrf && { "X-CSRF-Token": device.csrf }),
          ...headers,
        },
        body: body && JSON.stringify(body),
      });
      const cookies = response.headers.getSetCookie();
      for (const cookie of cookies) {
        const [name, value] = cookie.split(";")[0].split("=");
        jar[name] = value;
      }
      const data = await response.json();
      device.token = data.token ?? device.token;
      device.csrf = data.csrfToken ?? device.csrf;
      return { status: response.status, data, cookies };
    },
    logIn: () => device.send("POST", "/auth/login", { email: user.email, password: PASSWORD }),
    refresh: () => device.send("POST", "/auth/refresh"),
    me: () => device.send("GET", "/auth/me"),
  };
  return device;
};

const signedIn = async () => {
  const device = createDevice();
  await device.logIn();
  return device;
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
  user = await User.create({
    fullName: "Test Reader",
    email: "reader@example.com",
    passwordHash: await bcrypt.hash(PASSWORD, 4),
    membershipId: "LIB-TEST-1",
    emailVerified: true,
  });
});

test("login keeps the refresh token in a protected cookie only", async () => {
  const device = createDevice();
  const { data, cookies } = await device.logIn();

  expect(cookies.find((cookie) => cookie.startsWith("folio_refresh"))).toMatch(
    /HttpOnly.*SameSite=Strict/
  );
  expect(data.refreshToken).toBeUndefined();
  expect((await device.me()).status).toBe(200);
});

test("refresh replaces both tokens", async () => {
  const device = await signedIn();
  const oldCookie = device.jar.folio_refresh;

  expect((await device.refresh()).status).toBe(200);
  expect(device.jar.folio_refresh).not.toBe(oldCookie);
  expect((await device.me()).status).toBe(200);
});

test("refresh and logout need the CSRF token", async () => {
  const device = await signedIn();
  device.csrf = null;

  expect((await device.refresh()).status).toBe(403);
  expect((await device.send("POST", "/auth/logout")).status).toBe(403);
});

test("the CSRF token can be fetched again after a page reload", async () => {
  const device = await signedIn();
  device.csrf = null;
  await device.send("GET", "/auth/csrf");

  expect((await device.refresh()).status).toBe(200);
});

test("reusing an old refresh token ends the session", async () => {
  const device = await signedIn();
  const stolen = device.jar.folio_refresh;
  await device.refresh();
  await Session.updateOne({}, { rotatedAt: new Date(Date.now() - 60_000) });

  const current = device.jar.folio_refresh;
  device.jar.folio_refresh = stolen;
  expect((await device.refresh()).status).toBe(401);

  device.jar.folio_refresh = current;
  expect((await device.refresh()).status).toBe(401);
});

test("a second tab refreshing at the same moment does not sign the user out", async () => {
  const device = await signedIn();
  const old = device.jar.folio_refresh;
  await device.refresh();

  const current = device.jar.folio_refresh;
  device.jar.folio_refresh = old;
  expect((await device.refresh()).status).toBe(401);

  device.jar.folio_refresh = current;
  expect((await device.refresh()).status).toBe(200);
});

test("logout cancels the access token at once", async () => {
  const device = await signedIn();
  const { token } = device;
  await device.send("POST", "/auth/logout");

  device.token = token;
  expect((await device.me()).status).toBe(401);
});

test("changing the password signs out every device", async () => {
  const laptop = await signedIn();
  const phone = await signedIn();

  await laptop.send("PATCH", "/users/change-password", {
    currentPassword: PASSWORD,
    newPassword: "Changed123",
  });

  expect((await laptop.me()).status).toBe(401);
  expect((await phone.me()).status).toBe(401);
});

test("resetting the password signs out every device", async () => {
  const device = await signedIn();
  const { token, hash } = createSecureToken();
  await User.updateOne(
    { _id: user._id },
    { resetPasswordToken: hash, resetPasswordExpires: new Date(Date.now() + 60_000) }
  );

  await createDevice().send("POST", `/auth/reset-password/${token}`, { password: "Changed123" });

  expect((await device.me()).status).toBe(401);
});

test("an idle session cannot be renewed (FR-R02)", async () => {
  const device = await signedIn();
  await Session.updateOne({}, { idleExpiresAt: new Date(Date.now() - 1000) });

  expect((await device.refresh()).status).toBe(401);
});

test("activity never extends a session past its maximum age", async () => {
  const device = await signedIn();
  const expiresAt = new Date(Date.now() + 60_000);
  await Session.updateOne({}, { expiresAt });
  await device.refresh();

  expect((await Session.findOne()).idleExpiresAt).toEqual(expiresAt);
});