const express = require("express");
const {
  getAllUsers,
  getUserById,
  updateProfile,
  changePassword,
  updateUserStatus,
  deleteUser,
  createStaff,
  changeUserRole,
} = require("../controllers/userController");
const { protect, authorise } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const { idParams, noQuery } = require("../validators/common");
const {
  profileBody,
  changePasswordBody,
  statusBody,
  userListQuery,
  createStaffBody,
  roleBody,
} = require("../validators/userSchemas");

const router = express.Router();
const adminOnly = [protect, authorise("admin")];

// The signed-in user's own account
router.put("/profile", protect, validate({ body: profileBody }), updateProfile);
router.patch("/change-password", protect, validate({ body: changePasswordBody }), changePassword);

// Staff routes
router.get("/", adminOnly, validate({ query: userListQuery }), getAllUsers);
router.post("/", adminOnly, validate({ body: createStaffBody }), createStaff);
router.get(
  "/:id",
  protect,
  authorise("admin", "librarian"),
  validate({ params: idParams, query: noQuery }),
  getUserById
);
router.patch(
  "/:id/status",
  adminOnly,
  validate({ params: idParams, body: statusBody }),
  updateUserStatus
);
router.patch(
  "/:id/role",
  adminOnly,
  validate({ params: idParams, body: roleBody }),
  changeUserRole
);
router.delete("/:id", adminOnly, validate({ params: idParams }), deleteUser);

module.exports = router;