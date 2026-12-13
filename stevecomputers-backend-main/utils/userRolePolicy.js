const assignableRoles = ["user", "admin", "superadmin"];

const getUserRoleChangeError = (currentRole, nextRole, isSelf) => {
  if (!assignableRoles.includes(nextRole)) return "Invalid user role";
  if (isSelf) return "You cannot change your own role";
  if (currentRole === "superadmin") return "Cannot modify another superadmin";
  return null;
};

module.exports = getUserRoleChangeError;
