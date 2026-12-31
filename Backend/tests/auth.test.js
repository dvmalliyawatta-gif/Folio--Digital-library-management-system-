const express = require("express");
const User = require("../models/User");
const { createAuthService } = require("../services/authService");
const { getEmailProvider } = require("../services/email");
const { createEmailLimiter } = require("../middleware/emailLimiter");
const { startTestDb } = require("./testDb");

process.env.JWT_SECRET = "test-only-secret";

const account = {
  fullName: "Test Reader",
  email: "reader@example.com",
  password: "Sample123",
  phone: "0771234567",
  address: "12 Main Street",
};

const inbox = [];
const emailProvider = { send: jest.fn(async (message) => inbox.push(message)) };
const service = createAuthService({
  emailProvider,
  apiUrl: "http://api.test",
  clientUrl: "http://client.test",
});

let db;

const lastToken = () => inbox.at(-1).text.match(/[a-f\d]{64}/)[0];
const storedUser = () => User.findOne({ email: account.email });
const register = () => service.register(account, "test");
const logIn = (password) => service.login({ email: account.email, password }, "test");

beforeAll(async () => {
  db = await startTestDb();
});

afterAll(async () => {
  await db?.stop();
});

beforeEach(async () => {
  await db.clear();
  inbox.length = 0;
});

describe("email verification", () => {
  test("registration emails a token and stores only its hash", async () => {
    await register();

    expect(inbox[0].to).toBe(account.email);
    expect((await storedUser()).emailVerifyToken).not.toBe(lastToken());
  });

  test("the link works once, then the user can log in", async () => {
    await register();
    await expect(logIn(account.password)).rejects.toMatchObject({ status: 403 });
    await service.verifyEmail(lastToken());

    await expect(service.verifyEmail(lastToken())).rejects.toMatchObject({ status: 400 });
    expect((await logIn(account.password)).token).toBeDefined();
  });

  test("the stored hash cannot be used as a token", async () => {
    await register();
    const { emailVerifyToken } = await storedUser();

    await expect(service.verifyEmail(emailVerifyToken)).rejects.toMatchObject({ status: 400 });
  });

  test("an expired link is refused", async () => {
    await register();
    await User.updateOne({}, { emailVerifyExpires: new Date(Date.now() - 1000) });

    await expect(service.verifyEmail(lastToken())).rejects.toMatchObject({ status: 400 });
  });

  test("resending cancels the old link", async () => {
    await register();
    const oldToken = lastToken();
    await service.resendVerification(account.email);

    await expect(service.verifyEmail(oldToken)).rejects.toMatchObject({ status: 400 });
    await service.verifyEmail(lastToken());
    expect((await storedUser()).emailVerified).toBe(true);
  });

  test("nothing is sent for an unknown or verified email", async () => {
    await service.resendVerification("nobody@example.com");
    await service.forgotPassword("nobody@example.com");
    expect(inbox).toHaveLength(0);

    await register();
    await service.verifyEmail(lastToken());
    await service.resendVerification(account.email);
    expect(inbox).toHaveLength(1);
  });

  test("the account is kept when the email cannot be sent", async () => {
    emailProvider.send.mockRejectedValueOnce(new Error("SMTP down"));

    expect(await register()).toEqual({ emailSent: false });
    expect(await User.countDocuments()).toBe(1);
  });
});

describe("password reset", () => {
  beforeEach(async () => {
    await register();
    await service.verifyEmail(lastToken());
    await service.forgotPassword(account.email);
  });

  test("the link changes the password once", async () => {
    const token = lastToken();
    await service.resetPassword(token, "Changed123", "test");

    await expect(logIn(account.password)).rejects.toMatchObject({ status: 401 });
    expect((await logIn("Changed123")).token).toBeDefined();
    await expect(service.resetPassword(token, "Again1234", "test")).rejects.toMatchObject({
      status: 400,
    });
  });

  test("an expired link is refused", async () => {
    await User.updateOne({}, { resetPasswordExpires: new Date(Date.now() - 1000) });

    await expect(service.resetPassword(lastToken(), "Changed123", "test")).rejects.toMatchObject({
      status: 400,
    });
  });

  test("a user turned into JSON has no secret fields", async () => {
    const json = JSON.stringify(await storedUser());

    expect(json).not.toMatch(/passwordHash|Token|Expires/);
  });
});

describe("protection", () => {
  test("production refuses to start without email settings", () => {
    expect(() => getEmailProvider({ NODE_ENV: "production" })).toThrow(/SMTP_HOST/);
  });

  test("repeated email requests are blocked", async () => {
    const app = express();
    app.post("/send", createEmailLimiter(2), (req, res) => res.sendStatus(200));
    const server = app.listen(0);
    const url = `http://localhost:${server.address().port}/send`;

    const statuses = [];
    for (let i = 0; i < 3; i += 1) {
      statuses.push((await fetch(url, { method: "POST" })).status);
    }
    server.close();

    expect(statuses).toEqual([200, 200, 429]);
  });
});