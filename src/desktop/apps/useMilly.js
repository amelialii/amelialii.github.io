import { useCallback, useRef, useState } from 'react';

const SPACE = 'amelial9/milybot';
export const GREETING = [
  "hi! i'm Milly, Amelia's AI assistant",
  "ask me about Amelia's work, projects, or hobbies",
];
const NO_ANSWER = "hmm, i couldn't come up with a reply just then. mind trying again?";
const UNREACHABLE = "sorry, you couldn't reach me just now. i might've been asleep. give it a few seconds and try again.";

const withCurrentName = (text) => text.replace(/\bMily\b/g, 'Milly');

async function connect() {
  const { Client } = await import('@gradio/client');
  return Client.connect(SPACE);
}

export function useMilly() {
  const [messages, setMessages] = useState(() => GREETING.map((text, id) => ({ id, from: 'milly', text })));
  const [isReplying, setIsReplying] = useState(false);
  const connection = useRef(null);
  const nextId = useRef(GREETING.length);

  const send = useCallback(async (question) => {
    const replyId = nextId.current + 1;
    setMessages((all) => [...all, { id: nextId.current, from: 'me', text: question, sentAt: new Date() }]);
    nextId.current += 2;
    setIsReplying(true);

    const setReply = (text) => setMessages((all) => [
      ...all.filter((message) => message.id !== replyId), { id: replyId, from: 'milly', text },
    ]);

    try {
      connection.current ??= connect();
      const client = await connection.current;
      let answer = '';
      for await (const event of client.submit('/respond', { message: question })) {
        if (event.type !== 'data') continue;
        answer = String([event.data].flat()[0] ?? '');
        if (answer.trim()) setReply(withCurrentName(answer));
      }
      if (!answer.trim()) setReply(NO_ANSWER);
    } catch {
      connection.current = null;
      setReply(UNREACHABLE);
    } finally {
      setIsReplying(false);
    }
  }, []);

  return { messages, isReplying, send };
}
