import { Fragment, useEffect, useRef, useState } from "react";
import { ArrowUp, Search, Sparkles, X } from "lucide-react";
import { Button } from "./Button";
import { Input } from "./Input";
import { ToggleGroup, ToggleGroupItem } from "./ToggleGroup";
import { useAskPulse } from "../helpers/useAskPulse";
import { usePulseProgress } from "../helpers/usePulseProgress";
import { useBriefLinkClick } from "../helpers/BriefContext";
import type { AskSource } from "../endpoints/ask_POST.schema";
import styles from "./AskPulse.module.css";

type Mode = "ask" | "search";

const SUGGESTIONS = [
  "What’s the biggest news right now?",
  "What’s new in AI this week?",
  "What’s moving the markets today?",
  "What happened in sports today?",
];

const THINKING_STEPS = [
  "Scanning 30 news feeds…",
  "Searching the live web…",
  "Reading the sources…",
  "Writing your answer…",
];

const toBrief = (s: AskSource) => ({ url: s.url, title: s.title, source: s.source, snippet: "" });

function AnswerText({ text, sources }: { text: string; sources: AskSource[] }) {
  const parts = text.split(/(\[\d+\])/g);
  const briefClick = useBriefLinkClick();
  return (
    <p className={styles.answerText}>
      {parts.map((part, i) => {
        const m = part.match(/^\[(\d+)\]$/);
        if (!m) return <Fragment key={i}>{part}</Fragment>;
        const source = sources.find((s) => s.n === Number(m[1]));
        if (!source) return null;
        return (
          <a
            key={i}
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.cite}
            onClick={briefClick(toBrief(source))}
            aria-label={`Source ${source.n}: ${source.source}`}
          >
            {source.n}
          </a>
        );
      })}
    </p>
  );
}

