import React, { memo, useEffect, useState } from "react";
import { AppState, Image, Platform } from "react-native";
import type { IconName } from "../hub/icons";
import { IconTile } from "../hub/ui";
import { readAppIcons } from "./usage";

type Complete = (uri: string | undefined) => void;
const pending = new Map<string, Complete[]>();
const listeners = new Set<() => void>();
let subscription: ReturnType<typeof AppState.addEventListener> | undefined;

function request(packageName: string, complete: Complete) {
  const queued = pending.get(packageName);
  if (queued) {
    queued.push(complete);
    return;
  }
  if (pending.size === 0) void Promise.resolve().then(flush);
  pending.set(packageName, [complete]);
}

async function flush() {
  const batch = new Map(pending);
  pending.clear();
  const packages = [...batch.keys()];
  for (let i = 0; i < packages.length; i += 32) {
    const slice = packages.slice(i, i + 32);
    const icons = await readAppIcons(slice).catch((): Record<string, string> => ({}));
    for (const name of slice) batch.get(name)?.forEach(complete => complete(icons[name]));
  }
}

export const AppIcon = memo(function AppIcon({ packageName, size = 34, fallback = "apps" }: {
  packageName: string;
  size?: number;
  fallback?: IconName;
}) {
  const [icon, setIcon] = useState<{ name: string; uri: string }>();
  useEffect(() => {
    if (Platform.OS !== "android") return;
    let version = 0;
    function refresh() {
      const requested = ++version;
      request(packageName, uri => {
        if (requested === version) setIcon(uri ? { name: packageName, uri } : undefined);
      });
    }
    refresh();
    listeners.add(refresh);
    subscription ??= AppState.addEventListener("change", state => {
      if (state === "active") listeners.forEach(listener => listener());
    });
    return () => {
      version++;
      listeners.delete(refresh);
      if (listeners.size === 0) {
        subscription?.remove();
        subscription = undefined;
      }
    };
  }, [packageName]);
  return icon?.name === packageName ? (
    <Image
      accessible={false}
      source={{ uri: icon.uri }}
      resizeMode="contain"
      style={{ width: size, height: size, borderRadius: 8 }}
      onError={() => setIcon(previous => previous === icon ? undefined : previous)}
    />
  ) : <IconTile icon={fallback} size={size} />;
});
