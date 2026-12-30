# Decisions

| Decision | Reason |
|---|---|
| openrouteservice for routing | Free truck profile that respects road weight limits. |
| Open-Meteo for weather | Free, no key, hourly forecasts for many points per request. |
| One Vercel project for web and API | One domain, so no cross-origin setup. |
| No database | Nothing needs to be stored; responses are cached in memory. |
