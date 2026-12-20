/**
 * Progress report: what an agent finished before a run stopped.
 *
 * The agent sends it as an AG-UI `ACTIVITY_SNAPSHOT` with this activity type,
 * right before the terminal event (`RUN_ERROR`, or `RUN_FINISHED` with an
 * interrupt outcome).
 */
export const PROGRESS_REPORT_ACTIVITY_TYPE = "PROGRESS_REPORT";

/**
 * The name of the data part that `@assistant-ui/react-ag-ui` creates for the
 * snapshot: it names every activity part `agui-activity/<activityType>`.
 */
export const PROGRESS_REPORT_PART_NAME = `agui-activity/${PROGRESS_REPORT_ACTIVITY_TYPE}`;

/**
 * - `done`: the step happened and was confirmed.
 * - `not_done`: the step did not start, or was rolled back.
 * - `unknown`: the step may have happened, e.g. a request timed out after it
 *   was sent. The person has to check before repeating it.
 */
export type ProgressStatus = "done" | "not_done" | "unknown";

export type ProgressItem = {
  label: string;
  status: ProgressStatus;
  /** The tool call behind this step, if there is one. */
  toolCallId?: string;
  note?: string;
};

export type ProgressReport = {
  items: ProgressItem[];
  /** The safest thing for the person to do next. */
  nextStep?: string;
};
