# Zad (زاد)

**Tatweer Hackathon Edition 2 · Track 2: Community · "From visitors to opportunity"**

**Videos:** [Zad film (90 s)](docs/zad-film.mp4) · [Product walkthrough (2 min)](docs/zad-walkthrough.mp4) · [WhatsApp seller demo, recorded live (1 min)](docs/whatsapp-demo.mp4)

*Zad* is the provision a traveller carries home. Zad turns every Liwa Festival visitor into a lasting customer of the Al Dhafra family they bought from. Sellers run their shop with a voice note or a photo, in Arabic, on the web today and on WhatsApp next; visitors keep buying long after the drive home, in their own language.

---

## 1. The problem: the value drives home with the visitors

- Liwa International Festival welcomed **more than 700,000 visitors** in its last edition (12 Dec 2025 – 3 Jan 2026, Abu Dhabi Media Office). This edition runs **11 Dec 2026 – 2 Jan 2027**.
- Visitors buy from Al Dhafra families at the Liwa Village souq (dates, honey, oud and bukhoor, Sadu weaving, Talli embroidery, luqaimat, spices) and at ADAFSA's farmers' market. Many stalls are cash-only.
- Then they drive 2–4 hours home to Abu Dhabi, Dubai and the northern emirates. **Nothing connects the buyer back to the seller.** The next purchase goes to a supermarket in the city.
- The same pattern repeats at the Liwa Date Festival (July; 60,000+ visitors, about 150 heritage shops run by Emirati women) and the Al Dhafra Festival in Madinat Zayed.

**Why sellers don't sell online today.** The channels exist (noon via Khalifa Fund e-Empower, Instagram, WhatsApp Business), but each one needs things a small Al Dhafra seller lacks: English listings, product photography, someone answering customer chats all day, a delivery contract, and a way to reach buyers they met once. Selling online is a second job; Zad makes it a voice note.

## 2. Who gains, and what they gain

| Who | What they gain |
|---|---|
| **Al Dhafra sellers**: home producers, date farms, honey keepers, crafts women, small shops in Mezaira'a, Madinat Zayed, Ghayathi, Ruwais | Sales all year instead of only during festivals; buyers across the UAE; no app, no website, no English needed |
| **Young people of Al Dhafra** | Paid roles as *Zad hosts*: onboarding sellers in their town, photographing products, consolidating parcels on pickup days |
| **Visitors** | The exact dates or oud they loved, reordered from home in one message, in their own language |
| **The region** | Spending that keeps reaching Al Dhafra after the season, and data on what visitors want |

## 3. How it works

