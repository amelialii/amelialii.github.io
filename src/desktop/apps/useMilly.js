import { useSyncExternalStore } from 'react';

const SPACE = 'amelial9/millybot';
export const GREETING = [
  "hi! i'm Milly, Amelia's AI assistant",
  "ask me about Amelia's work, projects, or hobbies",
];
const NO_ANSWER = "hmm, i couldn't come up with a reply just then. mind trying again?";
const UNREACHABLE = "sorry, you couldn't reach me just now. i might've been asleep. give it a few seconds and try again.";

const listeners = new Set();
const newChat = () => ({ messages: GREETING.map((text, id) => ({ id, from: 'milly', text })), isReplying: false });
let chat = newChat();
let connection = null;

const withCurrentName = (text) => text.replace(/\bMily\b/g, 'Milly');

function update(changes) {
  chat = { ...chat, ...changes };
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function connect() {
  const { Client } = await import('@gradio/client');
  return Client.connect(SPACE);
}

async function send(question) {
  const asked = [...chat.messages, { id: chat.messages.length, from: 'me', text: question, sentAt: new Date() }];
  const setReply = (text) => update({ messages: [...asked, { id: asked.length, from: 'milly', text }] });
  update({ messages: asked, isReplying: true });

  try {
    connection ??= connect();
    const client = await connection;
    let answer = '';
    for await (const event of client.submit('/respond', { message: question })) {
      if (event.type !== 'data') continue;
      answer = String([event.data].flat()[0] ?? '');
      if (answer.trim()) setReply(withCurrentName(answer));
    }
    if (!answer.trim()) setReply(NO_ANSWER);
  } catch {
    connection = null;
    setReply(UNREACHABLE);
  } finally {
    update({ isReplying: false });
  }
}

const startOver = () => update(newChat());

export function useMilly() {
  return { ...useSyncExternalStore(subscribe, () => chat), send, startOver };
}
