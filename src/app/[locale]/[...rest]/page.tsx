import { notFound } from "next/navigation";

// Sends unknown URLs to the translated not-found page
export default function CatchAllPage() {
  notFound();
}
