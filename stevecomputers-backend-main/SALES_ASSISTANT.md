# Sales assistant setup

The public sales chat uses the OpenAI API from the backend. Configure `OPENAI_API_KEY` in the backend deployment environment; optionally set `OPENAI_MODEL` to a supported chat-completions model. Do not put either setting in frontend configuration or commit API keys.

The assistant provides four backend tools:

- `search_products` reads names, prices, and stock from the live product collection.
- `get_service_info` returns published service details and scoping questions. Its POS package details mirror the current storefront page; update this catalog when those published details change. Services without a published price are explicitly quote-only.
- `calculate_bundle` calculates line totals and stock availability from live catalog records; it does not invent or apply discounts.
- `prepare_handoff` builds a WhatsApp-ready summary with verified product details and recent chat context. The customer must choose a contact and send the message themselves.

Chat messages are sent to OpenAI to generate replies. Configure the provider account and its data-handling settings accordingly. If the key is missing or the provider is unavailable, the endpoint returns an error and the widget directs the customer to the team instead.
