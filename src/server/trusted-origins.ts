/** Origins the site is opened from: `NEXT_PUBLIC_ORIGIN` (the ngrok tunnel when `NGROK_URL` is set), plus localhost in development */
export const trustedOrigins =
  process.env.NODE_ENV === "development"
    ? [process.env.NEXT_PUBLIC_ORIGIN, "http://localhost:3000"]
    : [process.env.NEXT_PUBLIC_ORIGIN];
