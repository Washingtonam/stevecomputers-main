import { Navigate } from "react-router-dom";

const AgentRoute = ({ children }) => {
  const user = JSON.parse(localStorage.getItem("user"));

  if (!user || user.role !== "agent") {
    return <Navigate to="/login" replace />;
  }

  return children;
};

export default AgentRoute;
