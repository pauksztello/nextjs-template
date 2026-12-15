// Renders nothing, so there's nothing to check. Next would otherwise validate it on every route, 404s included
export const instant = false;

// No modal on pages loaded directly, or after it closes
export default function Default() {
  return null;
}
