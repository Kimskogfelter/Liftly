import { Capacitor } from "@capacitor/core";

export const isIosPlatform = () => Capacitor.getPlatform() === "ios";

export const getIosTopInsetStyle = () =>
  isIosPlatform()
    ? { paddingTop: "max(env(safe-area-inset-top), 44px)" }
    : undefined;