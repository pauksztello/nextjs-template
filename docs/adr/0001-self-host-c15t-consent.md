# Self-host c15t inside this app

Visitors' consent choices are stored in our own Postgres by c15t's backend, mounted as a route in this app, because we want to own those records. c15t's docs recommend Inth's hosted service instead, which would save us migrations and upgrades. The backend brings its own tables, connections and migration command, so it does not go through Drizzle.
