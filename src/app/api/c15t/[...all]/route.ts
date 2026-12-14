import { consentBackend } from "@/server/consent";

export const GET = (request: Request) => consentBackend.handler(request);
export const POST = GET;
export const PUT = GET;
export const PATCH = GET;
export const OPTIONS = GET;
