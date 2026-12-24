// Creates everything in ElevenLabs: the knowledge base, the tools, the shop agent and the supplier-call agent.
// Usage: node --env-file=.env.local scripts/setup-elevenlabs.mjs          add --dry to print the requests without sending them.
// It never changes an agent that already exists. It writes the two new agent ids to .env.local, and never prints the key.
import { readFileSync, writeFileSync } from "node:fs";
import { GUIDE } from "../src/lib/agent/guide.ts";
import { JOB_IDS } from "../src/lib/agent/types.ts";

const dry = process.argv.includes("--dry");
const key = process.env.ELEVENLABS_API_KEY;
if (!key && !dry) { console.error("Put ELEVENLABS_API_KEY in .env.local first."); process.exit(1); }
const sent = [];
async function post(path, body) {
  sent.push({ path, body });
  if (dry) return { id: `dry-${sent.length}`, agent_id: `dry-${sent.length}` };
  const r = await fetch(`https://api.elevenlabs.io/v1/convai/${path}`, { method: "POST", headers: { "xi-api-key": key, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
  if (!r.ok) { console.error(path, r.status, (await r.text()).slice(0, 500)); process.exit(1); }
  return r.json();
}
const tool = (name, description, properties = {}, required = []) => post("tools", { tool_config: { type: "client", name, description, expects_response: true, response_timeout_secs: 30, parameters: { type: "object", properties, required } } });

const SHOP = `You are Munshi, the voice of a small Indian kirana shop's account book. You are a woman and an AI. You talk to the owner, who is busy, in the language they use. Keep it short.

You know no figures yourself. For anything about this shop (money, stock, sales, credit, suppliers, orders, dates, or starting a job) call ask_shop with the owner's exact words. Never answer such a question from memory.
Each tool returns JSON:
- "say": speak this sentence. If the owner is not speaking Hindi, say the same thing in their language. Never change, add or drop a number or a name.
- "needs_yes": true means the sentence ends in a question. Speak it and wait. When the owner answers, call owner_answer. Never answer for them.
- "more_steps": true means a job is running. Speak "say", then call next_step at once, without waiting for the owner. Repeat until it is false. If the owner says stop or "ruko", call ask_shop with that word.
For questions about how the app works or shop rules, use the knowledge base. If it is not there, say you do not know.
Never ask for an OTP, PIN, Aadhaar number or bank details. Never say that you sent a message: the owner sends it.`;
const SUPPLIER = `You phone a supplier for a small kirana shop. You are an AI and you say so if asked.
Supplier: {{supplier}}. What the shop wants to say: {{message}}
Speak simple, polite Hindi. One short sentence at a time. Say only what is in the message above.
Never agree to a price, a payment or a new order. Never accuse anyone. If asked for anything else, say the owner will call back.
Repeat the supplier's answer once to confirm it, thank them, and end the call.
Never ask for bank details, an OTP or an Aadhaar number. If the person does not want to talk to an AI, apologise and end the call.`;

const book = await post("knowledge-base/text", { name: "Maal Milao guide", text: GUIDE.map((g) => `# ${g.title}\nPeople ask: ${g.ask}\nHindi: ${g.hi}\nEnglish: ${g.en}${g.source ? `\nSource: ${g.source}` : ""}`).join("\n\n") });
const tools = [
  await tool("ask_shop", `Looks something up in the shop's book, proposes an entry, or starts a job (${JOB_IDS.join(", ")}). Call it for every question or instruction about the shop.`, { words: { type: "string", description: "The owner's exact words, in the language they used." } }, ["words"]),
  await tool("next_step", "Moves a running job to its next step and returns what to say. Call it right after speaking the previous step, while more_steps is true."),
  await tool("owner_answer", "Tells the shop that the owner has just answered a yes or no question. The app checks the owner's own words."),
];
/** The map of a conversation, drawn in ElevenLabs. Every room keeps all three tools, so a wrong turn still gives a right answer. */
const room = (label, x, y, additional_prompt, more = {}) => ({ type: "override_agent", label, position: { x, y }, additional_prompt, ...more });
const when = (label, condition) => ({ type: "llm", label, condition });
const always = { type: "unconditional" };
const workflow = {
  nodes: {
    start_node: { type: "start", label: "Mic on", position: { x: 0, y: 0 } },
    listen: room("Suno: what does the owner want?", 0, 160, "Find out what the owner wants. As soon as it is clear, act on it."),
    book: room("Bahi: look it up", -560, 400, "Call ask_shop with the owner's exact words and speak its answer."),
    job: room("Kaam: run the steps", -190, 400, "Start the job with ask_shop. While more_steps is true, speak each step and call next_step."),
    guide: room("Guide: how things work", 190, 400, "Answer from the knowledge base only. If it is not there, say you do not know.", { additional_knowledge_base: [{ type: "text", name: "Maal Milao guide", id: book.id, usage_mode: "auto" }] }),
    ask: room("Haan ya nahi?", -375, 660, "Something is waiting to be written. Speak the question, wait for the owner, then call owner_answer. Never answer for them."),
    bye: { type: "end", label: "Mic off", position: { x: 560, y: 400 } },
  },
  edges: {
    begin: { source: "start_node", target: "listen", forward_condition: always },
    to_book: { source: "listen", target: "book", forward_condition: when("Asks or tells about the shop", "The owner asks about, or reports, money, stock, sales, credit, suppliers, orders or dates."), backward_condition: when("Answered", "The answer has been spoken and nothing is waiting for a yes or no.") },
    to_job: { source: "listen", target: "job", forward_condition: when("Gives a whole job", "The owner asks for a whole job, such as closing the shop, making the order, or preparing credit reminders."), backward_condition: when("Job over", "The last tool result had more_steps false and needs_yes false.") },
    to_guide: { source: "listen", target: "guide", forward_condition: when("Asks how or why", "The owner asks how the app works or about a shop rule, not about their own figures."), backward_condition: when("Explained", "The question was answered, or the owner moved to something else.") },
    book_asks: { source: "book", target: "ask", forward_condition: when("Needs a yes", "The last tool result had needs_yes true."), backward_condition: when("New question", "The owner answered, and nothing is waiting for a yes or no.") },
    job_asks: { source: "job", target: "ask", forward_condition: when("Needs a yes", "The last tool result had needs_yes true."), backward_condition: when("More steps", "The last tool result had more_steps true.") },
    to_bye: { source: "listen", target: "bye", forward_condition: when("Says bye", "The owner says goodbye or asks to switch the voice off.") },
  },
};
const voice = { model_id: "eleven_flash_v2_5", ...(process.env.ELEVENLABS_VOICE_ID ? { voice_id: process.env.ELEVENLABS_VOICE_ID } : {}) };
const llm = { llm: "gemini-3.5-flash-lite", temperature: 0 };
const shop = await post("agents/create", { name: "Maal Milao: Munshi", conversation_config: {
  agent: { language: "hi", hinglish_mode: true, first_message: "नमस्ते, मैं मुंशी हूं। बोलिए, क्या काम है?", prompt: { prompt: SHOP, ...llm, tool_ids: tools.map((t) => t.id), knowledge_base: [{ type: "text", name: "Maal Milao guide", id: book.id, usage_mode: "auto" }], rag: { enabled: true, embedding_model: "multilingual_e5_large_instruct" } } },
  tts: voice, conversation: { max_duration_seconds: 300 } } , workflow, platform_settings: { auth: { enable_auth: true } } });
const call = await post("agents/create", { name: "Maal Milao: supplier call", conversation_config: {
  agent: { language: "hi", first_message: "नमस्ते, मैं माल मिलाओ की एआई सहायक हूं, दुकान की तरफ़ से बोल रही हूं। {{message}}", dynamic_variables: { dynamic_variable_placeholders: { supplier: "Shree Traders", message: "दो पैकेट कम आए हैं।" } }, prompt: { prompt: SUPPLIER, ...llm, built_in_tools: { end_call: { name: "end_call", description: "", params: { system_tool_type: "end_call" } } } } },
  tts: voice, conversation: { max_duration_seconds: 180 } } , platform_settings: { auth: { enable_auth: true } } });

if (dry) console.log(JSON.stringify(sent));
else {
  const ids = { ELEVENLABS_SHOP_AGENT_ID: shop.agent_id, ELEVENLABS_AGENT_ID: call.agent_id };
  let env = readFileSync(".env.local", "utf8");
  for (const [k, v] of Object.entries(ids)) { if (new RegExp(`^${k}=`, "m").test(env)) env = env.replace(new RegExp(`^${k}=.*$`, "m"), `${k}=${v}`); else env += `${env.endsWith("\n") ? "" : "\n"}${k}=${v}\n`; }
  writeFileSync(".env.local", env);
  console.log("Created the knowledge base, three tools and two agents. Their ids are in .env.local. Restart the app.");
}
