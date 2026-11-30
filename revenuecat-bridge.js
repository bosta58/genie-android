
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

async function getAnnualPackage() {
  const offerings = await Purchases.getOfferings();
  const offering =
    offerings.all?.default || offerings.current;

  if (!offering) {
    throw new Error("Godišnja ponuda trenutno nije dostupna.");
  }

  const annualPackage =
    offering.availablePackages?.find(
      item => item.identifier === "$rc_annual"
    ) || offering.annual;

  if (!annualPackage) {
    throw new Error("Godišnji paket nije pronađen.");
  }

  return annualPackage;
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

    const { customerInfo } =
      await Purchases.getCustomerInfo();

    return Boolean(
      customerInfo.entitlements.active["genie_pro"]
    );
  });
}

export function getAnnualOffer(appUserID) {
  return runExclusive(async () => {
    const ready = await ensureIdentified(appUserID);

    if (!ready) return null;

    const annualPackage = await getAnnualPackage();

    return {
      identifier: annualPackage.identifier,
      price: annualPackage.product.priceString
    };
  });
}

export function purchaseAnnual(appUserID) {
  return runExclusive(async () => {
    const ready = await ensureIdentified(appUserID);

    if (!ready) {
      throw new Error("Kupovina je dostupna samo u Genie Android aplikaciji.");
    }

    const annualPackage = await getAnnualPackage();

    const { customerInfo } =
      await Purchases.purchasePackage({
        aPackage: annualPackage
      });

    return Boolean(
      customerInfo.entitlements.active["genie_pro"]
    );
  });
}

export function restorePurchases(appUserID) {
  return runExclusive(async () => {
    const ready = await ensureIdentified(appUserID);

    if (!ready) return false;

    const { customerInfo } =
      await Purchases.restorePurchases();

    return Boolean(
      customerInfo.entitlements.active["genie_pro"]
    );
  });
}
