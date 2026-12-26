// Real Tabs/TabPanel with synthetic JSX and stable IDs; no browser DOM is simulated here.
import { readFile } from "node:fs/promises";
import { transformWithOxc } from "vite";
const data = (code) => `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
const source = (
  await transformWithOxc(
    await readFile(new URL("../../react/src/components/Tabs.tsx", import.meta.url), "utf8"),
    "Tabs.tsx",
    { jsx: { runtime: "automatic" } },
  )
).code;
const runtime = data("export const jsx=(type,props)=>({type,props});export const jsxs=jsx;");
const react = data('export const useId=()=>"synthetic-tab-id";');
const css = data('export default {root:"tabs",tab:"tab",panel:"panel"};');
const components = await import(
  data(
    source
      .replace('from "react"', `from ${JSON.stringify(react)}`)
      .replace('from "react/jsx-runtime"', `from ${JSON.stringify(runtime)}`)
      .replace('from "./Tabs.module.css"', `from ${JSON.stringify(css)}`),
  )
);
export const { Tabs, TabPanel } = components;
export const renderTab = (type, props) =>
  type === Tabs || type === TabPanel ? type(props) : { type, props };
