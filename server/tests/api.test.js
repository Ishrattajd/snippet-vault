// Use a separate database so real data is never touched
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/snippet-vault-test";
process.env.JWT_SECRET = "test_secret";

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../src/app");

const userA = { name: "Alice", email: "alice@example.com", password: "secret123" };
const userB = { name: "Bob", email: "bob@example.com", password: "secret123" };
const validSnippet = {
  title: "List running containers",
  code: "docker ps",
  language: "bash",
  tags: ["Docker", " containers ", "docker"],
};

let tokenA;
let tokenB;
let snippetId;

const auth = (token) => ({ Authorization: `Bearer ${token}` });

before(async () => {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  await mongoose.connection.dropDatabase(); // start clean
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe("Health and unknown routes", () => {
  it("GET /api/health returns ok", async () => {
    const res = await request(app).get("/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.body.status, "ok");
  });

  it("unknown route returns 404 JSON", async () => {
    const res = await request(app).get("/api/nothing");
    assert.equal(res.status, 404);
    assert.match(res.body.message, /Route not found/);
  });
});

describe("Auth", () => {
  it("register creates a user and returns a token", async () => {
    const res = await request(app).post("/api/auth/register").send(userA);
    assert.equal(res.status, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.password, undefined);
    tokenA = res.body.token;
  });

  it("register stores a hashed password", async () => {
    const stored = await mongoose.connection
      .collection("users")
      .findOne({ email: userA.email });
    assert.notEqual(stored.password, userA.password);
    assert.ok(stored.password.startsWith("$2"));
  });

  it("duplicate email returns 409", async () => {
    const res = await request(app).post("/api/auth/register").send(userA);
    assert.equal(res.status, 409);
  });

  it("short password returns 400", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "X", email: "x@example.com", password: "123" });
    assert.equal(res.status, 400);
  });

  it("invalid email returns 400", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "X", email: "not-an-email", password: "secret123" });
    assert.equal(res.status, 400);
  });

  it("login with correct password returns a token", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: userA.email, password: userA.password });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
  });

  it("login with wrong password returns 401", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: userA.email, password: "wrongpass" });
    assert.equal(res.status, 401);
  });

  it("/me without token returns 401", async () => {
    const res = await request(app).get("/api/auth/me");
    assert.equal(res.status, 401);
  });

  it("/me with a garbage token returns 401", async () => {
    const res = await request(app).get("/api/auth/me").set(auth("garbage"));
    assert.equal(res.status, 401);
  });

  it("/me with a valid token returns the user without password", async () => {
    const res = await request(app).get("/api/auth/me").set(auth(tokenA));
    assert.equal(res.status, 200);
    assert.equal(res.body.email, userA.email);
    assert.equal(res.body.password, undefined);
  });
});

describe("Snippets", () => {
  before(async () => {
    const res = await request(app).post("/api/auth/register").send(userB);
    tokenB = res.body.token;
  });

  it("requires a token", async () => {
    const res = await request(app).get("/api/snippets");
    assert.equal(res.status, 401);
  });

  it("create saves a snippet and cleans the tags", async () => {
    const res = await request(app)
      .post("/api/snippets")
      .set(auth(tokenA))
      .send(validSnippet);
    assert.equal(res.status, 201);
    assert.deepEqual(res.body.tags, ["docker", "containers"]);
    snippetId = res.body._id;
  });

  it("create without title returns 400", async () => {
    const res = await request(app)
      .post("/api/snippets")
      .set(auth(tokenA))
      .send({ code: "ls", language: "bash" });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /Title is required/);
  });

  it("create with invalid language returns 400", async () => {
    const res = await request(app)
      .post("/api/snippets")
      .set(auth(tokenA))
      .send({ ...validSnippet, language: "cobol" });
    assert.equal(res.status, 400);
  });

  it("a user field in the body is ignored", async () => {
    const res = await request(app)
      .post("/api/snippets")
      .set(auth(tokenA))
      .send({
        ...validSnippet,
        title: "Sneaky",
        user: new mongoose.Types.ObjectId().toString(),
      });
    assert.equal(res.status, 201);
    const me = await request(app).get("/api/auth/me").set(auth(tokenA));
    assert.equal(res.body.user, me.body._id);
  });

  it("list returns only my snippets", async () => {
    const res = await request(app).get("/api/snippets").set(auth(tokenA));
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 2);
  });

  it("search by title or tag works", async () => {
    const byTag = await request(app)
      .get("/api/snippets?search=containers")
      .set(auth(tokenA));
    assert.equal(byTag.body.length, 2);

    const byTitle = await request(app)
      .get("/api/snippets?search=sneaky")
      .set(auth(tokenA));
    assert.equal(byTitle.body.length, 1);
  });

  it("search with special characters does not crash", async () => {
    const res = await request(app)
      .get("/api/snippets?search=" + encodeURIComponent(".*(["))
      .set(auth(tokenA));
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, []);
  });

  it("filter by language works", async () => {
    const res = await request(app)
      .get("/api/snippets?language=python")
      .set(auth(tokenA));
    assert.deepEqual(res.body, []);
  });

  it("update changes the snippet", async () => {
    const res = await request(app)
      .put(`/api/snippets/${snippetId}`)
      .set(auth(tokenA))
      .send({ title: "Updated title" });
    assert.equal(res.status, 200);
    assert.equal(res.body.title, "Updated title");
  });

  it("update with invalid id returns 400", async () => {
    const res = await request(app)
      .put("/api/snippets/abc")
      .set(auth(tokenA))
      .send({ title: "x" });
    assert.equal(res.status, 400);
  });

  it("another user cannot see my snippets", async () => {
    const res = await request(app).get("/api/snippets").set(auth(tokenB));
    assert.deepEqual(res.body, []);
  });

  it("another user cannot update my snippet", async () => {
    const res = await request(app)
      .put(`/api/snippets/${snippetId}`)
      .set(auth(tokenB))
      .send({ title: "Hacked" });
    assert.equal(res.status, 404);
  });

  it("another user cannot delete my snippet", async () => {
    const res = await request(app)
      .delete(`/api/snippets/${snippetId}`)
      .set(auth(tokenB));
    assert.equal(res.status, 404);
  });

  it("owner can delete, and a second delete returns 404", async () => {
    const first = await request(app)
      .delete(`/api/snippets/${snippetId}`)
      .set(auth(tokenA));
    assert.equal(first.status, 200);

    const second = await request(app)
      .delete(`/api/snippets/${snippetId}`)
      .set(auth(tokenA));
    assert.equal(second.status, 404);
  });
});