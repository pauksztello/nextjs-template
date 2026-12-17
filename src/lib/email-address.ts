import * as z from "zod";

/** What counts as an email address, in the browser and on the server alike. 254 is the most SMTP carries */
export const emailAddress = z.email().max(254);
