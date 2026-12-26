import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { setImmediate } from "node:timers/promises";
import test from "node:test";
const moduleUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const hooksUrl =
  moduleUrl(`let values=[], cursor=0;export const reset=()=>{values=[];cursor=0;};export const begin=()=>{cursor=0;};
export function useState(initial){const i=cursor++;if(!(i in values))values[i]=initial;return[values[i],v=>{values[i]=typeof v==='function'?v(values[i]):v;}];}
export function useRef(initial){const i=cursor++;return values[i]||={current:initial};}export const useEffect=()=>{};export const useCallback=fn=>fn;`);
const apiUrl = moduleUrl(
  `let handler;export const setRequest=fn=>handler=fn;export const request=(...args)=>handler(...args);export const errorMessage=e=>e.message;`,
);
let source = stripTypeScriptTypes(
  await readFile(
    new URL("../../react/src/features/chat/useAttachments.ts", import.meta.url),
    "utf8",
  ),
);
source = source
  .replace(/from "react"/g, `from ${JSON.stringify(hooksUrl)}`)
  .replace(/from "\.\.\/\.\.\/shared\/api"/g, `from ${JSON.stringify(apiUrl)}`);
const { useAttachments } = await import(moduleUrl(source));
const hooks = await import(hooksUrl);
const { setRequest } = await import(apiUrl);
const syntheticFile = (name = "synthetic.jpg", type = "image/jpg") =>
  new File(["synthetic image placeholder"], name, { type });
function render(settings = {}, profileId = 7001) {
  hooks.begin();
  return useAttachments(
    { id: profileId, name: "Synthetic", preferences: { settings } },
    "synthetic-chat",
    (message) => {
      throw new Error(message);
    },
  );
}
function setup() {
  hooks.reset();
  const calls = [];
  setRequest(async (url, options) => {
    calls.push({ url, options });
    return { id: "synthetic-attachment", media_url: "/synthetic/attachment" };
  });
  return calls;
}

test("React attachments accept image/jpg and default invalid byte limits", async () => {
  const calls = setup();
  const settings = { chat_image_max_file_bytes: -1, chat_image_max_total_bytes: -20 };
  let images = render(settings);
  await images.add([syntheticFile()]);
  await setImmediate();
  images = render(settings);
  assert.equal(calls.filter((c) => c.options.method === "POST").length, 1);
  assert.equal(images.readyIds.length, 1);
  images.clear();
});
test("React fractional max image count follows legacy integer limits", async () => {
  const calls = setup();
  let error = "";
  hooks.begin();
  let images = useAttachments(
    { id: 7001, name: "Synthetic", preferences: { settings: { max_images_per_message: 1.9 } } },
    "synthetic-chat",
    (message) => {
      error = message;
    },
  );
  await images.add([syntheticFile(), syntheticFile("synthetic-second.png", "image/png")]);
  await setImmediate();
  assert.equal(calls.filter((c) => c.options.method === "POST").length, 1);
  assert.match(error, /1/);
  images.clear();
});
test("React removing an upload cancels it and deletes a late accepted attachment", async () => {
  setup();
  let resolve;
  const accepted = new Promise((done) => {
    resolve = done;
  });
  const calls = [];
  setRequest((url, options) => {
    calls.push({ url, options });
    return options.method === "POST" ? accepted : Promise.resolve({});
  });
  let images = render();
  await images.add([syntheticFile()]);
  images = render();
  const item = images.items[0];
  images.remove(item.localId);
  assert.equal(item.controller.signal.aborted, true);
  resolve({ id: "synthetic-attachment", media_url: "/synthetic/attachment" });
  await setImmediate();
  assert.ok(calls.some((c) => c.url === "/synthetic/attachment" && c.options.method === "DELETE"));
  assert.equal(render().items.length, 0);
});

test("React late attachment response cannot commit to another profile", async () => {
  setup();
  let resolve;
  const accepted = new Promise((done) => {
    resolve = done;
  });
  const calls = [];
  setRequest((url, options) => {
    calls.push({ url, options });
    return options.method === "POST" ? accepted : Promise.resolve({});
  });
  const images = render({}, 7001);
  await images.add([syntheticFile()]);
  render({}, 7002);
  resolve({ id: "synthetic-old-attachment", media_url: "/synthetic/old-attachment" });
  await setImmediate();
  const switched = render({}, 7002);
  assert.deepEqual(switched.readyIds, []);
  assert.ok(
    calls.some(
      (call) => call.url === "/synthetic/old-attachment" && call.options.method === "DELETE",
    ),
  );
  switched.clear();
});
