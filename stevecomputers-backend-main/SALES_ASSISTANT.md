# Sales assistant

The storefront chat runs on in-house conversation logic and the existing MongoDB catalog. It does not call an AI provider and needs no OpenAI/Gemini key, paid AI subscription, or extra package.

- Product searches read current names, prices, and stock from the `Product` collection. Broad requests such as “cartridge” return matching catalog choices and ask which model the customer means.
- Follow-up turns keep selected product IDs and quantities in the browser chat state. The backend reloads those records before quoting or preparing a handoff, so client-supplied prices are never trusted.
- Quantity changes and bundles are recalculated from current catalog prices. No combo discount is assumed.
- POS, CCTV, repairs, and training replies use the published service details in `salesAssistantCatalog.js`; services without a published price remain quote-only.
- A WhatsApp summary is prepared only when the customer asks to buy, book, or speak with the team (or confirms the chat’s handoff question). The customer chooses a contact and sends it themselves.

Keep the service catalog aligned with published storefront information. If the chat cannot match a product safely, it asks for the model or suggests a team check rather than guessing.
