import { DemoPage } from "../demo-page";

/** No card: the unknown status sits on the tool call, plus not-started steps. */
export default function StatusOnCall() {
  return <DemoPage card="on-call" />;
}
