import { useEffect, useState } from "react";
import { apiUrl } from "../lib/api";

const useAgentRoster = () => {
  const [agents, setAgents] = useState([]);

  useEffect(() => {
    let active = true;

    const refreshAgents = async () => {
      try {
        const response = await fetch(apiUrl("/api/agents/public"));
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load online agents");
        if (active) setAgents(data);
      } catch (error) {
        if (active) console.error(error);
      }
    };

    Promise.resolve().then(refreshAgents);
    const interval = window.setInterval(refreshAgents, 30000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  return agents;
};

export default useAgentRoster;
