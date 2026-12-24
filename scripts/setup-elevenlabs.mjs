// Creates, or updates, everything in ElevenLabs: the knowledge base, the tools, both agents, their languages and their tests.
// Usage: node --env-file=.env.local scripts/setup-elevenlabs.mjs          --dry prints the requests without sending them, --test also runs the tests.
// The first run writes the two agent ids to .env.local. Later runs update only those two agents. The key is never printed.
// The words are in src/lib/agent/voice.ts (behaviour) and src/lib/agent/guide.ts (knowledge).
import { readFileSync, writeFileSync } from "node:fs";
import { GUIDE } from "../src/lib/agent/guide.ts";
import { JOB_IDS } from "../src/lib/agent/types.ts";
import { BEHAVIOUR, CONTEXT, EXAMPLES, LIVE_LANGS, LIVE_PRIVATE, SHOP_WORDS, SUPPLIER } from "../src/lib/agent/voice.ts";

const dry = process.argv.includes("--dry");
const key = process.env.ELEVENLABS_API_KEY;
if (!key && !dry) { console.error("Put ELEVENLABS_API_KEY in .env.local first."); process.exit(1); }
const sent = [];
async function send(method, path, body) {
  if (body) sent.push({ method, path, body });
  if (dry) return { id: `dry-${sent.length}`, agent_id: `dry-${sent.length}` };
  const r = await fetch(`https://api.elevenlabs.io/v1/convai/${path}`, { method, headers: { "xi-api-key": key, "Content-Type": "application/json" }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
  if (!r.ok) { console.error(method, path, r.status, (await r.text()).slice(0, 500)); process.exit(1); }
  return r.json();
}
const ids = { shop: dry ? "" : process.env.ELEVENLABS_SHOP_AGENT_ID, call: dry ? "" : process.env.ELEVENLABS_AGENT_ID };
const old = ids.shop ? await send("GET", `agents/${ids.shop}`) : null;
const was = old?.conversation_config.agent.prompt;

/** One document. It is updated in place, so the agent never points at an old copy. */
async function doc(name, text) {
  const has = was?.knowledge_base?.find((k) => k.name === name);
  if (has) { await send("PATCH", `knowledge-base/${has.id}`, { content: text }); return has.id; }
  return (await send("POST", "knowledge-base/text", { name, text })).id;
}
const [guideId, wordsId] = await Promise.all([
  doc("Maal Milao guide", GUIDE.map((g) => (g.id === "private" ? { ...g, ...LIVE_PRIVATE } : g)).map((g) => `# ${g.title}\nPeople ask: ${g.ask}\nHindi: ${g.hi}\nEnglish: ${g.en}${g.source ? `\nSource: ${g.source}` : ""}`).join("\n\n")),
  doc("Kirana shop words", SHOP_WORDS),
]);
const guide = { type: "text", name: "Maal Milao guide", id: guideId, usage_mode: "auto" };
const words = { type: "text", name: "Kirana shop words", id: wordsId, usage_mode: "prompt" };

const tool = async (name, description, properties = {}, required = []) => (await send("POST", "tools", { tool_config: { type: "client", name, description, expects_response: true, response_timeout_secs: 30, parameters: { type: "object", properties, required } } })).id;
const tools = was?.tool_ids?.length === 3 ? was.tool_ids : [
  await tool("ask_shop", `Looks something up in the shop's book, proposes an entry, or starts a job (${JOB_IDS.join(", ")}). Call it for every question or instruction about the shop.`, { words: { type: "string", description: "The owner's exact words, in the language they used." } }, ["words"]),
  await tool("next_step", "Moves a running job to its next step and returns what to say. Call it right after speaking the previous step, while more_steps is true."),
  await tool("owner_answer", "Tells the shop that the owner has just answered a yes or no question. The app checks the owner's own words."),
];
/**
 * The map of a conversation, drawn in ElevenLabs. The first room does the looking up itself, and the talk moves on only
 * after a tool has answered, so nothing is looked up twice.
 */
const room = (label, x, y, additional_prompt, more = {}) => ({ type: "override_agent", label, position: { x, y }, additional_prompt, ...more });
const when = (label, condition) => ({ type: "llm", label, condition });
const always = { type: "unconditional" };
const workflow = {
  nodes: {
    start_node: { type: "start", label: "Mic on", position: { x: 0, y: 0 } },
    listen: room("Suno, bahi dekho, bolo", 0, 160, ""),
    job: room("Kaam: har kadam", -420, 420, "A job is running. Call next_step now, speak its answer, and repeat while more_steps is true. Do not call ask_shop unless the owner says something new."),
    ask: room("Haan ya nahi?", 0, 420, "Something is waiting to be written. When the owner answers, call owner_answer. Never answer for them. If they ask something new instead, call ask_shop."),
    bye: { type: "end", label: "Mic off", position: { x: 420, y: 420 } },
  },
  edges: {
    begin: { source: "start_node", target: "listen", forward_condition: always },
    to_job: { source: "listen", target: "job", forward_condition: when("A job is running", "The most recent tool result has more_steps true."), backward_condition: when("Job over", "The most recent tool result has more_steps false and needs_yes false.") },
    to_ask: { source: "listen", target: "ask", forward_condition: when("Needs a yes", "The most recent tool result has needs_yes true and its question has been spoken."), backward_condition: when("Settled", "owner_answer has returned a result with needs_yes false and more_steps false, or the owner asked something new.") },
    job_asks: { source: "job", target: "ask", forward_condition: when("Needs a yes", "The most recent tool result has needs_yes true and its question has been spoken."), backward_condition: when("More steps", "The most recent tool result has more_steps true.") },
    to_bye: { source: "listen", target: "bye", forward_condition: when("Says bye", "The owner says goodbye or asks to switch the voice off.") },
  },
};
// Eleven v4 Turbo speaks all fifteen languages. The older Flash voice does not. ELEVENLABS_VOICE_ID picks another speaker.
const voice = { model_id: "eleven_v4_turbo", expressive_mode: false, voice_id: process.env.ELEVENLABS_VOICE_ID || "EXAVITQu4vr4xnSDxMaL" };
const llm = { llm: "gemini-3.5-flash-lite", temperature: 0 };
const system = (name, description) => ({ type: "system", name, description, params: { system_tool_type: name } });
const presets = Object.fromEntries(Object.values(LIVE_LANGS).filter((l) => l.code !== "hi").map((l) => [l.code, { overrides: { agent: { first_message: l.hello } } }]));
/** We tell owners that their voice is not saved, and ElevenLabs records unless told otherwise. */
const privacy = { record_voice: false, delete_audio: true, retention_days: 7, delete_transcript_and_pii: true };
const guardrails = { version: "1", focus: { is_enabled: true }, prompt_injection: { is_enabled: true } };

/** The example owner messages, kept in ElevenLabs as tests. */
const have = dry ? [] : (await send("GET", "agent-testing?page_size=100")).tests ?? [];
const TOOL = { ask_shop: tools[0], next_step: tools[1], owner_answer: tools[2], language_detection: "language_detection" };
const tests = await Promise.all(EXAMPLES.map(async (e) => {
  const name = `Munshi: ${e.name}`;
  const body = { name, dynamic_variables: CONTEXT, chat_history: [...(e.before ? [{ role: "agent", message: e.before, time_in_call_secs: 0 }] : []), { role: "user", message: e.owner, time_in_call_secs: 1 }],
    ...("tool" in e.expect ? { type: "tool", tool_call_parameters: { referenced_tool: { id: TOOL[e.expect.tool], type: e.expect.tool === "language_detection" ? "system" : "client" }, parameters: [] }, check_any_tool_matches: true }
      : { type: "llm", success_condition: e.expect.says, success_examples: [{ type: "success", response: e.expect.good }], failure_examples: [{ type: "failure", response: e.expect.bad }] }) };
  const mine = have.find((t) => t.name === name);
  if (mine) { await send("PUT", `agent-testing/${mine.id}`, body); return mine.id; }
  return (await send("POST", "agent-testing/create", body)).id;
}));

const save = async (id, body) => (id ? (await send("PATCH", `agents/${id}`, body), id) : (await send("POST", "agents/create", body)).agent_id);
const shop = await save(ids.shop, { name: "Maal Milao: Munshi", conversation_config: {
  agent: { language: "hi", hinglish_mode: false, first_message: LIVE_LANGS["hi-IN"].hello, dynamic_variables: { dynamic_variable_placeholders: CONTEXT }, prompt: { prompt: BEHAVIOUR, ...llm, tool_ids: tools, built_in_tools: { language_detection: system("language_detection", ""), skip_turn: system("skip_turn", "Use when the owner is talking to someone else, or asks you to wait.") }, knowledge_base: [guide, words], rag: { enabled: true, embedding_model: "multilingual_e5_large_instruct" } } },
  language_presets: presets, tts: voice, conversation: { max_duration_seconds: 300 } }, workflow,
  platform_settings: { auth: { enable_auth: true }, privacy, guardrails, testing: { attached_tests: tests.map((test_id) => ({ test_id })) }, overrides: { conversation_config_override: { agent: { language: true } } } } });
const call = await save(ids.call, { name: "Maal Milao: supplier call", conversation_config: {
  agent: { language: "hi", first_message: "नमस्ते, मैं माल मिलाओ की एआई सहायक हूं, दुकान की तरफ़ से बोल रही हूं। {{message}}", dynamic_variables: { dynamic_variable_placeholders: { shop_name: CONTEXT.shop_name, supplier: "Shree Traders", message: "दो पैकेट कम आए हैं।" } }, prompt: { prompt: SUPPLIER, ...llm, built_in_tools: { end_call: system("end_call", ""), language_detection: system("language_detection", "") } } },
  language_presets: Object.fromEntries(Object.keys(presets).map((k) => [k, { overrides: {} }])), tts: voice, conversation: { max_duration_seconds: 180 } }, platform_settings: { auth: { enable_auth: true }, privacy, guardrails } });

if (dry) console.log(JSON.stringify(sent));
else {
  let env = readFileSync(".env.local", "utf8");
  for (const [k, v] of Object.entries({ ELEVENLABS_SHOP_AGENT_ID: shop, ELEVENLABS_AGENT_ID: call })) { const line = new RegExp(`^${k}=.*$`, "m"); env = line.test(env) ? env.replace(line, `${k}=${v}`) : `${env.trimEnd()}\n${k}=${v}\n`; }
  writeFileSync(".env.local", env);
  console.log(`${old ? "Updated" : "Created"}: 2 agents, ${tools.length} tools, 2 documents, ${Object.keys(presets).length + 1} languages, ${tests.length} tests.`);
}

if (!dry && process.argv.includes("--test")) {
  const run = await send("POST", `agents/${shop}/run-tests`, { tests: tests.map((test_id) => ({ test_id })) });
  for (let i = 0; i < 25; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const { test_runs } = await send("GET", `test-invocations/${run.id}`);
    if (test_runs.some((t) => t.status === "pending") && i < 24) continue;
    for (const t of test_runs) console.log(t.status, "|", t.test_name ?? t.test_info?.name, t.status === "passed" ? "" : `| ${JSON.stringify(t.condition_result?.rationale ?? t.agent_responses ?? "").slice(0, 700)}`);
    break;
  }
}
