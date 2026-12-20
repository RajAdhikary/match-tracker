# Match tracker

Tracks India men, India women, IPL, WPL and important tennis, and turns them into
a calendar feed with alerts (`public/calendar.ics`) and a web page (`public/index.html`).
No scores are shown anywhere.

## Put it online

1. Create a new **public**, empty GitHub repository called `match-tracker`.
2. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Push this folder to the repository's `main` branch.
4. When the **Update matches** run in the **Actions** tab finishes, the page is at
   `https://YOUR-USERNAME.github.io/match-tracker/`.

It then refreshes itself about every two hours.

## Get the alerts

- **iPhone:** open the page in Safari, tap **Add to calendar**, and leave **Remove Alarms** off.
- **Mac Calendar:** File > New Calendar Subscription, paste the `calendar.ics` address,
  untick **Alerts** under Remove, and set Auto-refresh to every hour.
- **Google Calendar** ignores alerts in subscribed calendars. Use Apple Calendar for them.

Subscribe on one device, or choose iCloud as the location, to avoid duplicate alerts.

## What is tracked

Edit `config.json` to change teams, tennis events, alert times or time zone.

- Cricket: all senior India internationals, every IPL and WPL match.
- Tennis singles: Grand Slam quarterfinals onward; semifinals and finals of Masters 1000,
  WTA 1000 and the tour finals; any match between two players ranked in the top 10.

## Limits

- Data comes from ESPN's public but undocumented feeds, which could change.
- New cricket series appear about 40 days ahead.
- Tennis times are estimates until the day's order of play is out. Undecided matches appear
  as all-day entries.

## Run it on this computer

`npm run update` refreshes everything, `npm test` runs the tests. Needs Node 20+, no packages.
