import { expect, test } from "bun:test";
import { sessionDevice } from "@/server/auth/session-device";

const userAgents = {
  chromeOnMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  safariOnIPhone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  chromeOnAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  edgeOnWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  samsungInternet:
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36",
  androidWebView:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36",
  chromeOnChromebook:
    "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

test("names a session's browser and system the way people call them, without versions", () => {
  expect(sessionDevice(userAgents.chromeOnMac)).toEqual({
    browser: "Chrome",
    system: "macOS",
  });
  expect(sessionDevice(userAgents.safariOnIPhone)).toEqual({
    browser: "Safari",
    system: "iOS",
  });
  expect(sessionDevice(userAgents.chromeOnAndroid)).toEqual({
    browser: "Chrome",
    system: "Android",
  });
  expect(sessionDevice(userAgents.edgeOnWindows)).toEqual({
    browser: "Edge",
    system: "Windows",
  });
  expect(sessionDevice(userAgents.samsungInternet)).toEqual({
    browser: "Samsung Internet",
    system: "Android",
  });
  expect(sessionDevice(userAgents.androidWebView)).toEqual({
    browser: "Chrome",
    system: "Android",
  });
  expect(sessionDevice(userAgents.chromeOnChromebook)).toEqual({
    browser: "Chrome",
    system: "ChromeOS",
  });
});

test("leaves out what a user agent doesn't say", () => {
  expect(sessionDevice("curl/8.7.1")).toEqual({});
  expect(sessionDevice("")).toEqual({});
  expect(sessionDevice(null)).toEqual({});
});
