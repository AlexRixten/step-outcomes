/**
 * Every visible string of the demo in two languages. Open any page with
 * `?lang=ru` for the Russian version; tool names and arguments stay as in code.
 */
export type Lang = "en" | "ru";

export const langFrom = (value: string | null | undefined): Lang =>
  value === "ru" ? "ru" : "en";

export const DEMO_TEXT = {
  en: {
    suggestion: {
      title: "Email the weekly summary",
      label: "to Anna, then add our meeting",
      prompt: "Email the weekly summary to Anna and add our meeting to my calendar.",
    },
    newThread: "New Thread",
    agent: {
      intro: ["I'll save a draft of the weekly summary, ", "send it to Anna, and add the meeting to your calendar."],
      subject: "Weekly summary",
      steps: {
        draft: "Save email draft",
        send: "Send email to Anna",
        sendNote: "The request timed out after it was sent.",
        calendar: "Add meeting to calendar",
      },
      nextStep: "Check the Sent folder before sending again.",
      error: "Email API timed out",
    },
    tool: {
      running: "Running tool",
      waiting: "Waiting on tool",
      cancelled: "Cancelled tool",
      failed: "Failed tool",
      used: "Used tool",
      queued: "Reply queued, not sent yet",
      result: "Result:",
      error: "Error:",
      cancelledReason: "Cancelled reason:",
      calls: (count: number) => `${count} tool ${count === 1 ? "call" : "calls"}`,
      failedCount: (count: number) => `${count} failed`,
      interruptedCount: (count: number) => `${count} interrupted`,
    },
    unknown: {
      title: "Result unknown",
      body: "The request was sent, but no reply came. The email may have gone out. Check your Sent folder before you send it again.",
      notStarted: "Not started",
    },
    card: {
      title: "Before the run stopped",
      done: "Done",
      unknown: "Unknown",
      notDone: "Not done",
      nextStep: "Next step:",
    },
  },
  ru: {
    suggestion: {
      title: "Отправь итоги недели",
      label: "Анне и поставь нашу встречу",
      prompt: "Отправь итоги недели Анне и поставь нашу встречу в календарь.",
    },
    newThread: "Новый чат",
    agent: {
      intro: ["Сохраню черновик с итогами недели, ", "отправлю его Анне и поставлю встречу в твой календарь."],
      subject: "Итоги недели",
      steps: {
        draft: "Сохранить черновик письма",
        send: "Отправить письмо Анне",
        sendNote: "Запрос ушёл, но ответа не дождались.",
        calendar: "Поставить встречу в календарь",
      },
      nextStep: "Проверь «Отправленные», прежде чем отправлять снова.",
      error: "Почтовый сервис не ответил вовремя",
    },
    tool: {
      running: "Выполняется",
      waiting: "Ждёт инструмент",
      cancelled: "Отменено",
      failed: "Ошибка",
      used: "Выполнено",
      queued: "Ответ в очереди, ещё не отправлен",
      result: "Результат:",
      error: "Ошибка:",
      cancelledReason: "Причина отмены:",
      calls: (count: number) => `${count} ${ruPlural(count, "вызов", "вызова", "вызовов")} инструментов`,
      failedCount: (count: number) => `${count} с ошибкой`,
      interruptedCount: (count: number) => `${count} ${count === 1 ? "прерван" : "прервано"}`,
    },
    unknown: {
      title: "Результат неизвестен",
      body: "Запрос ушёл, но ответа не было. Письмо могло уйти. Проверь «Отправленные», прежде чем отправлять снова.",
      notStarted: "Не начато",
    },
    card: {
      title: "До остановки",
      done: "Готово",
      unknown: "Неизвестно",
      notDone: "Не сделано",
      nextStep: "Дальше:",
    },
  },
} satisfies Record<Lang, unknown>;

export type DemoText = (typeof DEMO_TEXT)["en"];

function ruPlural(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
