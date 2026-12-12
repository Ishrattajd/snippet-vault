const express = require("express");
const {
  getSnippets,
  createSnippet,
  updateSnippet,
  deleteSnippet,
} = require("../controllers/snippetController");
const { protect } = require("../middleware/auth");

const router = express.Router();

router.use(protect); // every snippet route requires login

router.route("/").get(getSnippets).post(createSnippet);
router.route("/:id").put(updateSnippet).delete(deleteSnippet);

module.exports = router;