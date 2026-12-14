import { notFound } from "next/navigation";

export const instant = false;

// Sends unknown URLs to the translated not-found page
export default function CatchAllPage() {
  notFound();
}
