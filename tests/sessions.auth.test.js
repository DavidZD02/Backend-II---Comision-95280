import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import { setupTestApp, TEST_JWT_SECRET } from "./helpers/setup.js";

let app;
let User;
let teardown;

before(async () => {
  ({ app, User, teardown } = await setupTestApp());
});

after(async () => {
  await teardown();
});

const credentials = { email: "ana@mail.com", password: "Secreta123" };
const registeredUser = { first_name: "Ana", last_name: "Pérez", ...credentials };

beforeEach(async () => {
  // cada test empieza con la base vacía y un usuario registrado
  await User.deleteMany({});
  await request(app).post("/api/sessions/register").send(registeredUser);
});

const login = (body) => request(app).post("/api/sessions/login").send(body);
const current = () => request(app).get("/api/sessions/current");

const getAuthCookie = (res) =>
  res.headers["set-cookie"]?.find((cookie) => cookie.startsWith("currentUser="));
const getToken = (cookie) => cookie.split(";")[0].split("=")[1];

describe("POST /api/sessions/login", () => {
  it("responde 200 y guarda el JWT en la cookie currentUser con las opciones de seguridad", async () => {
    const res = await login(credentials);
    const cookie = getAuthCookie(res);

    assert.equal(res.status, 200);
    assert.equal(res.body.message, "Login correcto");
    assert.ok(cookie, "la respuesta debe incluir la cookie currentUser");
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
    assert.match(cookie, /Max-Age=3600/);
    assert.doesNotMatch(cookie, /;\s*Secure/i); // secure solo en producción
  });

  it("firma un JWT que contiene solo id, email y role (sin password)", async () => {
    const res = await login(credentials);
    const payload = jwt.verify(getToken(getAuthCookie(res)), TEST_JWT_SECRET);

    assert.deepEqual(Object.keys(payload).sort(), ["email", "exp", "iat", "id", "role"]);
    assert.equal(payload.email, "ana@mail.com");
    assert.equal(payload.role, "user");
    assert.equal(payload.exp - payload.iat, 3600); // JWT_EXPIRES_IN=1h
  });

  it("normaliza el email (trim + minúsculas) antes de buscar al usuario", async () => {
    const res = await login({ ...credentials, email: "  ANA@Mail.com " });

    assert.equal(res.status, 200);
  });

  it("responde 401 con el mismo mensaje si el email no existe o la contraseña es incorrecta", async () => {
    const wrongEmail = await login({ ...credentials, email: "nadie@mail.com" });
    const wrongPassword = await login({ ...credentials, password: "Incorrecta123" });

    assert.equal(wrongEmail.status, 401);
    assert.equal(wrongPassword.status, 401);
    assert.equal(wrongEmail.body.message, "Credenciales inválidas");
    assert.deepEqual(wrongEmail.body, wrongPassword.body);
    assert.equal(getAuthCookie(wrongEmail), undefined);
    assert.equal(getAuthCookie(wrongPassword), undefined);
  });

  it("responde 400 indicando qué campo falta", async () => {
    const res = await login({ email: credentials.email });

    assert.equal(res.status, 400);
    assert.equal(res.body.message, "Faltan campos obligatorios: password");
  });
});

describe("GET /api/sessions/current", () => {
  it("con la cookie del login responde 200 y solo { id, email, role }", async () => {
    const agent = request.agent(app); // guarda y reenvía cookies como un navegador
    await agent.post("/api/sessions/login").send(credentials);
    const res = await agent.get("/api/sessions/current");

    assert.equal(res.status, 200);
    assert.deepEqual(Object.keys(res.body.payload).sort(), ["email", "id", "role"]);
    assert.equal(res.body.payload.email, "ana@mail.com");
    assert.equal(res.body.payload.role, "user");
  });

  it("sin cookie responde 401", async () => {
    const res = await current();

    assert.equal(res.status, 401);
    assert.equal(res.body.message, "No autenticado");
  });

  it("con un token manipulado (role cambiado a admin) responde 401", async () => {
    const token = getToken(getAuthCookie(await login(credentials)));
    const [header, payload, signature] = token.split(".");
    const forgedPayload = JSON.parse(Buffer.from(payload, "base64url").toString());
    forgedPayload.role = "admin";
    const forgedToken = [
      header,
      Buffer.from(JSON.stringify(forgedPayload)).toString("base64url"),
      signature,
    ].join(".");

    const res = await current().set("Cookie", `currentUser=${forgedToken}`);

    assert.equal(res.status, 401);
    assert.equal(res.body.message, "No autenticado");
  });

  it("con un token firmado con otra clave responde 401", async () => {
    const token = jwt.sign({ id: "123", email: "ana@mail.com", role: "admin" }, "otra-clave");

    const res = await current().set("Cookie", `currentUser=${token}`);

    assert.equal(res.status, 401);
  });

  it("con un token expirado responde 401", async () => {
    const token = jwt.sign(
      { id: "123", email: "ana@mail.com", role: "user" },
      TEST_JWT_SECRET,
      { expiresIn: -10 },
    );

    const res = await current().set("Cookie", `currentUser=${token}`);

    assert.equal(res.status, 401);
    assert.equal(res.body.message, "No autenticado");
  });
});

describe("POST /api/sessions/logout", () => {
  it("elimina la cookie currentUser", async () => {
    const agent = request.agent(app);
    await agent.post("/api/sessions/login").send(credentials);
    const res = await agent.post("/api/sessions/logout");
    const cookie = getAuthCookie(res);

    assert.equal(res.status, 200);
    assert.equal(res.body.message, "Sesión cerrada");
    assert.match(cookie, /^currentUser=;/);
    assert.match(cookie, /Expires=Thu, 01 Jan 1970/);
  });

  it("responde 200 aunque no haya una sesión activa", async () => {
    const res = await request(app).post("/api/sessions/logout");

    assert.equal(res.status, 200);
  });
});

describe("Flujo completo", () => {
  it("registro → login → /current → logout → /current responde 401", async () => {
    const agent = request.agent(app);
    const newUser = { first_name: "Luis", last_name: "Gómez", email: "luis@mail.com", password: "Secreta123" };

    const registerRes = await agent.post("/api/sessions/register").send(newUser);
    const loginRes = await agent.post("/api/sessions/login").send({ email: newUser.email, password: newUser.password });
    const currentRes = await agent.get("/api/sessions/current");
    const logoutRes = await agent.post("/api/sessions/logout");
    const afterLogoutRes = await agent.get("/api/sessions/current");

    assert.equal(registerRes.status, 201);
    assert.equal(loginRes.status, 200);
    assert.equal(currentRes.status, 200);
    assert.equal(currentRes.body.payload.email, "luis@mail.com");
    assert.equal(logoutRes.status, 200);
    assert.equal(afterLogoutRes.status, 401);
  });
});