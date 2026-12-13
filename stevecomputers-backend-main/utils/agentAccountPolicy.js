const canLinkExistingAccount = (role, hasPassword) =>
  !hasPassword && ["admin", "superadmin", "agent"].includes(role);

module.exports = { canLinkExistingAccount };
