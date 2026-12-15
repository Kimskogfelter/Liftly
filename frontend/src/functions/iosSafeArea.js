import { Capacitor } from "@capacitor/core";

export const isIosPlatform = () => Capacitor.getPlatform() === "ios";

export const getIosTopInsetStyle = () =>
  isIosPlatform()
    ? { paddingTop: "max(env(safe-area-inset-top), 44px)" }
    : undefined;

// Svart toppram på iOS för helskärmsmodaler som ska matcha webbens/Androids inramning
export const getIosModalTopBorderStyle = () =>
  isIosPlatform()
    ? {
        // paddingTop: "max(env(safe-area-inset-top), 44px)",
        borderTop: "max(env(safe-area-inset-top), 44px) solid #0D0D0E",
      }
    : undefined;