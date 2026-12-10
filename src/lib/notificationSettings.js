import { DEFAULT_NOTIFICATION_EVENTS } from "../models/NotificationSettings.js";

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);

export function isNotificationChannelEnabled(settings, eventKey, channel) {
  return settings?.[eventKey]?.[channel]
    ?? DEFAULT_NOTIFICATION_EVENTS[eventKey]?.[channel]
    ?? true;
}

export function isEmailEventEnabled(settings, emailType) {
  return settings?.emailToggles?.[emailType] !== false
    && settings?.eventEmailToggles?.[emailType] !== false;
}

export function buildNotificationEventUpdate(eventKey, channel, enabled) {
  if (!hasOwn(DEFAULT_NOTIFICATION_EVENTS, eventKey) || !["inApp", "email"].includes(channel)) {
    throw new Error("Invalid notification event setting.");
  }
  return { $set: { [`events.${eventKey}.${channel}`]: enabled } };
}
