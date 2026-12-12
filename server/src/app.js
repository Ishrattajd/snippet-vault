const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/auth");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();
const snippetRoutes = require("./routes/snippets");
app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/snippets", snippetRoutes);


app.use(notFound);
app.use(errorHandler);



module.exports = app;