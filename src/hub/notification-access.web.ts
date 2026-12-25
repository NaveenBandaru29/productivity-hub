/** True where there is nothing to allow, because the browser has no notifications. */
export async function notificationsAllowed() {
  return (
    typeof Notification === "undefined" || Notification.permission === "granted"
  );
}

export async function allowNotifications() {
  if (Notification.permission === "default")
    await Notification.requestPermission();
  // A browser never opens its own site settings for a page.
  else if (Notification.permission === "denied")
    throw new Error(
      "Allow notifications in your browser’s site settings, then try again.",
    );
}
