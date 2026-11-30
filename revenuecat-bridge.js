import { Capacitor } from "@capacitor/core";
import { Purchases } from "@revenuecat/purchases-capacitor";

const API_KEY = "goog_lXYFmCYiMePMXcISYKQtgrZwPTv";

let configured = false;
let currentAppUserID = null;
let queue = Promise.resolve();

function runExclusive(task) {
  const result = queue.then(task, task);
  queue = result.catch(() => {});
  return result;
}

async function ensureIdentified(appUserID) {
  if (Capacitor.getPlatform() !== "android") {
    return false;
  }

  if (!appUserID) {
    throw new Error("Nedostaje Firebase korisnički ID.");
  }

  if (!configured) {
    await Purchases.configure({
      apiKey: API_KEY,
      appUserID
    });

    configured = true;
    currentAppUserID = appUserID;
  } else if (currentAppUserID !== appUserID) {
    await Purchases.logIn({ appUserID });
    currentAppUserID = appUserID;
  }

  return true;
}

export function identify(appUserID) {
  return runExclusive(() => ensureIdentified(appUserID));
}

export function logout() {
  return runExclusive(async () => {
    if (
      Capacitor.getPlatform() !== "android" ||
      !configured ||
      !currentAppUserID
    ) {
      return true;
    }

    await Purchases.logOut();
    currentAppUserID = null;
    return true;
  });
}

export function hasActivePro(appUserID) {
  return runExclusive(async () => {
    const ready = await ensureIdentified(appUserID);

    if (!ready) return false;

    const { customerInfo } = await Purchases.getCustomerInfo();

    return Boolean(
      customerInfo.entitlements.active["genie_pro"]
    );
  });
}