/** The AI prompt bar: ask Pulse a question (answered from today's news with citations) or switch to a plain news search. */
export function AskPulse({ onSearch }: { onSearch: (query: string) => void }) {
  const [mode, setMode] = useState<Mode>("ask");
  const [text, setText] = useState("");
  const [step, setStep] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const ask = useAskPulse();
  const briefClick = useBriefLinkClick();
  const { mutate: askQuestion, reset: resetAnswer } = ask;
  const { record } = usePulseProgress();

  useEffect(() => {
    // Cosmetic progress while the answer is written; no network involved.
    if (!ask.isPending) return;
    setStep(0);
    const id = window.setInterval(() => setStep((s) => Math.min(s + 1, THINKING_STEPS.length - 1)), 1600);
    return () => window.clearInterval(id);
  }, [ask.isPending]);

  const submit = (raw?: string, forceMode?: Mode) => {
    const q = (raw ?? text).trim().replace(/\s+/g, " ");
    const m = forceMode ?? mode;
    if (q.length < (m === "ask" ? 3 : 2)) return;
    inputRef.current?.blur(); // closes the phone keyboard
    setText(q);
    if (m === "search") {
      onSearch(q);
      return;
    }
    if (forceMode) setMode(forceMode);
    record("ask");
    askQuestion(q);
  };

  const errorCode = (ask.error as { code?: string } | null)?.code;
  const minLength = mode === "ask" ? 3 : 2;

  return (
    <section className={styles.wrap} aria-label="Ask Pulse">
      <form
        className={styles.prompt}
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <span className={styles.promptIcon} aria-hidden>
          {mode === "ask" ? <Sparkles size={17} /> : <Search size={17} />}
        </span>
        <Input
          ref={inputRef}
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={mode === "ask" ? "Ask Pulse about today’s news…" : "Search any topic…"}
          aria-label={mode === "ask" ? "Ask Pulse a question" : "Search the news"}
          maxLength={mode === "ask" ? 300 : 120}
          enterKeyHint={mode === "ask" ? "send" : "search"}
          className={styles.promptInput}
        />
        <Button
          type="submit"
          size="icon-md"
          shape="pill"
          disabled={text.trim().length < minLength || ask.isPending}
          aria-label={mode === "ask" ? "Ask" : "Search"}
          className={styles.send}
        >
          {mode === "ask" ? <ArrowUp size={18} /> : <Search size={16} />}
        </Button>
      </form>

      <div className={styles.controls}>
        <ToggleGroup
          type="single"
          size="sm"
          shape="pill"
          value={mode}
          onValueChange={(v) => v && setMode(v as Mode)}
          aria-label="Ask AI or search"
        >
          <ToggleGroupItem value="ask">
            <Sparkles size={13} /> Ask AI
          </ToggleGroupItem>
          <ToggleGroupItem value="search">
            <Search size={13} /> Search
          </ToggleGroupItem>
        </ToggleGroup>
        {mode === "ask" && <span className={styles.hint}>Cited answers</span>}
      </div>

      {mode === "ask" && !ask.data && !ask.isPending && !ask.error && (
        <div className={styles.suggestions}>
          {SUGGESTIONS.map((s) => (
            <Button key={s} variant="outline" size="sm" shape="pill" className={styles.suggestion} onClick={() => submit(s, "ask")}>
              {s}
            </Button>
          ))}
        </div>
      )}

      {ask.isPending && (
        <div className={styles.answer} aria-live="polite" aria-busy="true">
          <div className={styles.thinking}>
            <span className={styles.orb} aria-hidden />
            <span className={styles.thinkingText}>{THINKING_STEPS[step]}</span>
          </div>
          <div className={styles.shimmer} />
          <div className={styles.shimmer} />
          <div className={`${styles.shimmer} ${styles.shimmerShort}`} />
        </div>
      )}

      {ask.error && !ask.isPending && (
        <div className={styles.answer}>
          <p className={styles.errorText}>
            {errorCode === "OUT_OF_CREDITS"
              ? "Ask Pulse is resting right now. Try a search instead."
              : ask.error instanceof Error
                ? ask.error.message
                : "Pulse couldn’t answer that right now."}
          </p>
          <div className={styles.answerActions}>
            <Button variant="outline" size="sm" shape="pill" onClick={() => submit(text, "search")}>
              <Search size={13} /> Search instead
            </Button>
            <Button variant="ghost" size="sm" shape="pill" onClick={() => resetAnswer()}>
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {ask.data && !ask.isPending && (
        <article className={styles.answer} aria-live="polite">
          <div className={styles.answerHeader}>
            <span className={styles.badge}>
              <Sparkles size={12} aria-hidden /> Pulse
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Close answer"
              onClick={() => {
                resetAnswer();
                setText("");
              }}
            >
              <X size={15} />
            </Button>
          </div>
          <p className={styles.question}>{ask.data.question}</p>
          <AnswerText text={ask.data.answer} sources={ask.data.sources} />

          {ask.data.sources.length > 0 && (
            <ol className={styles.sources}>
              {ask.data.sources.map((s) => (
                <li key={s.n}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.sourceLink}
                    onClick={briefClick(toBrief(s))}
                  >
                    <span className={styles.sourceNum}>{s.n}</span>
                    <span className={styles.sourceText}>
                      <span className={styles.sourceName}>{s.source}</span>
                      <span className={styles.sourceTitle}>{s.title}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          )}

          {ask.data.followUps.length > 0 && (
            <div className={styles.followUps}>
              {ask.data.followUps.map((f) => (
                <Button key={f} variant="secondary" size="sm" shape="pill" className={styles.suggestion} onClick={() => submit(f, "ask")}>
                  {f}
                </Button>
              ))}
            </div>
          )}

          <p className={styles.note}>
            AI answer from {ask.data.sources.length} source{ask.data.sources.length === 1 ? "" : "s"}
            {ask.data.usedWebSearch ? ", including a live web search" : ""}. AI can make mistakes; check the links.
          </p>
        </article>
      )}
    </section>
  );
}