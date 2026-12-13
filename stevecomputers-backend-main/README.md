# Steve Computer Warehouse API

## Agent and enquiry setup

1. Configure the backend's existing `MONGO_URI` and `JWT_SECRET` environment variables.
2. From this directory, run `npm run seed:agents` once to add the initial agent roster. The seed is safe to rerun and does not overwrite existing agent settings.
3. Sign in as a superadmin and open **Agent Management** to add phone numbers, set initial availability, mark hot agents, and optionally create agent inbox logins. Agent passwords must be at least eight characters. Agents can also mark themselves online or away from their inbox.
4. Public storefront enquiries are saved in MongoDB and assigned to all agents who are active and online when the message arrives. Admins can view the shared inbox; linked agent accounts can view and reply to their assigned enquiries.
5. To add an existing admin or superadmin to the agent roster, enter that account's email and leave the password blank. Its existing role and credentials stay unchanged. A new agent login needs a new email and a password; leaving both login fields blank creates a roster-only entry.

## Customer profiles and store contact

Customer registration and profile updates store phone, street address, city, state, and postal code. The optional WhatsApp number is managed under **Store Settings** in the superadmin dashboard and is exposed to the storefront through `GET /api/settings/public`. The initial value preserves the existing store number; updates are stored in MongoDB and normalized for WhatsApp links.

Run `npm test` from this directory to execute the backend utility and agent-account policy tests.
