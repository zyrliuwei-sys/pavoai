# EvoLink generation pricing — verified 2026-11-02

Public Chinese model pages and the live pricing directory were checked in the
browser. The directory reports an update date of 2026-10-30. Older English
pages and blog posts show different prices; do not substitute their rates.

## Basis

- Customer generation price = upstream **base generation** fee × **8**.
- 1,000 Pavo credits = $1. Credits are not EvoLink's own credits.
- Whole-credit charges round upward, so the difference is less than $0.001.
- One request produces one image or a text-to-video clip of the selected
  duration (default **5 seconds**). Video rows below are five-second examples;
  the charge scales with the selected integer seconds before rounding.
- Monthly and annual plans sell credits at this same rate; larger one-time
  packs add bonus credits (see Packages). Annual packages
  contain 12 monthly allocations, granted upfront. One-time purchases are
  finite credit packs. No package promises unlimited generation.

| Model             | Quality      | Upstream fee                 | Customer fee     | Pavo credits |
| ----------------- | ------------ | ---------------------------- | ---------------- | -----------: |
| Nano Banana 2     | 1K           | $0.063/image                 | $0.504/image     |          504 |
| Nano Banana 2     | 2K           | $0.094/image                 | $0.752/image     |          752 |
| Nano Banana 2     | 4K           | $0.141/image                 | $1.128/image     |        1,128 |
| Seedream 4        | 1K / 2K / 4K | $0.0225/image                | $0.180/image     |          180 |
| Wan 2.7           | 720p         | $0.080/second                | $3.20/5 seconds  |        3,200 |
| Wan 2.7           | 1080p        | $0.120/second                | $4.80/5 seconds  |        4,800 |
| Seedance 2.0      | 720p         | $0.199/second                | $7.96/5 seconds  |        7,960 |
| Seedance 2.0      | 1080p        | $0.497/second                | $19.88/5 seconds |       19,880 |
| Seedance 2.0 Fast | 720p         | $0.161/second (regular rate) | $6.44/5 seconds  |        6,440 |

Nano Banana output prices use the current pricing table's displayed USD
amounts. Seedream's page gives $0.0225 in the detailed comparison and 1.53
EvoLink credits, while its summary rounds this to $0.023. Its base image fee
does not change by resolution; remove the previous invented quality premiums.

The Seedance page still displays a 25% Fast promotion with an expiry of
**2026-10-06 (UTC+8)**. Because it has already expired, budget Fast at its
regular rate (approximately $0.161/second), not the displayed promotional
$0.121/second. Verify the account's actual rate before adjusting this again.
Fast supports 480p/720p, not 1080p. In Pavo's 1080p mode, the Fast switch
uses the Standard route and Standard price.

Nano Banana additionally bills input/output/thinking tokens. These variable
fees are **not included** in this base-fee multiplier and can reduce the
realized margin below 8× all-in cost. Web/image search and reference images
are not currently offered by this generator. No live paid generation was
submitted to verify these prices.

## Lower-cost models — verified 2026-12-13

Rates were read from each model's own EvoLink page, using the worked cost
examples where the headline price is rounded. No paid generation was run.

| Model                       | Quality | Upstream fee    | Default clip | Pavo credits |
| --------------------------- | ------- | --------------- | ------------ | -----------: |
| Grok Imagine Video 1.5 Lite | 480p    | $0.014/second   | 5 seconds    |          560 |
| Grok Imagine Video 1.5 Lite | 720p    | $0.021/second   | 5 seconds    |          840 |
| Grok Imagine Video 1.5 Lite | 1080p   | $0.098/second   | 5 seconds    |        3,920 |
| MiniMax H3 Max Turbo        | 480p    | $0.02375/second | 5 seconds    |          950 |
| MiniMax H3 Max Turbo        | 768p    | $0.038/second   | 5 seconds    |        1,520 |
| Veo 3.1 Lite, no audio      | 720p    | $0.0285/second  | 6 seconds    |        1,368 |

- Grok: 1–15 seconds, sound included, no 21:9. Its rate is 30% below the
  official price, so check it again if EvoLink ends that discount.
- MiniMax: 5–15 seconds, text-to-video route only.
- Veo: 4, 6 or 8 seconds, 16:9 or 9:16 only. Sound is on by default upstream
  and costs more ($0.0475/second), so Pavo always sends `generate_audio: false`.
  Pavo offers 6 and 8 seconds to keep its five-second product minimum.
- Price cards and the hero count clips with a 720p eight-second video on
  the default model (`defaultVideoOffer()`), Seedance 2.0 at 12,736 credits.

## Duration support — verified 2026-11-07

- Seedance 2.0 Standard and Fast: integer seconds **4–15**, default **5**.
  [Provider API reference](https://github.com/Evolink-AI/Seedance-2.0-Gateway-Service/blob/main/docs/text-to-video.md).
- Wan 2.7 text-to-video: integer seconds **2–15**, default **5**.
  [Provider model playground](https://evolink.ai/zh/wan-2-7).
- Since 2026-12-13 Pavo offers **8, 10 or 15 seconds** (default 8) on every
  model except Veo, which offers 8. Other lengths from 5 seconds are no longer
  shown but still validate, for checkouts started earlier. The UI options, quote,
  server validation and provider request share these product catalog limits. Durations written in a prompt do not override the setting.
  Unsupported explicit durations fail before any credit charge or provider call.
  Image generation continues to charge per image.

## Packages — repriced 2026-12-13

Only one-time packs are on sale. Every model charges 8x its upstream fee, so
credits / 8,000 is the most a pack can cost in USD, whichever model is used.

| Pack       |  Price | Credits | Default clips | Max upstream cost | Left after upstream |
| ---------- | -----: | ------: | ------------: | ----------------: | ------------------: |
| Starter    |  $9.90 |  13,000 |             1 |             $1.63 |               $8.27 |
| Plus       | $19.90 |  38,500 |             3 |             $4.81 |              $15.09 |
| Pro        | $29.90 |  64,000 |             5 |             $8.00 |              $21.90 |
| Enterprise | $79.90 | 192,000 |            15 |            $24.00 |              $55.90 |

Payment fees, refunds, tax, hosting and ads are not deducted. The largest pack
also has to fund the most expensive clip (Seedance 1080p, 15s: 59,640 credits).
Monthly and yearly plans keep 1,000 credits per dollar in the catalog but are
hidden; there were no subscriptions when they were hidden.

Seedance Fast was $0.121/second on 2026-12-13: the 25% promotion still applies
and shows no end date. Pavo keeps charging from the regular $0.161/second, so
the end of the promotion cannot cut the margin.

Usage counts on cards are alternatives, not cumulative entitlements:
720p 8-second clips with the default model, rounded down. The generation paywall only shows
packages that can fund the selected request. The selected model, resolution
and Fast mode, along with duration, survive the checkout redirect. Per-model rate tables are kept
in this internal research note and are not displayed on the website.

## Sources

- [Live directory](https://evolink.ai/zh/pricing)
- [Nano Banana 2](https://evolink.ai/zh/nano-banana-2)
- [Seedream 4](https://evolink.ai/zh/seedream-4)
- [Wan 2.7](https://evolink.ai/zh/wan-2-7)
- [Seedance 2.0](https://evolink.ai/zh/seedance-2-0)
- [Grok Imagine Video 1.5 Lite](https://evolink.ai/grok-imagine-video-1-5-lite)
- [MiniMax H3 Max Turbo](https://evolink.ai/minimax-h3-max-turbo)
- [Veo 3.1 Lite](https://evolink.ai/veo-3-1?model=veo-3.1-lite-generate-preview)
