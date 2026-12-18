import { render, toPlainText } from "react-email";
import { type CreateEmailOptions, Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

type Email = Required<Pick<CreateEmailOptions, "to" | "subject" | "react">>;

export const sendEmail = async (email: Email) => {
  // No emails from development: they're printed, as text, in the terminal running `bun dev`
  if (process.env.NODE_ENV === "development") {
    console.log(`To ${email.to}:\n${toPlainText(await render(email.react))}`);
    return;
  }

  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    ...email,
  });

  // Resend returns errors instead of throwing them
  if (error) throw new Error(`Email not sent: ${error.message}`);
};
