# Zad (زاد)

**Tatweer Hackathon Edition 2, Track 2: Community — "From visitors to opportunity"**

*Zad* is what a traveller carries home. Zad lets Al Dhafra's shops, farms and home producers keep selling to Liwa Festival visitors after the visitors have gone home.

## The problem

Liwa International Festival drew more than 700,000 visitors in its last edition (Abu Dhabi Media Office). They buy dates, honey, oud, Sadu weaving and sweets at the festival souq and at the ADAFSA farmers' market, then drive back to Abu Dhabi, Dubai and beyond. There is no way to buy again from the same family, so most of the value leaves with them.

Selling online needs English, product photos, a website, someone answering customers all day and a delivery contract. Most small Al Dhafra sellers have none of these.

## What Zad does

- **Seller side (WhatsApp, voice first):** the seller sends voice notes and photos in Arabic, for example "30 kg of Khlas today, 40 dirhams a kilo". Zad keeps the catalogue, prices and stock, and asks the seller to confirm each order with one reply.
- **Visitor side:** a QR code at the stall opens the seller's shop and a chat in the visitor's own language. After the trip, the visitor reorders in one message ("same as last time"). Zad learns how often each household buys and offers a reorder when they are likely to run out.
- **Delivery by software only:** Zad books a courier pickup from the seller through courier APIs and adds the fee to the order, paid by the buyer or the seller. Orders from the same town are grouped into one pickup to cut cost.
- **Back in season:** visitors who opt in hear about the July date harvest and the Liwa Date Festival, which brings them back outside festival season.

## Built on

Cloudflare Workers, Durable Objects (one per seller and per buyer), D1, R2, Vectorize and Workers AI: Whisper for voice notes, a vision model to turn photos into listings, an LLM agent for chat and translation, text-to-speech for voice replies in the seller's language. The WhatsApp Cloud API is the seller channel.

## Plan

| Date | Goal |
|---|---|
| 10 Dec | Repo, plan, seller outreach list |
| 11–13 Dec | Working core: voice note → catalogue → buyer chat → order → seller confirms. First sellers onboarded remotely |
| 15 Dec | Milestone 3: core tested with real sellers and buyers, feedback recorded |
| 16–19 Dec | Courier booking, reorder reminders, measured results (orders, AED to Al Dhafra sellers), deck and video |

## Data and privacy

Personal data is collected only with consent. Names and phone numbers are removed from anything published here.

## License

MIT
