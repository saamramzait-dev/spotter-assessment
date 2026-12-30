# Decisions

| Decision | Reason |
|---|---|
| openrouteservice for routing | Free truck profile that respects road weight limits. |
| Open-Meteo for weather | Free, no key, hourly forecasts for many points per request. |
| One Vercel project for web and API | One domain, so no cross-origin setup. |
| No database | Nothing needs to be stored; responses are cached in memory. |
| Rain means rain plus showers | Open-Meteo reports them separately; the brief has one rain threshold. |
| No Travel routes are never recommended | The brief defines No Travel but leaves it out of the ranking. |
| Risk uses sustained wind; gusts are shown only | The brief says "wind", not "gusts". |
| Risk bands are continuous (34.5 mph is Moderate) | The brief's whole-number ranges leave gaps. |
| A checkpoint covers the road halfway to its neighbours | Turns point forecasts into miles at each risk level. |
| MapLibre with OpenFreeMap tiles | Free, no key, and drawn on the graphics card for smooth motion. |
| Light and dark themes, following the device until the driver picks | Light reads better in daylight, dark at night. |
| Arrival times are driving time only, without rest stops | The brief doesn't mention breaks. US rules require 10 hours off after 11 hours of driving, so long trips really take longer. The screen says so. |
| Road weight limits use the load plus 35,000 lb | A typical empty tractor and trailer. The risk rules use the load alone, as the brief describes. |
| Long trips find alternatives through interstate cities | The routing service only offers its own alternatives up to 100 km. Results that repeat another route, double back or take over 1.5 times as long are dropped. |
| Where cities aren't enough, the app looks for a way around stretches of the direct road | The routing service can avoid an area only on trips up to 93 miles, so it finds the detour on a stretch and the whole trip is then requested through it. Every route shown comes whole from the service. |
| A route list cut short by a busy routing service is shown but not cached | The service allows about 40 requests a minute. Trying again can then find the missing routes. |
| Shared limits belong to the higher level (0.25 in/hr rain is High) | The brief's ranges overlap. Exactly 1.00 rain and 3.0 snow stay Severe, because No Travel is "over" them. |
| Severe and High miles are compared as whole miles | A fraction of a mile shouldn't outweigh the next preference. |
| Rain and snow use the hour that contains the arrival; wind is interpolated | The forecast gives rain and snow as hourly totals and wind as a reading on the hour. |
| Very long trips may share a forecast point between neighbouring checkpoints | Open-Meteo allows 600 locations a minute. Each checkpoint keeps its own arrival time. |
| Departures up to 12 days ahead, US places only | Forecasts reach 16 days, which leaves room for the drive. |
| Zustand holds the theme only | The map and panels all need it; trip state is used in one place. |
| Animations stay within about one second and respect "reduce motion" | They should explain a change, not delay the driver. |
