import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { setupTestApp } from "./helpers/setup.js";

let app;
let User;
let teardown;

before(async () => {
  ({ app, User, teardown } = await setupTestApp());
});

after(async () => {
  await teardown();
});

beforeEach(async () => {
  await User.deleteMany({}); // cada test empieza con la base vacía
});

const validUser = {
  first_name: "Ana",
  last_name: "Pérez",
  email: "Ana@Mail.com ",
  password: "Secreta123",
};

const register = (body) =>
  request(app).post("/api/sessions/register").send(body);

describe("POST /api/sessions/register", () => {
  it("registra un usuario y no devuelve la contraseña", async () => {
    const res = await register(validUser);

    assert.equal(res.status, 201);
    assert.equal(res.body.payload.email, "ana@mail.com");
    assert.equal(res.body.payload.role, "user");
    assert.equal("password" in res.body.payload, false);
  });

  it("responde 400 indicando qué campos faltan", async () => {
    const res = await register({ last_name: "Pérez", password: "Secreta123" });

    assert.equal(res.status, 400);
    assert.match(res.body.message, /Faltan campos obligatorios/);
    assert.match(res.body.message, /first_name/);
    assert.match(res.body.message, /email/);
  });

  it("responde 400 si un campo no es de tipo string", async () => {
    const res = await register({ ...validUser, first_name: 0 });

    assert.equal(res.status, 400);
    assert.match(res.body.message, /tipo string: first_name/);
  });

  it("responde 400 si un campo solo tiene espacios", async () => {
    const res = await register({ ...validUser, first_name: "   " });

    assert.equal(res.status, 400);
    assert.match(res.body.message, /no pueden estar vacíos: first_name/);
  });

  it("responde 400 si el email tiene formato inválido", async () => {
    const res = await register({ ...validUser, email: "ana-mail.com" });

    assert.equal(res.status, 400);
    assert.equal(res.body.message, "Formato de email inválido");
  });

  it("responde 400 si la contraseña es demasiado corta", async () => {
    const res = await register({ ...validUser, password: "123" });

    assert.equal(res.status, 400);
    assert.match(res.body.message, /al menos 6 caracteres/);
  });

  it("responde 409 si el email ya está registrado (comparando el email normalizado)", async () => {
    await register(validUser);
    const res = await register({ ...validUser, email: "ana@mail.com" });

    assert.equal(res.status, 409);
    assert.equal(res.body.message, "El email ya está registrado");
  });

  it("guarda la contraseña hasheada con bcrypt, nunca en texto plano", async () => {
    await register(validUser);
    const user = await User.findOne({ email: "ana@mail.com" }).lean();

    assert.notEqual(user.password, validUser.password);
    assert.match(user.password, /^\$2b\$/);
  });

  it("ignora el rol enviado en el body y registra con rol user", async () => {
    const res = await register({ ...validUser, role: "admin" });
    const user = await User.findOne({ email: "ana@mail.com" }).lean();

    assert.equal(res.status, 201);
    assert.equal(res.body.payload.role, "user");
    assert.equal(user.role, "user");
  });

  it("responde 409 (no 500) si dos registros simultáneos usan el mismo email", async () => {
    const [res1, res2] = await Promise.all([
      register(validUser),
      register(validUser),
    ]);
    const statuses = [res1.status, res2.status].sort();
    const total = await User.countDocuments({ email: "ana@mail.com" });

    assert.deepEqual(statuses, [201, 409]);
    assert.equal(total, 1);
  });
});