import assert from "node:assert/strict";
import test from "node:test";
import {
  buildNotificationEventUpdate,
  isEmailEventEnabled,
  isNotificationChannelEnabled,
} from "../src/lib/notificationSettings.js";

test("notification channels default on and only the selected event/channel turns off", () => {
  const events = {
    order_placed: { inApp: false, email: true },
    order_status: { inApp: true, email: false },
  };

  assert.equal(isNotificationChannelEnabled(events, "order_placed", "inApp"), false);
  assert.equal(isNotificationChannelEnabled(events, "order_placed", "email"), true);
  assert.equal(isNotificationChannelEnabled(events, "order_status", "inApp"), true);
  assert.equal(isNotificationChannelEnabled(events, "order_status", "email"), false);
  assert.equal(isNotificationChannelEnabled(events, "low_stock", "inApp"), true);
});

test("email event preference and per-email override are evaluated independently", () => {
  const settings = {
    emailToggles: { order_placed: true, admin_new_order: false, order_status: true },
    eventEmailToggles: { order_placed: false, admin_new_order: false, order_status: true },
  };

  assert.equal(isEmailEventEnabled(settings, "order_placed"), false);
  assert.equal(isEmailEventEnabled(settings, "admin_new_order"), false);
  assert.equal(isEmailEventEnabled(settings, "order_status"), true);
  assert.equal(isEmailEventEnabled({}, "order_status"), true);
});

test("atomic notification update addresses only one known event channel", () => {
  assert.deepEqual(
    buildNotificationEventUpdate("order_placed", "email", false),
    { $set: { "events.order_placed.email": false } },
  );
  assert.throws(() => buildNotificationEventUpdate("unknown", "email", false));
  assert.throws(() => buildNotificationEventUpdate("order_placed", "all", false));
});
