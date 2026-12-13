import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { apiUrl } from "../../lib/api";

const Users = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingUserId, setUpdatingUserId] = useState("");
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const token = localStorage.getItem("token");

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(apiUrl("/api/users"), {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load users");
      if (!Array.isArray(data)) throw new Error("The users response was invalid");
      setUsers(data);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    Promise.resolve().then(fetchUsers);
  }, [fetchUsers]);

  const changeRole = async (id, role) => {
    setUpdatingUserId(id);
    try {
      const response = await fetch(apiUrl(`/api/users/${id}/role`), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ role })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to update user role");
      toast.success(role === "admin"
        ? "User is now an admin. They must sign out and back in to refresh access."
        : "Admin role removed");
      await fetchUsers();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setUpdatingUserId("");
    }
  };

  return (
    <div className="p-6">
      <h1 className="mb-2 text-xl font-bold">Users</h1>
      <p className="mb-4 text-sm text-gray-600">
        Agent login accounts appear here too. Promoting an agent login gives it admin access; they must sign out and back in to refresh their access. Roster-only agents need a login created in Agent Management first.
      </p>

      <div className="overflow-x-auto rounded bg-white shadow">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="bg-gray-100">
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Role</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td className="p-4 text-center text-gray-500" colSpan="4">Loading users…</td></tr>
            ) : users.length === 0 ? (
              <tr><td className="p-4 text-center text-gray-500" colSpan="4">No users found.</td></tr>
            ) : users.map((listedUser) => (
              <tr key={listedUser._id} className="border-t">
                <td className="p-3">{listedUser.name}</td>
                <td className="p-3">{listedUser.email}</td>
                <td className="p-3 capitalize">{listedUser.role === "agent" ? "Agent login" : listedUser.role}</td>
                <td className="p-3">
                  {user?.role === "superadmin" && listedUser.role !== "superadmin" ? (
                    <div className="flex flex-wrap gap-2">
                      {listedUser.role !== "admin" && (
                        <button
                          type="button"
                          disabled={updatingUserId === listedUser._id}
                          onClick={() => changeRole(listedUser._id, "admin")}
                          className="rounded bg-blue-700 px-3 py-1.5 font-medium text-white hover:bg-blue-800 disabled:opacity-50"
                        >
                          {updatingUserId === listedUser._id ? "Saving…" : "Make Admin"}
                        </button>
                      )}
                      {listedUser.role === "admin" && (
                        <button
                          type="button"
                          disabled={updatingUserId === listedUser._id}
                          onClick={() => changeRole(listedUser._id, "user")}
                          className="rounded border border-gray-300 px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                        >
                          {updatingUserId === listedUser._id ? "Saving…" : "Remove Admin"}
                        </button>
                      )}
                    </div>
                  ) : listedUser.role === "superadmin" ? (
                    <span className="text-xs text-gray-400">Protected</span>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Users;
