import { queue } from "../../../src/record/queue";
import type { Recording } from "../../../src/record/use-recorder";
import { disk, moveContainer, phone } from "./fake-files";

jest.mock("expo-file-system", () => jest.requireActual("./fake-files"));

function record(audio: string): Recording {
  const uri = `${phone.root}/ExpoAudio/${audio}.m4a`;
  disk.set(uri, audio);
  return { uri, durationMs: 20_000, envelope: [-30, -28], endedBy: "user" };
}

beforeEach(() => {
  disk.clear();
  phone.root = "file:///container-1/Documents";
});

test("queue lists the same recording after a restart, even when iPhone moved the app's folder", async () => {
  queue.put("rep-1", "answer", record("first"));
  moveContainer();
  const [item] = queue.list();
  expect(item).toMatchObject({ repId: "rep-1", kind: "answer", durationMs: 20_000, envelope: [-30, -28] });
  expect(new TextDecoder().decode(await queue.audio(item!))).toBe("first");
});

test("the recorder's own copy does not stay behind", () => {
  queue.put("rep-1", "answer", record("first"));
  expect([...disk.keys()].some((k) => k.includes("ExpoAudio"))).toBe(false);
});

test("recording a turn again replaces the waiting one", async () => {
  queue.put("rep-1", "answer", record("first"));
  queue.setTurn("rep-1", "answer", "turn-1");
  queue.put("rep-1", "answer", record("second"));
  expect(queue.list()).toHaveLength(1);
  expect(queue.list()[0]!.turnId).toBeUndefined();
  expect(new TextDecoder().decode(await queue.audio(queue.list()[0]!))).toBe("second");
});

test("queue.remove deletes the audio file", () => {
  queue.put("rep-1", "answer", record("first"));
  queue.put("rep-2", "answer", record("other"));
  queue.remove("rep-1", "answer");
  queue.remove("rep-1", "answer");
  expect(queue.list().map((i) => i.repId)).toEqual(["rep-2"]);
  expect([...disk.values()]).not.toContain("first");
});

test("queue.clear deletes everything", () => {
  queue.put("rep-1", "answer", record("first"));
  queue.put("rep-2", "redo", record("other"));
  queue.clear();
  expect(disk.size).toBe(0);
});

test("a damaged entry does not hide the others", () => {
  queue.put("rep-1", "answer", record("first"));
  disk.set(`${phone.root}/recordings/broken.json`, "{");
  expect(queue.list()).toHaveLength(1);
});
