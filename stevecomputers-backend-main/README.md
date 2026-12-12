# Steve Computer Warehouse API

## Agent and enquiry setup

1. Configure the backend's existing `MONGO_URI` and `JWT_SECRET` environment variables.
2. From this directory, run `npm run seed:agents` once to add the initial agent roster. The seed is safe to rerun and does not overwrite existing agent settings.
3. Sign in as a superadmin and open **Agent Management** to add phone numbers, set initial availability, mark hot agents, and optionally create agent inbox logins. Agent passwords must be at least eight characters. Agents can also mark themselves online or away from their inbox.
4. Public storefront enquiries are saved in MongoDB and assigned to all agents who are active and online when the message arrives. Admins can view the shared inbox; linked agent accounts can view and reply to their assigned enquiries.

No additional environment variables are required for these features.
