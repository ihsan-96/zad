import { bindings, defineConfig, triggers } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "zad",
		compatibilityDate: "2026-10-01",
		compatibilityFlags: ["nodejs_compat"],
		entrypoint,
		// Hourly: close orders nobody confirmed within 24 hours.
		triggers: [triggers.scheduled({ schedule: "17 * * * *" })],
		env: {
			AI: bindings.ai(),
			DB: bindings.d1({ name: "zad" }),
			MEDIA: bindings.kv(),
			// WhatsApp Cloud API (seller channel)
			WA_TOKEN: bindings.secret(),
			WA_PHONE_NUMBER_ID: bindings.secret(),
			WA_VERIFY_TOKEN: bindings.secret(),
			WA_PIN: bindings.secret(),
			// Meta app secret: proves webhook posts come from Meta (X-Hub-Signature-256). "none" = not checked.
			WA_APP_SECRET: bindings.secret(),
			// "test": Meta's test number, which only answers the phones listed in the app (the site says so and offers it to them).
			// "live": a real number anyone can message. "off": WhatsApp is not shown. Change with WA_NUMBER when the real number is registered.
			WA_MODE: bindings.text("test"),
			WA_NUMBER: bindings.text("15556430741"),
			// Protects the operator console
			ADMIN_KEY: bindings.secret(),
			// Courier (optional until an API key is issued)
			QUIQUP_API_KEY: bindings.secret(),
			DELIVERY_FEE_AED: bindings.text("35"),
		},
	},
});
