# Sales assistant

The storefront chat runs on in-house conversation logic and the existing MongoDB catalog. It does not call an AI provider and needs no OpenAI/Gemini key, paid AI subscription, or extra package.

- Product searches read current names, prices, and stock from the `Product` collection. Broad requests such as “cartridge” return matching catalog choices and ask which model the customer means. Numbered choices are carried in chat state so a reply such as “3” resolves to the offered product.
- Follow-up turns keep selected product IDs, quantities, and the last numbered options in browser chat state. The backend reloads product records before quoting or preparing a handoff, so client-supplied prices are never trusted.
- Super admins control chat price visibility and numeric stock counts in Store Settings. Prices are shown by default; numeric stock counts are hidden by default. When prices are hidden, replies direct customers to request a team quote.
- Quantity changes and bundles are recalculated from current catalog prices. No combo discount is assumed.
- POS, CCTV, repairs, and training replies use the published service details in `salesAssistantCatalog.js`; services without a published price remain quote-only.
- Agent and support requests route before catalog search, so short replies such as “agent” never repeat a product quote. Confirmed products ask only for quantity and expose hot-agent live-chat and WhatsApp actions with the item and conversation carried over.
- A specific product/model query with no catalog match, such as “bizhub 163,” is treated as an availability/sourcing request and immediately handed to the hot agents with the exact query in the summary. Catalog products without a listed price use the same handoff.
- A WhatsApp summary is prepared for human handoffs and buying/booking requests. Customers choose whether to continue in the agent chat, send the prepared WhatsApp message, or message the whole online team.
- Loan or financing questions ask for the target item/budget, upfront amount or repayment period, and intended use. A provided amount or readiness signal prepares a WhatsApp handoff with the loan/budget details and recent conversation.

Keep the service catalog aligned with published storefront information. If the chat cannot match a product safely, it asks for the model or suggests a team check rather than guessing.