*This is the full design. The table [What works today](#what-works-today-and-what-is-next) shows which parts are live.*

### Seller side: WhatsApp, voice first, Arabic
1. The seller sends a voice note: *"30 kilos of Khlas today, 40 dirhams a kilo, and Sukkari finished."* Zad updates the catalogue, prices and stock.
2. The seller sends a photo; Zad writes the listing (product, grade, weight, price) in Arabic and English.
3. When an order arrives, the seller gets one message and confirms with one reply. **Nothing ships without the seller's confirmation.**
4. A daily summary voice note: orders, money due, pickups booked.

### Visitor side: the relationship survives the trip
1. At the stall, a QR code (printed or shown on the seller's phone) opens the seller's shop and a chat in the visitor's language: Arabic, English, Hindi, Urdu, Malayalam, Tagalog and more.
2. After the trip, reordering is one message: *"same as last time"*, or a photo of the empty box.
3. **Reorder timing:** Zad learns how fast each household uses each product (a 2 kg box of Khlas lasts this family about five weeks) and offers a reorder before it runs out. This is advice only, never an automatic order.
4. **Back in season:** visitors who opt in hear when the fresh rutab harvest starts in July and when the Liwa Date Festival opens, which brings them back outside the winter season.
5. Search across every Al Dhafra seller: *"Sukkari under 50 dirhams that can arrive by Thursday."*

### Delivery: booked by software, no warehouse, no fleet
- When the seller confirms, Zad books a courier through the courier's API and adds the fee to the order. Each seller chooses who pays: the buyer, the seller, or split.
- **Coverage is published:** Quiqup's fee schedule lists **Liwa, Ruwais, Ghayathi and Zayed City** as remote areas served on **Thursdays and Sundays**, with next-day delivery across all seven emirates. Pickup terms from these towns are being confirmed with Quiqup in writing.
- **Pickup-day grouping:** Zad groups each town's orders onto the next Thursday or Sunday run, so one collection serves many orders and the cost per parcel falls.
- Buyers get the tracking link in the same chat.
- Second carrier and city leg: Aramex or Emirates Post as fallback; Careem's delivery API for same-day last mile inside Abu Dhabi and Dubai once parcels reach a city hub.
- Payment goes from buyer to seller directly (payment link or cash on delivery). Zad never holds the money.

## What works today, and what is next

**Live:** https://zad.madiyan.workers.dev (visitors) · https://zad.madiyan.workers.dev/join (sellers) · [Pitch deck (PDF)](docs/deck/Zad-deck.pdf)

| | Working today | Next |
|---|---|---|
| **Visitors** | Search every stall in Arabic, English, Hindi, Urdu, Malayalam or Tagalog ("dates and honey in Liwa"); AI answers in the visitor's language and never invents a stall. Stall pages, saved stalls, sign-in with phone and PIN, checkout, private order links, **Same again** in one tap. Add a stall by photographing it or its price board. | Reorder reminders timed to how fast each household uses a product; "back in season" alerts (rutab in July) |
| **Sellers** | Sign up in Arabic in two steps. Add products by **voice note** (Whisper), **photo** of the product or price board (Llama 4 Scout), or typing; Zad writes each name in Arabic and English. Tap a product to edit price, stock or name. Confirm or decline orders with a final price. A QR code for the stall. Change anything by writing to Zad ("Khlas is now 40"). | Daily summary as a voice note |
| **WhatsApp** | The same seller agent runs on the WhatsApp Cloud API: voice notes, photos, and order alerts with Confirm / Decline buttons, replying in the seller's language (Arabic or English). Every message passes a safety check first, and Zad only changes the sender's own shop. Running on Meta's test number, which can reach five registered phones. **Judges:** watch the [WhatsApp demo video](docs/whatsapp-demo.mp4). | A production number so any seller can use it |
| **Hosts** | Operator console: call queue for sellers without WhatsApp, sellers who need help signing in, tester feedback, live numbers. Unanswered orders close after 24 hours. | Paid Zad hosts in each town |
| **Delivery** | Each confirmed order gets the next Thursday or Sunday pickup run (Quiqup serves Liwa, Ruwais, Ghayathi and Madinat Zayed on those days) and runs are grouped by town; the host books the courier. | Booking through the Quiqup API once the account is approved |

## How sellers take part (they barely have to)

Sellers are busy and will not use an app. Zad works at every level of effort:

| Seller effort | What happens |
|---|---|
| **None** | Visitors photograph the stall or its price board. Zad reads the name, products, prices, phone and Instagram and lists the stall as "spotted by visitors". Orders reach the seller through a Zad host who calls them. |
| **Forwards text or screenshots** | Any WhatsApp text, voice note, Instagram screenshot or price list sent to Zad becomes their catalogue. If their number was on a visitor's photo, the stall is linked to them automatically. |
| **Replies to an order** | One word is enough: "تمام", "ok" or 👍 confirms; "لا" declines. Zad books the pickup and tells them the day. |

## 4. Built on Cloudflare and Workers AI

| Job | Technology |
|---|---|
| Arabic and multilingual voice notes → text | Workers AI · Whisper |
| Stall photo, price board or screenshot → stall and product listings | Workers AI · Llama 4 Scout (Mistral Small 3.1 and Llama 3.2 Vision as fallbacks) |
| Seller agent (catalogue and order actions) and visitor search, in any language | Workers AI · Llama 3.3 70B |
| Search across all stalls ("Ask the festival") | Llama 3.3 over the stall index; Vectorize once the index grows |
| Voice replies to sellers (next) | Workers AI text-to-speech |
| Sellers, products, orders, sessions, feedback, analytics | D1 |
| Photos | Workers KV |
| Seller channel | Mobile web app (live) and WhatsApp Cloud API (test number) |
| Visitor channel | Web page, no install: ask, add a stall by photo, save, order, "same again" |
| Courier booking and tracking (next) | Quiqup API, Aramex / Emirates Post as fallback; booked by a host until then |

Running cost per seller is close to zero, which is what lets Zad keep running after the hackathon.

## 5. What already exists, and how Zad is different

| Existing | What it does | Why it doesn't solve this |
|---|---|---|
| noon (Khalifa Fund e-Empower) | Marketplace for verified local businesses | English listings, catalogue management and fulfilment rules; no link to the visitor the seller met |
| Instagram / WhatsApp Business | Free storefront and chat | The seller answers every message by hand, mostly in Arabic only; no delivery booking |
| Sougha, Irthi | Support and sales for Emirati crafts | Crafts only; institution-led curation, not every small seller |
| Liwa Festival official app | Schedule, venues, camping bookings, vendor sign-up | Serves the festival days, not what happens after |
| Courier apps (Quiqup, Aramex) | Delivery | The seller still needs a shop, customers and someone to book |

**Zad's difference:** it keeps the visitor–seller relationship after the visit, it is run entirely by voice notes in the seller's language, it predicts reorders, and it books grouped deliveries from remote Al Dhafra towns automatically.

## 6. Sustainability and business model

- **Commission:** 5–8% on orders after an initial free season. That covers messaging, AI and hosting, which cost a fraction of that per order.
- **Delivery at cost:** the courier fee is passed through with no margin, so sellers trust it.
- **Zad hosts:** young people in each town earn a share of commission for the sellers they onboard and support.
- **Institutional partners:** the model fits ADAFSA (farmers' market sellers), the Khalifa Fund and Sougha (supported producers), and the Department of Culture and Tourism (festival vendors). Any of them could fund onboarding at scale.

## 7. The data the region gains

With consent and in aggregate only:
- what visitors buy, from which emirates, and how often they reorder;
- which products sell out and which are asked for but not available (signals for new local businesses);
- the real value that reaches Al Dhafra after each festival.

Today, nobody can measure this.

## 8. Growth path

1. **Winter 2026–27:** Liwa International Festival sellers and the farmers' market.
2. **2027:** Liwa Date Festival (July), Al Dhafra Festival, Madinat Zayed and Ruwais shops; first Zad hosts.
3. **2027–28:** experiences as well as products (farm visits at harvest, Sadu workshops, desert guiding by local youth), booked through the same chat.
4. **Beyond:** the same model for every UAE region whose visitors leave after a season (Al Ain, Hatta, the east coast).

## 9. Proof so far

Zad passed Milestone 3. Everyone below used the live site on their own phone; names are removed and quotes are shared with permission.

| Tester | Tried | Ease (1–5) | Would use it | What they said |
|---|---|---|---|---|
| Visitor, Dubai | Searched, found a product, ordered | 5 | Yes | "The search and finding the product, and ordering was smooth." Asked how a seller adds a whole catalogue. |
| Seller, first festival (Global Village); customers reach them on WhatsApp | Signed up, added products by voice | 5 | Yes | "The voice product adding" worked best. Missing: product edit. Confusing: the message history under the add screen. |

**What changed because of them** (commit `1bd758e`): sellers now tap a product to edit its name, price, stock or availability, and the conversation with Zad moved to its own Messages screen. The visitor's question (how does a seller add a whole catalogue?) is answered by the seller side: one photo of a price board or one voice note lists many products at once.

**Numbers from the live site** (18 Dec): 3 real stalls besides the 2 labelled demo stalls (2 signed up themselves, 1 added by a visitor's photo), 10 live products, 3 orders placed during testing. Orders that no seller confirmed closed automatically after 24 hours, as designed.

**Still to measure with Al Dhafra sellers:** orders and AED reaching them, reorders, and minutes per day a seller spends on online sales.

## 10. Plan

| Date | Goal | Status |
|---|---|---|
| 10 Dec | Plan, repo, first Worker | Done |
| 11–14 Dec | Seller agent (voice, photo, text), visitor search, orders, WhatsApp on a test number, sign-up and sign-in | Done |
| 15 Dec | **Milestone 3:** core tested by real people, feedback recorded | Passed |
| 16–18 Dec | Product edit and Messages screen from tester feedback; Al Dhafra seller outreach; deck and demo video | Done / in progress |
| 19 Dec | **Final submission** | |
| 26 Dec | Finals in Mezaira'a: live demo with sellers' stalls and printed QR codes | |
| Jan 2027 | Production WhatsApp number, Quiqup API booking, first Zad hosts, reorder reminders | |

## AI tools used

| Where | Tool |
|---|---|
| Voice notes to text (Arabic and other languages) | Workers AI · `@cf/openai/whisper-large-v3-turbo` |
| Reading stall photos, price boards and screenshots | Workers AI · `@cf/meta/llama-4-scout-17b-16e-instruct`, with `@cf/mistralai/mistral-small-3.1-24b-instruct` and `@cf/meta/llama-3.2-11b-vision-instruct` as fallbacks |
| Seller agent, visitor search answers, Arabic/English names, reading free-text answers | Workers AI · `@cf/meta/llama-3.3-70b-instruct-fp8-fast` |
| Building the product: code, tests, translation review, research | Claude Code (Anthropic) |

## 11. Risks and how we handle them

| Risk | Handling |
|---|---|
| Sellers wary of a new channel | Free first season; seller confirms every order; no money passes through Zad |
| Food licensing | Onboard sellers that hold a trade or home-business licence |
| Courier pickup from remote towns | Quiqup Thursday/Sunday runs; Emirates Post branch drop-off as fallback |
| Arabic dialect speech recognition | Seller confirms every catalogue change; text fallback |

## Data and privacy

Personal data is collected only with consent. Names and phone numbers are removed from anything published in this repository.

## Sources

- [Abu Dhabi Media Office: Liwa International Festival, 700,000+ visitors](https://www.mediaoffice.abudhabi/en/arts-culture/liwa-international-festival-2026-liwa-2026-highlights-al-dhafra-region-as-leading-winter-tourism-destination-in-abu-dhabi/)
- [Abu Dhabi Media Office: this edition, 11 Dec 2026 – 2 Jan 2027](https://www.mediaoffice.abudhabi/en/arts-culture/under-the-patronage-of-hamdan-bin-zayed-liwa-international-festival-2027-liwa-2027-to-take-place-in-al-dhafra-region/)
- [WAM: ADAFSA farmers' market at Liwa International Festival](https://www.wam.ae/en/article/bn6d74s-adafsa-organises-farmers’-market-liwa)
- [Khaleej Times: Liwa Dates Festival, 60,000+ visitors](https://www.khaleejtimes.com/uae/over-60000-visit-liwa-dates-festival-in-abu-dhabi)
- [Quiqup fee schedule: remote areas served Thursdays and Sundays](https://www.quiqup.com/terms-of-service/terms-of-service-self-service-24-10-11)
- [Abu Dhabi Media Office: Khalifa Fund e-Empower with noon](https://www.mediaoffice.abudhabi/en/economy/khalifa-fund-partners-with-nooncom-to-empower/)

## License

MIT
