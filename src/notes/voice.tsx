import { Skeleton } from "../hub/loading";
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { AppState, Linking, Platform, Text, View } from "react-native";
import {
  RecordingPresets,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";
import { askAccess } from "../hub/access";
import { askPermission } from "../hub/ask-permission";
import { Btn, Label, Row, useColors } from "../hub/ui";
import { typography } from "../hub/design";
import { Icon } from "../hub/icons";
import { duration, removeTemp, voiceClip, playbackUri } from "./media-files";
import type { Voice } from "./media";

const askForMicrophone = () =>
  askAccess({
    title: "Record a voice note",
    icon: "voice",
    steps: [
      {
        id: "microphone",
        icon: "voice",
        title: "Microphone",
        why: "Used only while you record. Voice notes stay on this device.",
        granted: async () => (await getRecordingPermissionsAsync()).granted,
        allow: () =>
          // A browser never opens its own site settings for a page.
          Platform.OS === "web"
            ? requestRecordingPermissionsAsync()
            : askPermission(requestRecordingPermissionsAsync),
      },
    ],
  });

export function Player({ uri, ms }: { uri: string; ms: number }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  const c = useColors();
  const elapsed = Math.max(0, Math.floor(status.currentTime * 1000) || 0);
  const finished = status.didJustFinish || (!status.playing && elapsed >= ms);
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text style={[typography.numeric, { color: c.fg }]}>
          {duration(elapsed)}
        </Text>
        <View
          style={{
            flex: 1,
            height: 6,
            backgroundColor: c.track,
            borderRadius: 4,
          }}
        >
          <View
            style={{
              height: 6,
              borderRadius: 4,
              backgroundColor: c.accent,
              width: (Math.min(1, elapsed / ms) * 100 + "%") as `${number}%`,
            }}
          />
        </View>
        <Text style={[typography.numeric, { color: c.fg }]}>
          {duration(ms)}
        </Text>
      </View>
      {status.playbackState === "error" ? (
        <Label>
          Playback is unavailable for this recording on this device.
        </Label>
      ) : (
        <Btn
          primary
          pill
          title={status.playing ? "Pause" : "Play recording"}
          icon={status.playing ? "pause" : "play"}
          onPress={async () => {
            if (status.playing) player.pause();
            else {
              if (finished) await player.seekTo(0);
              player.play();
            }
          }}
        />
      )}
    </View>
  );
}

const resetAudio = () =>
  setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
export function Recorder({ save }: { save: (clip: Voice) => void }) {
  const c = useColors();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const status = useAudioRecorderState(recorder, 250);
  const [phase, setPhase] = useState<"ready" | "busy" | "recording">("ready");
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState("");
  const alive = useRef(true);
  const locked = useRef(false);
  const started = useRef(0);
  const [clip, setClip] = useState<Voice>();
  // Stop capture before Expo releases the native recorder on unmount.
  useLayoutEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (started.current) {
        started.current = 0;
        void recorder
          .stop()
          .then(() => {
            if (recorder.uri) removeTemp(recorder.uri);
          })
          .catch(() => {})
          .finally(resetAudio);
      }
    };
  }, [recorder]);
  async function start() {
    if (locked.current) return;
    locked.current = true;
    setPhase("busy");
    setError("");
    setDenied(false);
    try {
      if (Platform.OS === "web" && typeof MediaRecorder === "undefined")
        throw Error(
          "Recording requires a browser with microphone support and a secure connection.",
        );
      if (!(await askForMicrophone())) {
        setDenied(true);
        return;
      }
      if (!alive.current) return;
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      if (!alive.current) {
        await resetAudio();
        return;
      }
      await recorder.prepareToRecordAsync();
      if (!alive.current) {
        // The browser recorder acquires its microphone stream during preparation.
        if (Platform.OS === "web") recorder.record();
        await recorder.stop();
        if (recorder.uri) removeTemp(recorder.uri);
        await resetAudio();
        return;
      }
      recorder.record();
      started.current = Date.now();
      setPhase("recording");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not start the microphone.",
      );
      await resetAudio();
    } finally {
      locked.current = false;
      if (!started.current) setPhase("ready");
    }
  }
  const finish = useCallback(async () => {
    if (!started.current || locked.current) return;
    locked.current = true;
    const startTime = started.current;
    started.current = 0;
    setPhase("busy");
    try {
      const ms = Math.round(
        recorder.getStatus().durationMillis || Date.now() - startTime,
      );
      await recorder.stop();
      if (!recorder.uri)
        throw Error("Recording interrupted. Please record again.");
      const result = await voiceClip(recorder.uri, ms);
      if (alive.current) setClip(result);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save the recording.",
      );
    } finally {
      locked.current = false;
      setPhase("ready");
      await resetAudio();
    }
  }, [recorder]);
  useEffect(() => {
    if (phase !== "recording") return;
    const timer = setTimeout(() => void finish(), 10 * 60 * 1000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") void finish();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [phase, finish]);
  const recording = phase === "recording";
  return (
    <>
      <View
        style={{
          alignItems: "center",
          gap: 14,
          padding: 22,
          borderRadius: 20,
          backgroundColor: c.wash,
        }}
      >
        <Icon name="voice" color={recording ? c.danger : c.accent} size={34} />
        <Text
          style={[
            typography.display,
            { color: c.fg, fontVariant: ["tabular-nums"] },
          ]}
        >
          {duration(clip?.ms ?? (recording ? status.durationMillis : 0))}
        </Text>
        <Label small>
          {clip
            ? "Ready to review"
            : recording
              ? "Recording…"
              : "Record up to 10 minutes"}
        </Label>
      </View>
      {denied && (
        <>
          <Label>
            {Platform.OS === "web"
              ? "Allow microphone access in your browser’s site settings, then try again."
              : "Allow microphone access in device settings, then try again."}
          </Label>
          {Platform.OS !== "web" && (
            <Btn
              title="Open settings"
              icon="settings"
              onPress={() => Linking.openSettings()}
            />
          )}
        </>
      )}
      {!!error && <Label>{error}</Label>}
      {clip ? (
        <>
          <Playback item={clip} data={clip.data!} />
          <Row>
            <Btn
              pill
              title="Record again"
              icon="voice"
              onPress={() => setClip(undefined)}
            />
            <Btn
              pill
              primary
              title="Save recording"
              icon="check"
              onPress={() => save(clip)}
            />
          </Row>
        </>
      ) : (
        <Btn
          pill
          primary
          title={recording ? "Stop recording" : "Start recording"}
          icon={recording ? "stop" : "voice"}
          disabled={phase === "busy"}
          loading={phase === "busy"}
          onPress={recording ? finish : start}
        />
      )}
    </>
  );
}

export function Playback({ item, data }: { item: Voice; data: string }) {
  const [uri, setUri] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let disposed = false;
    let temp = "";
    playbackUri(item, data)
      .then((value) => {
        if (disposed) removeTemp(value);
        else {
          temp = value;
          setUri(value);
        }
      })
      .catch(() => setFailed(true));
    return () => {
      disposed = true;
      if (temp) removeTemp(temp);
    };
  }, [item, data]);
  if (failed) return <Label>Unable to open this recording.</Label>;
  return uri ? (
    <Player uri={uri} ms={item.ms} />
  ) : (
    <Skeleton label="Loading recording" heights={[18, 44]} />
  );
}
